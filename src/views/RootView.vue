<script setup lang="ts">
import { computed, nextTick, onActivated, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FontError from '../components/FontError.vue'
import LoadError from '../components/LoadError.vue'
import MissingTranslations from '../components/MissingTranslations.vue'
import TranslationTexts from '../components/TranslationTexts.vue'
import WordSource from '../components/WordSource.vue'
import WordText from '../components/WordText.vue'
import { loadMetadata, loadSurah, loadTranslationsOf, loadWords } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { splitBasmalah } from '../services/surah-text.ts'
import { describeTranslations, translationsIn, type ShownTranslation, type TranslationId } from '../services/translations.ts'
import { findRoot, formsOf, spacedRoot, wordsIn, type RootUse, type Word } from '../services/words.ts'
import { preferences } from '../stores/preferences.ts'
import type { SurahInfo } from '../types/quran.ts'
import type { WordData } from '../types/words.ts'

/** `form` is a dictionary form, or empty for all. */
const props = defineProps<{ root: string; form: string }>()

const AT_ONCE = 20

interface Result extends RootUse {
  text: string
  all: Word[]
  translations: ShownTranslation[]
  failed: TranslationId[]
}

const status = ref<'loading' | 'ready' | 'failed' | 'no-font' | 'unknown'>('loading')
const surahs = shallowRef<SurahInfo[]>([])
const forms = shallowRef<{ name: string; count: number }[]>([])
const found = shallowRef<RootUse[]>([])
const results = shallowRef<Result[]>([])

const shownIds = computed(() => translationsIn(results.value.map(({ translations }) => translations.map(({ id }) => id))))
const failedIds = computed(() => translationsIn(results.value.map(({ failed }) => failed)))
const total = computed(() => forms.value.reduce((sum, { count }) => sum + count, 0))
const count = (number: number, word: string) => `${number.toLocaleString('en')} ${word}${number === 1 ? '' : 's'}`
const summary = computed(() => {
  const words = found.value.reduce((sum, use) => sum + use.words.length, 0)
  const shown = results.value.length < found.value.length ? ` The first ${results.value.length} are shown.` : ''
  return `${count(words, 'word')} in ${count(found.value.length, 'ayah')}.${shown}`
})

const readResults = (uses: RootUse[], data: WordData) =>
  Promise.all(
    uses.map(async (use): Promise<Result> => {
      const [file, loaded] = await Promise.all([
        loadSurah(use.surah),
        loadTranslationsOf(use, preferences.translations),
      ])
      const text = splitBasmalah(file).ayahs[use.ayah - 1]!
      return { ...use, text, all: wordsIn(text, use, data), ...loaded }
    }),
  )

let loads = 0
/** With a number, the same page shows that many results, and stays on the screen meanwhile. */
async function load(show?: number) {
  const id = ++loads
  const isCurrent = () => id === loads
  const font = deviceFontChosen.value || loadQuranFont()
  if (show === undefined) status.value = 'loading'
  try {
    const [metadata, data] = await Promise.all([loadMetadata(), loadWords()])
    const number = data.roots.indexOf(props.root)
    const uses = number < 0 ? [] : findRoot(number, props.form, data)
    const texts = await readResults(uses.slice(0, show ?? AT_ONCE), data)
    const fontReady = await font
    if (!isCurrent()) return
    surahs.value = metadata.surahs
    forms.value = number < 0 ? [] : formsOf(number, data)
    found.value = uses
    results.value = texts
    status.value = uses.length === 0 ? 'unknown' : fontReady ? 'ready' : 'no-font'
  } catch {
    if (isCurrent()) status.value = 'failed'
  }
}

const list = useTemplateRef('list')
async function showMore() {
  const next = results.value.length
  await load(next + AT_ONCE)
  await nextTick()
  // The button moves down, or disappears. Keyboard and screen reader users continue at the first new result.
  list.value?.children[next]?.querySelector('a')?.focus()
}

function chooseDeviceFont() {
  deviceFontChosen.value = true
  load()
}

const setTitle = () => (document.title = `Root ${spacedRoot(props.root)} · Ayah`)
// This page stays in memory while the reader opens a result, so that "Back" returns to the same place.
onActivated(setTitle)
watch(
  () => [props.root, props.form],
  () => {
    setTitle()
    load()
  },
  { immediate: true },
)
watch(
  () => preferences.translations,
  () => load(results.value.length || undefined),
)
</script>

<template>
  <h1>Root <bdi class="word-form" lang="ar" dir="rtl">{{ spacedRoot(root) }}</bdi></h1>
  <LoadError v-if="status === 'failed'" @retry="load()" />
  <FontError v-else-if="status === 'no-font'" @retry="load()" @use-device-font="chooseDeviceFont" />
  <p v-else-if="status === 'unknown'" class="message">
    This root was not found in the Qur'an. <RouterLink to="/roots">See all roots</RouterLink>
  </p>
  <template v-else-if="status === 'ready'">
    <p>
      Words with the same root are related, but they do not always have the same meaning.
      <RouterLink to="/roots">All roots</RouterLink>
    </p>
    <nav v-if="forms.length > 1" class="collections" aria-label="Dictionary forms">
      <RouterLink
        v-for="item in [{ name: '', count: total }, ...forms]"
        :key="item.name"
        v-slot="{ href, navigate }"
        custom
        :to="{ name: 'root', params: { root }, query: item.name ? { form: item.name } : {} }"
      >
        <a :href="href" class="collection" :aria-current="item.name === form ? 'page' : undefined" @click="navigate"
          ><bdi v-if="item.name" class="word-form" lang="ar" dir="rtl">{{ item.name }}</bdi
          ><template v-else>All</template> ({{ item.count }})</a
        >
      </RouterLink>
    </nav>
    <p v-if="deviceFontChosen" class="message">The Qur'an font is not available. This device's font may draw some marks incorrectly.</p>
    <p role="status">{{ summary }}</p>
    <MissingTranslations :ids="failedIds" @retry="load(results.length)" />
    <ol ref="list" class="results">
      <li v-for="result in results" :key="`${result.surah}:${result.ayah}`">
        <RouterLink :to="{ name: 'reader', params: { surah: result.surah, ayah: result.ayah } }">
          {{ surahs[result.surah - 1]!.transliteration }} {{ result.surah }}:{{ result.ayah }}
        </RouterLink>
        <p class="quran" lang="ar" dir="rtl" data-result-arabic
          ><WordText :text="result.text" :words="result.all" :marked="new Set(result.words)"
        /></p>
        <TranslationTexts v-if="result.translations.length > 0" :items="result.translations" :terms="[]" />
      </li>
    </ol>
    <button v-if="results.length < found.length" type="button" @click="showMore">Show more</button>
    <p v-if="shownIds.length > 0" class="word-source">{{ describeTranslations(shownIds) }}</p>
    <WordSource />
  </template>
  <p v-else class="message">Loading…</p>
</template>
