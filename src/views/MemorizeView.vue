<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import { byNext, isReady, type Passage } from '../services/memorize.ts'
import { loadMetadata } from '../services/quran-data.ts'
import { passages } from '../stores/memorize.ts'
import type { SurahInfo } from '../types/quran.ts'

/** Where the reader comes from. */
const props = defineProps<{ surah: number; ayah: number }>()

const router = useRouter()
const surahs = shallowRef<SurahInfo[]>([])
const failed = ref(false)
const now = shallowRef(new Date())
const host = location.host

const surah = ref(1)
/** Number fields give an empty text while they are empty. */
const from = ref<number | ''>(1)
const to = ref<number | ''>(1)
const ayahCount = computed(() => surahs.value[surah.value - 1]?.ayahCount ?? 1)
/** A few ayahs are enough to begin with. */
const suggest = (first: number) => Math.min(first + 4, ayahCount.value)

function choose(newSurah: number, first: number) {
  surah.value = surahs.value[newSurah - 1] ? newSurah : 1
  from.value = Number.isInteger(first) && first >= 1 && first <= ayahCount.value ? first : 1
  to.value = suggest(from.value)
}
/** The end is never before the beginning. */
function onFrom() {
  if (from.value !== '' && (to.value === '' || to.value < from.value)) to.value = suggest(from.value)
}
const start = () => router.push({ name: 'practice', params: { surah: surah.value, from: from.value, to: to.value } })

/** Leaves out passages that do not exist, for example if the saved data is damaged. */
const known = computed(() => passages.value.filter(({ surah, to }) => to <= (surahs.value[surah - 1]?.ayahCount ?? 0)).sort(byNext))
const groups = computed(() =>
  [
    { name: 'Ready to revise', items: known.value.filter((passage) => isReady(passage, now.value)) },
    { name: 'Later', items: known.value.filter((passage) => passage.next && !isReady(passage, now.value)) },
    { name: 'Without a date', items: known.value.filter((passage) => !passage.next) },
  ].filter(({ items }) => items.length > 0),
)
const nameOf = ({ surah, from, to }: Passage) => `${surahs.value[surah - 1]!.transliteration} ${surah}:${from}${to > from ? `–${to}` : ''}`
const date = (day: string) => new Date(`${day}T00:00`).toLocaleDateString('en', { dateStyle: 'medium' })

async function load() {
  failed.value = false
  try {
    surahs.value = (await loadMetadata()).surahs
    choose(props.surah, props.ayah)
  } catch {
    failed.value = true
  }
}
watch(() => [props.surah, props.ayah], () => choose(props.surah, props.ayah))

// The page can stay open for days.
const onVisible = () => (now.value = new Date())
document.addEventListener('visibilitychange', onVisible)
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))

document.title = 'Memorize · Ayah'
load()
</script>

<template>
  <h1>Memorize</h1>
  <LoadError v-if="failed" @retry="load" />
  <p v-else-if="surahs.length === 0" class="message">Loading…</p>
  <template v-else>
    <p>Choose some ayahs. Ayah can then hide words, and show them again when you want.</p>
    <form class="plan-form" @submit.prevent="start">
      <div class="fields">
        <label>
          <span>Surah</span>
          <select :value="surah" class="wide" @change="choose(Number(($event.target as HTMLSelectElement).value), 1)">
            <option v-for="{ number, transliteration } in surahs" :key="number" :value="number">{{ number }}. {{ transliteration }}</option>
          </select>
        </label>
        <label>
          <span>From ayah</span>
          <input v-model.number="from" type="number" inputmode="numeric" required min="1" :max="ayahCount" @change="onFrom" />
        </label>
        <label>
          <span>To ayah</span>
          <input v-model.number="to" type="number" inputmode="numeric" required :min="from || 1" :max="ayahCount" />
        </label>
      </div>
      <button type="submit">Start</button>
    </form>
    <section v-for="{ name, items } in groups" :key="name" class="history">
      <h2>{{ name }}</h2>
      <ul>
        <li v-for="passage in items" :key="nameOf(passage)">
          <RouterLink :to="{ name: 'practice', params: { surah: passage.surah, from: passage.from, to: passage.to } }">{{ nameOf(passage) }}</RouterLink>
          <span v-if="passage.next && name === 'Later'"> from {{ date(passage.next) }}</span>
        </li>
      </ul>
    </section>
    <p>
      The passages that you keep for revision are saved only in this browser, on this device. Ayah never sends them anywhere.
      <RouterLink to="/notebook">Export them</RouterLink> regularly, together with your notebook. They are not encrypted: anyone who can use this browser can read them, and
      so can other websites published under the same address, {{ host }}.
    </p>
  </template>
</template>
