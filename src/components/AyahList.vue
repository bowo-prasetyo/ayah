<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FontError from './FontError.vue'
import LoadError from './LoadError.vue'
import MissingTranslations from './MissingTranslations.vue'
import QuranText from './QuranText.ts'
import TranslationTexts from './TranslationTexts.vue'
import { loadMetadata, loadSurah, loadTranslationsOf } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { splitBasmalah } from '../services/surah-text.ts'
import { describeTranslations, translationsIn, type ShownTranslation, type TranslationId } from '../services/translations.ts'
import { preferences } from '../stores/preferences.ts'
import type { AyahRef, SurahInfo } from '../types/quran.ts'

/** Ayahs with their text and the chosen translations, some at a time. */
const props = defineProps<{ ayahs: AyahRef[] }>()

const AT_ONCE = 20

interface ShownAyah extends AyahRef {
  text: string
  translations: ShownTranslation[]
  failed: TranslationId[]
}

const status = ref<'loading' | 'ready' | 'failed' | 'no-font'>('loading')
const surahs = shallowRef<SurahInfo[]>([])
const shown = shallowRef<ShownAyah[]>([])
const shownIds = computed(() => translationsIn(shown.value.map(({ translations }) => translations.map(({ id }) => id))))
const failedIds = computed(() => translationsIn(shown.value.map(({ failed }) => failed)))

async function readAyah(ayah: AyahRef): Promise<ShownAyah> {
  const [file, loaded] = await Promise.all([loadSurah(ayah.surah), loadTranslationsOf(ayah, preferences.translations)])
  return { ...ayah, text: splitBasmalah(file).ayahs[ayah.ayah - 1]!, ...loaded }
}

let loads = 0
/** With a number, the list shows that many ayahs, and stays on the screen meanwhile. */
async function load(show?: number) {
  const id = ++loads
  const isCurrent = () => id === loads
  const font = deviceFontChosen.value || loadQuranFont()
  if (show === undefined) status.value = 'loading'
  try {
    const [metadata, read] = await Promise.all([loadMetadata(), Promise.all(props.ayahs.slice(0, show ?? AT_ONCE).map(readAyah))])
    const fontReady = await font
    if (!isCurrent()) return
    surahs.value = metadata.surahs
    shown.value = read
    status.value = fontReady ? 'ready' : 'no-font'
  } catch {
    if (isCurrent()) status.value = 'failed'
  }
}

const list = useTemplateRef('list')
async function showMore() {
  const next = shown.value.length
  await load(next + AT_ONCE)
  await nextTick()
  // The button moves down, or disappears. Keyboard and screen reader users continue at the first new ayah.
  list.value?.children[next]?.querySelector('a')?.focus()
}

function chooseDeviceFont() {
  deviceFontChosen.value = true
  load()
}

watch(
  () => props.ayahs,
  () => load(),
  { immediate: true },
)
watch(
  () => preferences.translations,
  () => load(shown.value.length || undefined),
)
</script>

<template>
  <LoadError v-if="status === 'failed'" @retry="load()" />
  <FontError v-else-if="status === 'no-font'" @retry="load()" @use-device-font="chooseDeviceFont" />
  <p v-else-if="status === 'loading'" class="message">Loading…</p>
  <template v-else>
    <p v-if="deviceFontChosen" class="message">The Qur'an font is not available. This device's font may draw some marks incorrectly.</p>
    <MissingTranslations :ids="failedIds" @retry="load(shown.length)" />
    <ol ref="list" class="results">
      <li v-for="{ surah, ayah, text, translations } in shown" :key="`${surah}:${ayah}`">
        <RouterLink :to="{ name: 'reader', params: { surah, ayah } }">{{ surahs[surah - 1]!.transliteration }} {{ surah }}:{{ ayah }}</RouterLink>
        <p class="quran" lang="ar" dir="rtl" data-result-arabic><QuranText :text="text" /></p>
        <TranslationTexts v-if="translations.length > 0" :items="translations" :terms="[]" />
      </li>
    </ol>
    <button v-if="shown.length < ayahs.length" type="button" @click="showMore">Show more</button>
    <p v-if="shownIds.length > 0" class="word-source">{{ describeTranslations(shownIds) }}</p>
  </template>
</template>
