<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FontError from '../components/FontError.vue'
import HiddenText from '../components/HiddenText.vue'
import LoadError from '../components/LoadError.vue'
import QuranText from '../components/QuranText.ts'
import RevisionForm from '../components/RevisionForm.vue'
import { hiddenWords, HIDING, type Hiding } from '../services/memorize.ts'
import { loadMetadata, loadSurah } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { arabicNumber, isWord, splitBasmalah, textParts } from '../services/surah-text.ts'
import type { SurahInfo } from '../types/quran.ts'

const props = defineProps<{ surah: number; from: number; to: number }>()

const status = ref<'loading' | 'ready' | 'failed' | 'no-font' | 'unknown'>('loading')
const loaded = shallowRef<{ info: SurahInfo; basmalah: string | null; ayahs: { number: number; text: string; words: string[] }[] } | null>(null)
const hiding = ref<Hiding>('none')
/** The hidden words of every ayah. Only the ayah that changes is drawn again. */
const hidden = shallowRef<ReadonlySet<number>[]>([])
/** Read out by screen readers. */
const shown = ref('')

const next = computed(() => hidden.value.findIndex((words) => words.size > 0))

function hide() {
  shown.value = ''
  hidden.value = (loaded.value?.ayahs ?? []).map(({ words }) => hiddenWords(hiding.value, words.length))
}
const change = (ayah: number, words: ReadonlySet<number>) => (hidden.value = hidden.value.with(ayah, words))

const list = useTemplateRef('list')
/** Scrolls only if the word is not on the screen. */
async function follow(ayah: number, word: number) {
  await nextTick()
  list.value?.children[ayah]?.querySelectorAll('.word')[word]?.scrollIntoView({ block: 'nearest' })
}

function toggle(ayah: number, word: number) {
  const words = new Set(hidden.value[ayah])
  if (!words.delete(word)) words.add(word)
  change(ayah, words)
}
function showWord() {
  const ayah = next.value
  if (ayah < 0) return
  const word = Math.min(...hidden.value[ayah]!)
  toggle(ayah, word)
  shown.value = loaded.value!.ayahs[ayah]!.words[word]!
  follow(ayah, word)
}
function showAyah() {
  const ayah = next.value
  if (ayah < 0) return
  const { words } = loaded.value!.ayahs[ayah]!
  shown.value = words.filter((_, word) => hidden.value[ayah]!.has(word)).join(' ')
  follow(ayah, Math.min(...hidden.value[ayah]!))
  change(ayah, new Set())
}

async function load() {
  const { surah, from, to } = props
  const isCurrent = () => surah === props.surah && from === props.from && to === props.to
  status.value = 'loading'
  loaded.value = null
  const font = deviceFontChosen.value || loadQuranFont()
  try {
    const info = (await loadMetadata()).surahs[surah - 1]
    const exists = info && from >= 1 && from <= to && to <= info.ayahCount
    const file = exists && (await loadSurah(surah))
    if (!isCurrent()) return
    if (!info || !file) {
      status.value = 'unknown'
      document.title = 'Passage not found · Ayah'
      return
    }
    const fontReady = await font
    if (!isCurrent()) return
    document.title = `Memorize ${info.transliteration} ${from}–${to} · Ayah`
    if (!fontReady) {
      status.value = 'no-font'
      return
    }
    const { basmalah, ayahs } = splitBasmalah(file)
    loaded.value = {
      info,
      basmalah: from === 1 ? basmalah : null,
      ayahs: ayahs.slice(from - 1, to).map((text, index) => ({
        number: from + index,
        text,
        words: textParts(text).filter(isWord).map((part) => part.text),
      })),
    }
    hide()
    status.value = 'ready'
  } catch {
    if (isCurrent()) status.value = 'failed'
  }
}

function chooseDeviceFont() {
  deviceFontChosen.value = true
  load()
}

watch(() => [props.surah, props.from, props.to], load, { immediate: true })
</script>

<template>
  <h1>Memorize</h1>
  <LoadError v-if="status === 'failed'" @retry="load" />
  <FontError v-else-if="status === 'no-font'" @retry="load" @use-device-font="chooseDeviceFont" />
  <p v-else-if="status === 'unknown'" class="message">
    This passage does not exist. <RouterLink to="/memorize">Choose another one</RouterLink>
  </p>
  <template v-else-if="loaded">
    <p>
      {{ loaded.info.transliteration }}, {{ from === to ? `ayah ${from}` : `ayahs ${from} to ${to}` }}.
      <RouterLink :to="{ name: 'reader', params: { surah, ayah: from } }">Open in the reader</RouterLink> ·
      <RouterLink to="/memorize">Other passages</RouterLink>
    </p>
    <label class="hiding">
      <span>Hide</span>
      <select v-model="hiding" @change="hide">
        <option v-for="({ name }, key) in HIDING" :key="key" :value="key">{{ name }}</option>
      </select>
    </label>
    <p>You can also tap a word to hide it, and tap its place to show it.</p>
    <p v-if="deviceFontChosen" class="message">The Qur'an font is not available. This device's font may draw some marks incorrectly.</p>
    <p v-if="loaded.basmalah" class="quran basmalah" lang="ar" dir="rtl"><QuranText :text="loaded.basmalah" /></p>
    <ol ref="list" class="ayahs">
      <li v-for="({ number, text }, index) in loaded.ayahs" :key="number">
        <p class="quran" lang="ar" dir="rtl">
          <span data-ayah-text><HiddenText :text="text" :hidden="hidden[index]!" @toggle="(word) => toggle(index, word)" /></span>
          <span class="ayah-end" aria-hidden="true">&nbsp;{{ `\u06DD${arabicNumber(number)}` }}</span>
        </p>
        <p class="ayah-number">{{ surah }}:{{ number }}<template v-if="hidden[index]!.size > 0"> · {{ hidden[index]!.size }} hidden</template></p>
      </li>
    </ol>
    <div class="practice-bar">
      <button type="button" :aria-disabled="next < 0" @click="showWord">Next word</button>
      <button type="button" :aria-disabled="next < 0" @click="showAyah">Whole ayah</button>
      <button v-if="hiding !== 'none'" type="button" @click="hide">Hide again</button>
    </div>
    <p class="visually-hidden" role="status" lang="ar" dir="rtl">{{ shown }}</p>
    <RevisionForm :range="{ surah, from, to }" />
  </template>
  <p v-else class="message">Loading…</p>
</template>
