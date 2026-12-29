<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FontError from '../components/FontError.vue'
import LoadError from '../components/LoadError.vue'
import MissingTranslations from '../components/MissingTranslations.vue'
import TranslationTexts from '../components/TranslationTexts.vue'
import WordDetails from '../components/WordDetails.vue'
import WordSource from '../components/WordSource.vue'
import WordText from '../components/WordText.vue'
import { loadMetadata, loadSurah, loadTranslationsOf, loadWords } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { splitBasmalah } from '../services/surah-text.ts'
import { describeTranslations, remarksOn, type ShownTranslation, type TranslationId } from '../services/translations.ts'
import { wordsIn, type Word } from '../services/words.ts'
import { preferences } from '../stores/preferences.ts'
import type { SurahInfo } from '../types/quran.ts'
import type { WordData } from '../types/words.ts'

const props = defineProps<{ surah: number; ayah: number; word: number | null }>()

const status = ref<'loading' | 'ready' | 'failed' | 'no-font' | 'unknown'>('loading')
const loaded = shallowRef<{ info: SurahInfo; text: string; words: Word[]; data: WordData } | null>(null)
const translations = shallowRef<ShownTranslation[]>([])
const failedTranslations = ref<TranslationId[]>([])
const shownIds = computed(() => translations.value.map(({ id }) => id))

const selected = computed(() => (props.word === null ? undefined : loaded.value?.words[props.word - 1]))
const linkTo = (word: number) => ({ name: 'words', params: { surah: props.surah, ayah: props.ayah, word: word + 1 } })
const ayahLink = (ayah: number) => ({ name: 'words', params: { surah: props.surah, ayah } })

async function load() {
  const { surah, ayah } = props
  const isCurrent = () => surah === props.surah && ayah === props.ayah
  status.value = 'loading'
  loaded.value = null
  const font = deviceFontChosen.value || loadQuranFont()
  try {
    const info = (await loadMetadata()).surahs[surah - 1]
    const exists = info && ayah >= 1 && ayah <= info.ayahCount
    const files = exists && (await Promise.all([loadSurah(surah), loadWords()]))
    if (!isCurrent()) return
    if (!info || !files) {
      status.value = 'unknown'
      document.title = 'Ayah not found · Ayah'
      return
    }
    const fontReady = await font
    if (!isCurrent()) return
    document.title = `Words of ${info.transliteration} ${surah}:${ayah} · Ayah`
    if (!fontReady) {
      status.value = 'no-font'
      return
    }
    const [file, data] = files
    const text = splitBasmalah(file).ayahs[ayah - 1]!
    loaded.value = { info, text, data, words: wordsIn(text, props, data) }
    status.value = 'ready'
  } catch {
    if (isCurrent()) status.value = 'failed'
  }
}

/** Without them, the page is still complete. */
async function showTranslations() {
  const { surah, ayah } = props
  const chosen = preferences.translations
  translations.value = []
  failedTranslations.value = []
  const found = await loadTranslationsOf({ surah, ayah }, chosen)
  if (surah !== props.surah || ayah !== props.ayah || chosen !== preferences.translations) return
  translations.value = found.translations
  failedTranslations.value = found.failed
}

function chooseDeviceFont() {
  deviceFontChosen.value = true
  load()
}

watch(() => [props.surah, props.ayah], load, { immediate: true })
watch(() => [props.surah, props.ayah, preferences.translations], showTranslations, { immediate: true })
</script>

<template>
  <h1>Words</h1>
  <LoadError v-if="status === 'failed'" @retry="load" />
  <FontError v-else-if="status === 'no-font'" @retry="load" @use-device-font="chooseDeviceFont" />
  <p v-else-if="status === 'unknown'" class="message">This ayah does not exist. <RouterLink to="/">See all surahs</RouterLink></p>
  <template v-else-if="loaded">
    <p>
      {{ loaded.info.transliteration }} {{ surah }}:{{ ayah }}.
      <RouterLink :to="{ name: 'reader', params: { surah, ayah } }">Open in the reader</RouterLink> ·
      <RouterLink to="/roots">All roots</RouterLink>
    </p>
    <p v-if="deviceFontChosen" class="message">The Qur'an font is not available. This device's font may draw some marks incorrectly.</p>
    <p class="quran" lang="ar" dir="rtl" data-ayah-text
      ><WordText :text="loaded.text" :words="loaded.words" :marked="new Set(selected ? [word! - 1] : [])" :link-to="linkTo"
    /></p>
    <template v-if="translations.length > 0">
      <TranslationTexts :items="translations" />
      <p class="word-source">{{ [describeTranslations(shownIds, { of: ' of the whole ayah' }), ...remarksOn(shownIds)].join(' ') }}</p>
    </template>
    <MissingTranslations :ids="failedTranslations" @retry="showTranslations" />
    <nav class="choices" aria-label="Previous and next ayah">
      <RouterLink v-if="ayah > 1" :to="ayahLink(ayah - 1)">Previous ayah</RouterLink>
      <RouterLink v-if="ayah < loaded.info.ayahCount" :to="ayahLink(ayah + 1)">Next ayah</RouterLink>
    </nav>
    <WordSource />
    <!-- Stays on the screen, so that a long ayah does not hide it. -->
    <section class="word-details" tabindex="0" aria-label="The chosen word" aria-live="polite">
      <template v-if="selected">
        <h2>Word {{ word }} of {{ loaded.words.length }}</h2>
        <WordDetails :word="selected" :data="loaded.data" />
      </template>
      <p v-else>Tap a word to see its grammar, dictionary form and root.</p>
    </section>
  </template>
  <p v-else class="message">Loading…</p>
</template>
