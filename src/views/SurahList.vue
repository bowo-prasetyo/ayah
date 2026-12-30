<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import BrowseBy from '../components/BrowseBy.vue'
import LoadError from '../components/LoadError.vue'
import PageForm from '../components/PageForm.vue'
import { partOf } from '../services/parts.ts'
import { isReady } from '../services/memorize.ts'
import { portionCount, portionName } from '../services/plan.ts'
import { loadMetadata, loadPages } from '../services/quran-data.ts'
import { filterSurahs } from '../services/surah-text.ts'
import { isExportDue, notebookStatus, unsavedDrafts, unsavedJournalDrafts } from '../stores/notebook.ts'
import { passages } from '../stores/memorize.ts'
import { plan } from '../stores/plan.ts'
import { position } from '../stores/preferences.ts'
import type { AyahRef, SurahInfo } from '../types/quran.ts'

const surahs = shallowRef<SurahInfo[]>([])
/** Null while they are loading, and if they could not be loaded. */
const pageStarts = shallowRef<AyahRef[] | null>(null)
const failed = ref(false)
const query = ref('')
const results = computed(() => filterSurahs(surahs.value, query.value))

const lastRead = computed(() => {
  const surah = surahs.value[(position.value?.surah ?? 0) - 1]
  const ayah = position.value?.ayah ?? 0
  return surah && ayah >= 1 && ayah <= surah.ayahCount ? { surah, ayah } : null
})

const readyCount = computed(() => passages.value.filter((passage) => isReady(passage, new Date())).length)

async function load() {
  failed.value = false
  loadPages().then(({ starts }) => (pageStarts.value = starts), () => {})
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
  <BrowseBy />
  <LoadError v-if="failed" @retry="load" />
  <template v-else-if="surahs.length > 0">
    <RouterLink
      v-if="lastRead"
      class="continue"
      :to="{ name: 'reader', params: { surah: lastRead.surah.number, ayah: lastRead.ayah } }"
    >
      <span>Continue reading</span> {{ lastRead.surah.transliteration }}, ayah {{ lastRead.ayah }}<template v-if="pageStarts"
        >, page {{ partOf(pageStarts, { surah: lastRead.surah.number, ayah: lastRead.ayah }) }}</template
      >
    </RouterLink>
    <RouterLink v-if="plan && plan.days.length < portionCount(plan)" class="continue" to="/plan">
      <span>Reading plan, {{ plan.days.length }} of {{ portionCount(plan) }} read</span> Next: {{ portionName(plan, plan.days.length) }}
    </RouterLink>
    <p class="reading-links">
      <RouterLink v-if="!plan || plan.days.length === portionCount(plan)" to="/plan">Reading plan</RouterLink>
      <RouterLink to="/history">Reading history</RouterLink>
      <RouterLink to="/memorize">Memorize<template v-if="readyCount > 0">, {{ readyCount }} to revise</template></RouterLink>
      <RouterLink to="/themes">Themes</RouterLink>
      <RouterLink to="/statistics">Statistics</RouterLink>
    </p>
    <p v-if="unsavedDrafts.length + unsavedJournalDrafts.length > 0" class="message">
      You have started to write something that is not saved yet. <RouterLink to="/notebook">Show it</RouterLink>
    </p>
    <p v-if="notebookStatus === 'ready' && isExportDue()" class="message">
      Some of your bookmarks, notes, collections or journal entries have no copy yet. <RouterLink to="/notebook">Export them to a file</RouterLink>, because
      browsers can delete what they save.
    </p>
    <div class="finders">
      <label class="filter">
        <span>Find a surah by name or number</span>
        <input v-model="query" type="search" autocomplete="off" />
      </label>
      <PageForm v-if="pageStarts" :starts="pageStarts" />
    </div>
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
    <p v-else class="message">
      No surah matches “{{ query }}”. Try another spelling, or a number from 1 to 114. You can also
      <RouterLink :to="{ name: 'search', query: { q: query } }">search the ayahs for “{{ query }}”</RouterLink>.
    </p>
  </template>
  <p v-else class="message">Loading…</p>
</template>
