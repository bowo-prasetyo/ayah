<script setup lang="ts">
import { computed, nextTick, onActivated, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import FontError from '../components/FontError.vue'
import LoadError from '../components/LoadError.vue'
import WordSource from '../components/WordSource.vue'
import { offerFile } from '../services/download.ts'
import { divisionsFrom, startOf } from '../services/parts.ts'
import { loadDivisions, loadMetadata, loadWords } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { loadTexts } from '../services/search-text.ts'
import {
  countForms,
  countLetters,
  countModern,
  countRoots,
  countWordsWith,
  countWritten,
  filterFrequencies,
  sizesOf,
  sumOf,
  type Frequency,
  type Measure,
  type Size,
} from '../services/statistics.ts'
import { writeStatistics } from '../services/statistics-file.ts'
import { spacedRoot } from '../services/words.ts'

/** Taken from the address. Anything unknown means the first choice. */
const props = defineProps<{ show: string; by: string; order: string }>()

const LISTS = {
  surahs: { title: 'Surahs', one: 'Surah' },
  juz: { title: 'Juz', one: 'Juz' },
  roots: { title: 'Roots', one: 'Root' },
  forms: { title: 'Dictionary forms', one: 'Dictionary form' },
  written: { title: 'Words as written', one: 'Word' },
  modern: { title: 'Words in modern spelling', one: 'Word' },
  letters: { title: 'Letters', one: 'Letter' },
}
type List = keyof typeof LISTS
const MEASURES: Record<Measure, string> = { words: 'Words', letters: 'Letters', ayahs: 'Ayahs' }
const AT_ONCE = 20
/** What the shares are shares of, if not of all words. */
const WHOLE: Partial<Record<List, string>> = { roots: 'words that have a root', forms: 'words that have a dictionary form', letters: 'letters' }

const router = useRouter()
const list = computed(() => (Object.hasOwn(LISTS, props.show) ? props.show : 'surahs') as List)
const measure = computed(() => (Object.hasOwn(MEASURES, props.by) ? props.by : 'words') as Measure)
const longestFirst = computed(() => props.order === 'longest')
const isParts = computed(() => list.value === 'surahs' || list.value === 'juz')

const status = ref<'loading' | 'ready' | 'failed' | 'no-font'>('loading')
const totals = shallowRef<{ size: Size; roots: number; forms: number } | null>(null)
const revelation = shallowRef<{ name: string; surahs: number; size: Size }[]>([])
const parts = shallowRef<{ name: string; to: object; size: Size; cells: (string | number)[] }[]>([])
const frequencies = shallowRef<Frequency[]>([])
const query = ref('')
const shown = ref(AT_ONCE)

const number = (value: number) => value.toLocaleString('en')
const share = (value: number, whole: number) => {
  const percent = (value / whole) * 100
  return percent < 0.01 ? '< 0.01%' : `${percent.toFixed(percent < 1 ? 2 : 1)}%`
}

/** How many words or letters the frequencies were counted in. */
const whole = ref(0)

const rows = computed(() => {
  if (!isParts.value) {
    return filterFrequencies(frequencies.value, query.value).map(({ name, count, root }) => ({
      name: list.value === 'roots' ? spacedRoot(name) : name,
      value: count,
      to: root && { name: 'root', params: { root }, query: list.value === 'forms' ? { form: name } : {} },
    }))
  }
  const all = parts.value.map(({ name, to, size }) => ({ name, to, value: size[measure.value] }))
  return longestFirst.value ? all.sort((a, b) => b.value - a.value) : all
})
const largest = computed(() =>
  isParts.value ? Math.max(...rows.value.map(({ value }) => value)) : (frequencies.value[0]?.count ?? 1),
)
const sum = computed(() => (isParts.value ? totals.value!.size[measure.value] : whole.value))

async function prepare(wanted: List, texts: string[][]) {
  const data = await loadWords()
  if (wanted === 'roots') return countRoots(data)
  if (wanted === 'forms') return countForms(data)
  if (wanted === 'written') return countWritten(texts, data)
  if (wanted === 'modern') return countModern(await loadTexts('arabic'))
  return countLetters(texts)
}

let loads = 0
async function load() {
  const id = ++loads
  const wanted = list.value
  const font = deviceFontChosen.value || loadQuranFont()
  status.value = 'loading'
  try {
    const [{ surahs }, { quarters }, data, texts] = await Promise.all([loadMetadata(), loadDivisions(), loadWords(), loadTexts('uthmani')])
    const bySurah = sizesOf(surahs.map((surah) => ({ surah: surah.number, ayah: 1 })), texts, data)
    const { juzs } = divisionsFrom(quarters)
    const newParts =
      wanted === 'juz'
        ? sizesOf(juzs, texts, data).map((size, index) => ({
            name: `Juz ${index + 1}`,
            to: startOf(juzs[index]!),
            size,
            cells: [index + 1, juzs[index]!.surah, juzs[index]!.ayah],
          }))
        : surahs.map((surah, index) => ({
            name: `${surah.number}. ${surah.transliteration}`,
            to: { name: 'reader', params: { surah: surah.number } },
            size: bySurah[index]!,
            cells: [surah.number, surah.transliteration, surah.revelationType],
          }))
    const newFrequencies = wanted === 'surahs' || wanted === 'juz' ? [] : await prepare(wanted, texts)
    // Only lists of whole words have signs that another font may draw incorrectly.
    const fontReady = ['forms', 'written'].includes(wanted) ? await font : true
    if (id !== loads) return
    totals.value ??= { size: sumOf(bySurah), roots: data.roots.length, forms: countForms(data).length }
    revelation.value = (['Meccan', 'Medinan'] as const).map((name) => {
      const sizes = bySurah.filter((_, index) => surahs[index]!.revelationType === name)
      return { name, surahs: sizes.length, size: sumOf(sizes) }
    })
    parts.value = newParts
    frequencies.value = newFrequencies
    whole.value =
      wanted === 'roots' || wanted === 'forms'
        ? countWordsWith(wanted === 'roots' ? 'root' : 'lemma', data)
        : newFrequencies.reduce((sum, { count }) => sum + count, 0)
    status.value = fontReady ? 'ready' : 'no-font'
  } catch {
    if (id === loads) status.value = 'failed'
  }
}

const body = useTemplateRef('body')
async function showMore() {
  const next = shown.value
  shown.value += next === AT_ONCE ? 80 : 100
  await nextTick()
  // The button moves down, or disappears. Keyboard and screen reader users continue at the first new row.
  body.value?.querySelectorAll<HTMLElement>('tbody th')[next]?.focus()
}

/** The whole list, also what a filter or "Show more" hides now. */
async function download() {
  const { size } = totals.value!
  const name = list.value
  const isForms = name === 'forms'
  const cells = isParts.value
    ? parts.value.map(({ cells, size }) => [...cells, size.ayahs, size.words, size.letters])
    : frequencies.value.map(({ name, count, root }) => (isForms ? [name, root ?? '', count] : [name, count]))
  const counted = isParts.value
    ? `All together: ${size.ayahs} ayahs, ${size.words} words, ${size.letters} letters.`
    : `Shares on the page are shares of ${whole.value} ${WHOLE[name] ?? 'words'}.`
  const version = import.meta.env.APP_VERSION
  offerFile(`ayah-${version}-${name}.csv`, await writeStatistics(name, LISTS[name].title, cells, counted, version), 'text/csv')
}

const choose = (by: string, order: string) => router.replace({ name: 'statistics', query: { show: list.value, by, order } })

function chooseDeviceFont() {
  deviceFontChosen.value = true
  load()
}

const setTitle = () => (document.title = `Statistics: ${LISTS[list.value].title} · Ayah`)
// This page stays in memory while the reader opens a surah or a root, so that "Back" returns to the same place.
onActivated(setTitle)
watch(
  list,
  () => {
    setTitle()
    query.value = ''
    shown.value = AT_ONCE
    load()
  },
  { immediate: true },
)
watch(query, () => (shown.value = AT_ONCE))
</script>

<template>
  <h1>Statistics</h1>
  <p>
    Every number here is counted on your device, in the text that Ayah shows. Other books and websites can have other numbers,
    because they count in another way. A number says nothing about the importance or the meaning of a word.
  </p>
  <dl v-if="totals" class="totals">
    <div><dt>Surahs</dt><dd>114</dd></div>
    <div><dt>Ayahs</dt><dd>{{ number(totals.size.ayahs) }}</dd></div>
    <div><dt>Words</dt><dd>{{ number(totals.size.words) }}</dd></div>
    <div><dt>Letters</dt><dd>{{ number(totals.size.letters) }}</dd></div>
    <div><dt>Roots</dt><dd>{{ number(totals.roots) }}</dd></div>
    <div><dt>Dictionary forms</dt><dd>{{ number(totals.forms) }}</dd></div>
  </dl>
  <nav class="collections" aria-label="Lists">
    <RouterLink v-for="({ title }, name) in LISTS" :key="name" v-slot="{ href, navigate }" custom :to="{ name: 'statistics', query: { show: name } }">
      <a :href="href" class="collection" :aria-current="name === list ? 'page' : undefined" @click="navigate">{{ title }}</a>
    </RouterLink>
  </nav>
  <LoadError v-if="status === 'failed'" @retry="load()" />
  <FontError v-else-if="status === 'no-font'" @retry="load()" @use-device-font="chooseDeviceFont" />
  <p v-else-if="status === 'loading'" class="message">Counting…</p>
  <template v-else>
    <h2>{{ LISTS[list].title }}</h2>

    <template v-if="isParts">
      <div class="finders">
        <label
          >Show
          <select :value="measure" @change="choose(($event.target as HTMLSelectElement).value, order)">
            <option v-for="(name, key) in MEASURES" :key="key" :value="key">{{ name }}</option>
          </select></label
        >
        <label
          >Order
          <select :value="longestFirst ? 'longest' : 'number'" @change="choose(measure, ($event.target as HTMLSelectElement).value)">
            <option value="number">By number</option>
            <option value="longest">Longest first</option>
          </select></label
        >
      </div>
    </template>
    <template v-else>
      <p v-if="list === 'roots'">
        Most Arabic words are formed from a root of three or four letters. {{ number(whole) }} words have one, and
        the share is a share of these. Particles, pronouns and some names have none. <RouterLink to="/roots">Find a root</RouterLink>
      </p>
      <p v-else-if="list === 'forms'">
        Different forms of a word, for example its singular in different cases, are counted together under the form in a dictionary.
        {{ number(whole) }} words have one in the corpus, and the share is a share of these. Prefixes such as “and” or “the” are not counted.
      </p>
      <p v-else-if="list === 'written'">
        Words are the same only if all their letters and signs are the same. The same word can appear more than once, because its
        ending and the word before it change its signs. Prefixes such as “and” or “the” are part of a word.
      </p>
      <p v-else-if="list === 'modern'">
        Words of Tanzil's text in modern spelling (Simple Clean), which has no vowel signs. Words that are written the same without
        them, such as مَن and مِن, are counted together. This spelling divides some words, such as يا أيها, so there are
        {{ number(whole) }} words instead of {{ number(totals!.size.words) }}.
      </p>
      <p v-else>
        Letters of the Uthmani text as they are written. All forms of alef are one letter, and ى is counted as ي. A hamza belongs to
        the letter that carries it, and is counted only where it stands alone (ء). Vowel signs and small letters, such as the small
        alef above a line, are not counted.
      </p>
      <label v-if="list !== 'letters' && list !== 'roots'" class="filter">
        <span>Find words that contain, for example, رحم</span>
        <!-- Not v-model, which waits until a phone's keyboard has finished a word. -->
        <input :value="query" type="search" dir="auto" autocomplete="off" spellcheck="false" @input="query = ($event.target as HTMLInputElement).value" />
      </label>
      <p v-if="deviceFontChosen" class="message">The Qur'an font is not available. This device's font may draw some marks incorrectly.</p>
      <p role="status">{{ number(rows.length) }} different {{ rows.length === 1 ? LISTS[list].one.toLowerCase() : `${LISTS[list].one.toLowerCase()}s` }}</p>
    </template>

    <div v-if="rows.length > 0" ref="body">
      <table class="statistics">
        <thead>
          <tr>
            <th scope="col">{{ LISTS[list].one }}</th>
            <th scope="col">{{ isParts ? MEASURES[measure] : 'Number' }}</th>
            <th scope="col">Share</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows.slice(0, shown)" :key="row.name">
            <th scope="row" tabindex="-1">
              <component :is="row.to ? RouterLink : 'span'" :to="row.to || undefined"
                ><template v-if="isParts">{{ row.name }}</template
                ><bdi v-else class="word-form" lang="ar" dir="rtl">{{ row.name }}</bdi></component
              >
              <span class="length" :style="{ width: `${(row.value / largest) * 100}%` }"></span>
            </th>
            <td>{{ number(row.value) }}</td>
            <td>{{ share(row.value, sum) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="finders">
      <button v-if="shown < rows.length" type="button" @click="showMore">Show more</button>
      <button type="button" @click="download">Download as CSV</button>
    </div>
    <p class="word-source">
      The file has the whole list as a table for a spreadsheet or a program for statistics, with the way of counting, the sources and
      their terms below it. When you publish these numbers, name the sources.
    </p>

    <template v-if="list === 'surahs'">
      <h2>Meccan and Medinan surahs</h2>
      <table class="statistics">
        <thead>
          <tr>
            <th scope="col">Revelation</th>
            <th scope="col">Surahs</th>
            <th scope="col">Ayahs</th>
            <th scope="col">Words</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="{ name, surahs, size } in revelation" :key="name">
            <th scope="row">{{ name }}</th>
            <td>{{ surahs }}</td>
            <td>{{ number(size.ayahs) }}</td>
            <td>{{ number(size.words) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="word-source">
        As classified by the Tanzil Project. Scholars differ on some surahs, and some surahs have ayahs from both times.
      </p>
    </template>

    <h2>How it is counted</h2>
    <p class="word-source">
      The text is the Uthmani text of the Tanzil Project, version 1.1, with 6,236 ayahs. The basmalah is counted in 1:1, where it is an
      ayah, and in 27:30, but not where it stands above a surah without a number. The words are divided as in the Quranic Arabic Corpus:
      “and”, “the” or a pronoun that is joined to a word is a part of it.
      <a href="https://github.com/bowo-prasetyo/ayah/blob/main/docs/design/SOFTWARE_DESIGN.md#47-quran-statistics">All rules</a>
    </p>
    <WordSource />
  </template>
</template>
