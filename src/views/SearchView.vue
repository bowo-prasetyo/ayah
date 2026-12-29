<script setup lang="ts">
import { computed, nextTick, onActivated, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import FontError from '../components/FontError.vue'
import LoadError from '../components/LoadError.vue'
import QuranText from '../components/QuranText.ts'
import { loadMetadata, loadSurah, loadTranslation } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { loadLines } from '../services/search-text.ts'
import { isPart, markMatches, parseQuery, parseReference, searchLines, type Query } from '../services/search.ts'
import { splitBasmalah } from '../services/surah-text.ts'
import { searchedTranslation, TRANSLATION_INFO, type TranslationId } from '../services/translations.ts'
import { preferences } from '../stores/preferences.ts'
import type { AyahRef, GeneratedMetadata } from '../types/quran.ts'

/** `within` is a surah ("s2"), a juz ("j30"), or empty for the whole Qur'an. */
const props = defineProps<{ query: string; within: string }>()

const AT_ONCE = 20

interface Result extends AyahRef {
  arabic: string
  translation: { text: string; match: boolean }[] | null
}
interface Found {
  query: Query
  /** The translation that was searched, or that is shown with the Arabic. */
  translation: TranslationId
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

const searched = computed(() => searchedTranslation(preferences.translation))
const shown = computed(() => TRANSLATION_INFO[found.value?.translation ?? searched.value])
const showTranslation = computed(() => found.value?.query.source === 'translation' || preferences.translation !== 'none')
const surahName = (number: number) => metadata.value!.surahs[number - 1]!.transliteration
const summary = computed(() => {
  if (status.value === 'searching') return 'Searching…'
  const count = found.value?.refs.length
  if (status.value !== 'ready' || count === undefined) return ''
  if (count === 0) return found.value!.reference ? '' : 'No ayah found.'
  const shown = results.value.length < count ? ` The first ${results.value.length} are shown.` : ''
  return `${count === 1 ? '1 ayah' : `${count.toLocaleString('en')} ayahs`} found.${shown}`
})

/** Reads the texts of some results. They are shown exactly as in the reader. */
const readResults = (refs: AyahRef[], { source, terms }: Query, chosen: TranslationId) =>
  Promise.all(
    refs.map(async ({ surah, ayah }): Promise<Result> => {
      const [file, translation] = await Promise.all([
        loadSurah(surah),
        showTranslation.value ? loadTranslation(chosen, surah) : null,
      ])
      const translated = translation?.ayahs[ayah - 1]
      return {
        surah,
        ayah,
        arabic: splitBasmalah(file).ayahs[ayah - 1]!,
        translation: translated === undefined ? null : markMatches(translated, source === 'translation' ? terms : []),
      }
    }),
  )

let searches = 0
/** With a number, the same search shows that many results, and stays on screen meanwhile. */
async function search(count?: number) {
  const id = ++searches
  const isCurrent = () => id === searches
  const query = parseQuery(props.query)
  const translation = searched.value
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
    const refs = reference ? [] : searchLines(await loadLines(query.source, translation), query, props.within, info)
    if (!isCurrent()) return
    found.value = { query, translation, refs, reference }
    const texts = await readResults(refs.slice(0, count ?? AT_ONCE), query, translation)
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
watch(showTranslation, (show) => {
  if (show && results.value.some(({ translation }) => translation === null)) search(results.value.length)
})
watch(searched, () => {
  if (found.value?.query.source === 'translation') search()
  else if (results.value.length > 0) search(results.value.length)
})
</script>

<template>
  <h1>Search the Qur'an</h1>
  <form class="search" role="search" @submit.prevent="submit">
    <div class="search-words">
      <label for="search-input">Words in Arabic or {{ TRANSLATION_INFO[searched].language }}</label>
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
      “Display” has other translations, which you can then search.
    </p>
  </form>
  <p><RouterLink to="/roots">Find ayahs by the root of a word</RouterLink></p>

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
    <div v-if="found.refs.length === 0 && !found.reference" class="message">
      <p v-if="found.query.source === 'translation' && found.translation === 'pickthall-1930'">
        The English translation is from 1930 and uses older words, such as “believeth” and “thou”. Try the beginning of a
        word, or fewer words.
      </p>
      <p v-else-if="found.query.source === 'translation' && found.translation === 'quranenc-saeed-sato'">
        Try a shorter part of a word, or another spelling: a word in kana does not find the same word in kanji.
      </p>
      <p v-else>Try fewer words, or a shorter part of a word.</p>
      <p v-if="within">You searched only in a part of the Qur'an.</p>
    </div>
    <template v-if="results.length > 0">
      <p v-if="deviceFontChosen" class="message">
        The Qur'an font is not available. This device's font may draw some marks incorrectly.
      </p>
      <p class="search-source">
        <template v-if="found.query.source === 'translation'">
          Found in the {{ shown.language }} translation {{ shown.by }}, an interpretation of the meaning.
        </template>
        <template v-else-if="found.query.source === 'arabic'">
          Found in Tanzil's text in modern spelling, and shown in Uthmani script.
        </template>
        <template v-else>Found in Tanzil's text in Uthmani script.</template>
        <template v-if="found.query.source !== 'translation' && showTranslation">
          The {{ shown.language }} is an interpretation of the meaning {{ shown.by }}.
        </template>
        <RouterLink to="/about">About the texts</RouterLink>
      </p>
      <ol ref="list" class="results">
        <li v-for="result in results" :key="`${result.surah}:${result.ayah}`">
          <RouterLink :to="{ name: 'reader', params: { surah: result.surah, ayah: result.ayah } }">
            {{ surahName(result.surah) }} {{ result.surah }}:{{ result.ayah }}
          </RouterLink>
          <p class="quran" lang="ar" dir="rtl" data-result-arabic><QuranText :text="result.arabic" /></p>
          <p v-if="showTranslation && result.translation" class="translation" :lang="shown.lang" data-result-translation>
            <template v-for="(piece, index) in result.translation" :key="index"
              ><mark v-if="piece.match">{{ piece.text }}</mark
              ><template v-else>{{ piece.text }}</template></template
            >
          </p>
        </li>
      </ol>
      <button v-if="results.length < found.refs.length" type="button" @click="showMore">
        Show more
      </button>
    </template>
  </template>
</template>
