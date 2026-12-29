<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import WordSource from '../components/WordSource.vue'
import { loadWords } from '../services/quran-data.ts'
import { loadQuranFont } from '../services/quran-font.ts'
import { filterRoots, listRoots, spacedRoot } from '../services/words.ts'

const roots = shallowRef<ReturnType<typeof listRoots>>([])
const failed = ref(false)
const query = ref('')
const shown = computed(() => filterRoots(roots.value, query.value))

async function load() {
  failed.value = false
  // Only letters without marks are shown here, so another font is good enough.
  loadQuranFont()
  try {
    roots.value = listRoots(await loadWords())
  } catch {
    failed.value = true
  }
}

document.title = 'Roots · Ayah'
load()
</script>

<template>
  <h1>Roots</h1>
  <p>
    Most Arabic words are formed from a root of three or four letters. Choose a root to see all ayahs with its words. The number
    says how many words of the Qur'an have it.
    <RouterLink to="/statistics?show=roots">The most frequent roots</RouterLink>
  </p>
  <LoadError v-if="failed" @retry="load" />
  <p v-else-if="roots.length === 0" class="message">Loading…</p>
  <template v-else>
    <label class="filter">
      <span>Find a root, for example رحم</span>
      <!-- Not v-model, which waits until a phone's keyboard has finished a word. -->
      <input :value="query" type="search" dir="auto" autocomplete="off" spellcheck="false" @input="query = ($event.target as HTMLInputElement).value" />
    </label>
    <p role="status">{{ shown.length.toLocaleString('en') }} {{ shown.length === 1 ? 'root' : 'roots' }}</p>
    <ul class="roots" dir="rtl">
      <li v-for="{ root, count } in shown" :key="root">
        <RouterLink :to="{ name: 'root', params: { root } }"
          ><bdi class="word-form" lang="ar" dir="rtl">{{ spacedRoot(root) }}</bdi> <span>{{ count.toLocaleString('en') }}</span></RouterLink
        >
      </li>
    </ul>
    <WordSource />
  </template>
</template>
