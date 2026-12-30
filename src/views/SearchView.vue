<script setup lang="ts">
import { computed, nextTick, onActivated, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import FontError from '../components/FontError.vue'
import LoadError from '../components/LoadError.vue'
import MissingTranslations from '../components/MissingTranslations.vue'
import QuranText from '../components/QuranText.ts'
import TranslationTexts from '../components/TranslationTexts.vue'
import { loadMetadata, loadSurah, loadTranslationsOf } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { loadLines } from '../services/search-text.ts'
import { isPart, joinFound, parseQuery, parseReference, searchLines, type Query } from '../services/search.ts'
import { splitBasmalah } from '../services/surah-text.ts'
import { describeTranslations, nameLanguages, nameTranslations, searchedTranslations, TRANSLATION_INFO, translationsIn, type ShownTranslation, type TranslationId } from '../services/translations.ts'
import { preferences } from '../stores/preferences.ts'
import type { AyahRef, GeneratedMetadata } from '../types/quran.ts'

/** `within` is a surah ("s2"), a juz ("j30"), or empty for the whole Qur'an. */
const props = defineProps<{ query: string; within: string }>()

const AT_ONCE = 20

interface Result extends AyahRef {
  arabic: string
  translations: ShownTranslation[]
  failed: TranslationId[]
}
interface Found {
  query: Query
  /** The translations that were searched, or that are wanted with what was found in the Arabic text. */
  translations: readonly TranslationId[]
  /** The chosen translations that could not be searched, because they could not be loaded. */
  notSearched: readonly TranslationId[]
  refs: AyahRef[]
  reference: AyahRef | null
}

const router = useRouter()
const typed = ref('')
const part = ref('')
const metadata = shallowRef<GeneratedMetadata | null>(null)
const status = ref<'empty' | 'searching' | 'ready' | 'failed' | 'no-font' | 'unknown-part'>('empty')
const found = shallowRef<Found | null>(null)
const results = shallowRef<Result[]>([])

const searched = computed(() => searchedTranslations(preferences.translations))
const languages = computed(() =>
  new Intl.ListFormat('en-GB', { type: 'disjunction' }).format(['Arabic', ...searched.value.map((id) => TRANSLATION_INFO[id].language)]),
)
const surahName = (number: number) => metadata.value!.surahs[number - 1]!.transliteration
const summary = computed(() => {
  if (status.value === 'searching') return 'Searching…'
  const count = found.value?.refs.length
  if (status.value !== 'ready' || count === undefined) return ''
  const { reference, notSearched } = found.value!
  const missing =
    notSearched.length === 0 ? '' : ` The ${nameLanguages(notSearched)} ${notSearched.length > 1 ? 'translations were' : 'translation was'} not searched.`
  if (count === 0) return reference ? '' : `No ayah found.${missing}`
  const shown = results.value.length < count ? ` The first ${results.value.length} are shown.` : ''
  return `${count === 1 ? '1 ayah' : `${count.toLocaleString('en')} ayahs`} found.${shown}${missing}`
})

const shownIds = computed(() => translationsIn(results.value.map(({ translations }) => translations.map(({ id }) => id))))
const failedIds = computed(() => translationsIn([[...(found.value?.notSearched ?? [])], ...results.value.map(({ failed }) => failed)]))

/** Reads the texts of some results. They are shown exactly as in the reader. */
const readResults = (refs: AyahRef[], ids: readonly TranslationId[]) =>
  Promise.all(
    refs.map(async (ref): Promise<Result> => {
      const [file, loaded] = await Promise.all([loadSurah(ref.surah), loadTranslationsOf(ref, ids)])
      return { ...ref, arabic: splitBasmalah(file).ayahs[ref.ayah - 1]!, ...loaded }
    }),
  )

let searches = 0
/** With a number, the same search shows that many results, and stays on screen meanwhile. */
async function search(count?: number) {
  const id = ++searches
  const isCurrent = () => id === searches
  const query = parseQuery(props.query)
  const wanted = query.source === 'translation' ? searched.value : preferences.translations
  const font = query.terms.length === 0 || deviceFontChosen.value || loadQuranFont()
  try {
    if (count === undefined) {
      status.value = query.terms.length > 0 ? 'searching' : 'empty'
      results.value = []
      found.value = null
    }
    const info = (metadata.value ??= await loadMetadata())
    if (!isCurrent() || query.terms.length === 0) return
    const reference = parseReference(props.query, info)
    if (!reference && props.within && !isPart(props.within, info)) {
      status.value = 'unknown-part'
      return
    }
    const sources = reference ? [] : query.source === 'translation' ? wanted : [query.source]
    const files = await Promise.allSettled(sources.map(loadLines))
    const lines = files.flatMap((file) => (file.status === 'fulfilled' ? [file.value] : []))
    if (sources.length > 0 && lines.length === 0) throw new Error('Nothing could be searched')
    const notSearched = query.source === 'translation' ? wanted.filter((_, index) => files[index]?.status === 'rejected') : []
    const translations = wanted.filter((id) => !notSearched.includes(id))
    const refs = joinFound(lines.map((text) => searchLines(text, query, props.within, info)))
    if (!isCurrent()) return
    found.value = { query, translations, notSearched, refs, reference }
    const texts = await readResults(refs.slice(0, count ?? AT_ONCE), translations)
    const fontReady = refs.length === 0 || (await font)
    if (!isCurrent()) return
    results.value = texts
    status.value = fontReady ? 'ready' : 'no-font'
  } catch {
    if (isCurrent()) status.value = 'failed'
  }
}

const list = useTemplateRef('list')
async function showMore() {
  const next = results.value.length
  await search(next + AT_ONCE)
  await nextTick()
  // The button moves down, or disappears. Keyboard and screen reader users continue at the first new result.
  list.value?.children[next]?.querySelector('a')?.focus()
}

function submit() {
  const query: Record<string, string> = {}
  if (typed.value.trim()) query.q = typed.value.trim()
  if (part.value) query.in = part.value
  router.push({ name: 'search', query })
}

function chooseDeviceFont() {
  deviceFontChosen.value = true
  search()
}

const setTitle = () => (document.title = props.query ? `Search: ${props.query} · Ayah` : 'Search · Ayah')
// This page stays in memory while the reader opens a result, so that "Back" returns to the same place.
onActivated(setTitle)

watch(
  () => [props.query, props.within],
  () => {
    typed.value = props.query
    part.value = props.within
    setTitle()
    search()
  },
  { immediate: true },
)
watch(
  () => preferences.translations,
  () => {
    const { query, translations } = found.value ?? {}
    // Choosing the translation that is searched anyway changes nothing.
    if (query?.source === 'translation' && translations?.join() === searched.value.join()) return
    if (status.value === 'searching' || query?.source === 'translation') search()
    else if (results.value.length > 0) search(results.value.length)
  },
)
</script>

<template>
  <h1>Search the Qur'an</h1>
  <form class="search" role="search" @submit.prevent="submit">
    <div class="search-words">
      <label for="search-input">Words in {{ languages }}</label>
      <input
        id="search-input"
        v-model="typed"
        type="search"
        dir="auto"
        autocomplete="off"
        autocapitalize="none"
        spellcheck="false"
        enterkeyhint="search"
        aria-describedby="search-help"
      />
    </div>
    <div v-if="metadata">
      <label for="search-part">Search in</label>
      <select id="search-part" v-model="part">
        <option value="">The whole Qur'an</option>
        <option v-if="part && !isPart(part, metadata)" :value="part">Unknown part</option>
        <optgroup label="Surah">
          <option v-for="surah in metadata.surahs" :key="surah.number" :value="`s${surah.number}`">
            {{ surah.number }}. {{ surah.transliteration }}
          </option>
        </optgroup>
        <optgroup label="Juz">
          <option v-for="(_, index) in metadata.juzs" :key="index" :value="`j${index + 1}`">Juz {{ index + 1 }}</option>
        </optgroup>
      </select>
    </div>
    <button type="submit">Search</button>
    <p id="search-help">
      Arabic works without vowel signs. Use quotation marks for an exact phrase, or type a number such as 2:255.
      “Display” has more translations. Those that you choose are searched.
    </p>
  </form>
  <p class="reading-links">
    <RouterLink to="/roots">Find ayahs by the root of a word</RouterLink>
    <RouterLink to="/themes">Find ayahs by theme</RouterLink>
  </p>

  <p class="search-summary" role="status">{{ summary }}</p>
  <LoadError v-if="status === 'failed'" @retry="search()" />
  <FontError v-else-if="status === 'no-font'" @retry="search()" @use-device-font="chooseDeviceFont" />
  <div v-else-if="status === 'unknown-part'" class="message" role="alert">
    <p>This address limits the search to a part of the Qur'an that does not exist.</p>
    <p><RouterLink :to="{ name: 'search', query: { q: query } }">Search the whole Qur'an</RouterLink></p>
  </div>
  <template v-else-if="status === 'ready' && found">
    <RouterLink v-if="found.reference" class="continue" :to="{ name: 'reader', params: { ...found.reference } }">
      <span>Go to ayah</span> {{ surahName(found.reference.surah) }} {{ found.reference.surah }}:{{ found.reference.ayah }}
    </RouterLink>
    <MissingTranslations :ids="failedIds" @retry="search(results.length || undefined)" />
    <div v-if="found.refs.length === 0 && !found.reference" class="message">
      <template v-if="found.query.source === 'translation'">
        <p v-if="found.translations.includes('pickthall-1930')">
          The English translation is from 1930 and uses older words, such as “believeth” and “thou”. Try the beginning of a word,
          or fewer words.
        </p>
        <p v-if="found.translations.includes('quranenc-saeed-sato')">
          In Japanese, try a shorter part of a word, or another spelling: a word in kana does not find the same word in kanji.
        </p>
        <p v-if="found.translations.includes('quranenc-indonesian-affairs')">In Indonesian, try the beginning of a word, or fewer words.</p>
      </template>
      <p v-else>Try fewer words, or a shorter part of a word.</p>
      <p v-if="within">You searched only in a part of the Qur'an.</p>
    </div>
    <template v-if="results.length > 0">
      <p v-if="deviceFontChosen" class="message">
        The Qur'an font is not available. This device's font may draw some marks incorrectly.
      </p>
      <p class="search-source">
        <template v-if="found.query.source === 'translation' && found.translations.length > 1">
          Found in at least one of these translations, which are interpretations of the meaning:
          {{ nameTranslations(found.translations) }}.
        </template>
        <template v-else-if="found.query.source === 'translation'">
          Found in the {{ TRANSLATION_INFO[found.translations[0]!].language }} translation
          {{ TRANSLATION_INFO[found.translations[0]!].by }}, an interpretation of the meaning.
        </template>
        <template v-else-if="found.query.source === 'arabic'">
          Found in Tanzil's text in modern spelling, and shown in Uthmani script.
        </template>
        <template v-else>Found in Tanzil's text in Uthmani script.</template>
        <template v-if="found.query.source !== 'translation'">{{ ' ' + describeTranslations(shownIds) }}</template>
        <RouterLink to="/about">About the texts</RouterLink>
      </p>
      <ol ref="list" class="results">
        <li v-for="result in results" :key="`${result.surah}:${result.ayah}`">
          <RouterLink :to="{ name: 'reader', params: { surah: result.surah, ayah: result.ayah } }">
            {{ surahName(result.surah) }} {{ result.surah }}:{{ result.ayah }}
          </RouterLink>
          <p class="quran" lang="ar" dir="rtl" data-result-arabic><QuranText :text="result.arabic" /></p>
          <TranslationTexts
            v-if="result.translations.length > 0"
            :items="result.translations"
            :terms="found.query.source === 'translation' ? found.query.terms : []"
          />
        </li>
      </ol>
      <button v-if="results.length < found.refs.length" type="button" @click="showMore">
        Show more
      </button>
    </template>
  </template>
</template>
