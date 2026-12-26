<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import { loadMetadata } from '../services/quran-data.ts'
import { filterSurahs } from '../services/surah-text.ts'
import type { SurahInfo } from '../types/quran.ts'

const surahs = shallowRef<SurahInfo[]>([])
const failed = ref(false)
const query = ref('')
const results = computed(() => filterSurahs(surahs.value, query.value))

async function load() {
  failed.value = false
  try {
    surahs.value = (await loadMetadata()).surahs
  } catch {
    failed.value = true
  }
}

document.title = 'Ayah: read the Qur’an'
load()
</script>

<template>
  <h1>Surahs</h1>
  <LoadError v-if="failed" @retry="load" />
  <template v-else-if="surahs.length > 0">
    <label class="filter">
      <span>Find a surah by name or number</span>
      <input v-model="query" type="search" autocomplete="off" />
    </label>
    <p class="visually-hidden" role="status">{{ query ? `${results.length} surahs found` : '' }}</p>
    <ol v-if="results.length > 0" class="surahs">
      <li v-for="surah in results" :key="surah.number">
        <RouterLink :to="{ name: 'reader', params: { surah: surah.number } }">
          <span class="number">{{ surah.number }}</span>
          <span class="names">
            <span class="transliteration">{{ surah.transliteration }}</span>
            <span class="details">{{ surah.englishName }} · {{ surah.ayahCount }} ayahs</span>
          </span>
          <span class="arabic-name" lang="ar" dir="rtl">{{ surah.name }}</span>
        </RouterLink>
      </li>
    </ol>
    <p v-else class="message">No surah matches “{{ query }}”. Try another spelling, or a number from 1 to 114.</p>
  </template>
  <p v-else class="message">Loading…</p>
</template>
