<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import BrowseBy from '../components/BrowseBy.vue'
import LoadError from '../components/LoadError.vue'
import { divisionsFrom, partOf, startOf } from '../services/parts.ts'
import { loadDivisions, loadMetadata, loadPages } from '../services/quran-data.ts'
import type { AyahRef, SurahInfo } from '../types/quran.ts'

const surahs = shallowRef<SurahInfo[]>([])
const quarters = shallowRef<AyahRef[]>([])
/** Null while they are loading, and if they could not be loaded. */
const pageStarts = shallowRef<AyahRef[] | null>(null)
const failed = ref(false)

const FRACTIONS = ['¼', '½', '¾']
const place = ({ surah, ayah }: AyahRef) => `${surah}:${ayah}`

const juzs = computed(() =>
  divisionsFrom(quarters.value).juzs.map((start, index) => ({
    number: index + 1,
    start,
    surah: surahs.value[start.surah - 1]!.transliteration,
    hizbs: [0, 1].map((half) => {
      const first = index * 8 + half * 4
      const [begin, ...others] = quarters.value.slice(first, first + 4)
      return { number: first / 4 + 1, start: begin!, quarters: others }
    }),
  })),
)

async function load() {
  failed.value = false
  loadPages().then(({ starts }) => (pageStarts.value = starts), () => {})
  try {
    const [metadata, divisions] = await Promise.all([loadMetadata(), loadDivisions()])
    surahs.value = metadata.surahs
    quarters.value = divisions.quarters
  } catch {
    failed.value = true
  }
}

document.title = 'Juz and hizb · Ayah'
load()
</script>

<template>
  <h1>Juz and hizb</h1>
  <BrowseBy />
  <LoadError v-if="failed" @retry="load" />
  <template v-else-if="juzs.length > 0">
    <p>The Qur'an has 30 juz. Each has two hizb, and each hizb has four quarters.</p>
    <ol class="juzs">
      <li v-for="juz in juzs" :key="juz.number">
        <h2>
          <RouterLink :to="startOf(juz.start)">Juz {{ juz.number }}</RouterLink>
        </h2>
        <p class="details">
          From {{ juz.surah }} {{ place(juz.start) }}<template v-if="pageStarts"> · Page {{ partOf(pageStarts, juz.start) }}</template>
        </p>
        <ul v-for="hizb in juz.hizbs" :key="hizb.number" :aria-label="`Hizb ${hizb.number}`">
          <li><RouterLink :to="startOf(hizb.start)">Hizb {{ hizb.number }}</RouterLink></li>
          <li v-for="(start, index) in hizb.quarters" :key="index">
            <RouterLink :to="startOf(start)"
              >{{ FRACTIONS[index] }} <span class="visually-hidden">of hizb {{ hizb.number }}, </span>{{ place(start) }}</RouterLink
            >
          </li>
        </ul>
      </li>
    </ol>
  </template>
  <p v-else class="message">Loading…</p>
</template>
