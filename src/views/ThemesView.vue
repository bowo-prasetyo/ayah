<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import ThemeSource from '../components/ThemeSource.vue'
import { loadThemes } from '../services/quran-data.ts'
import { countReferences, filterThemes, onlyLink } from '../services/themes.ts'
import type { ThemePart } from '../types/themes.ts'

const parts = shallowRef<ThemePart[]>([])
const failed = ref(false)
const query = ref('')
const shown = computed(() =>
  parts.value.map((part) => ({ ...part, themes: filterThemes(part.themes, query.value) })).filter(({ themes }) => themes.length > 0),
)
const total = computed(() => shown.value.reduce((sum, { themes }) => sum + themes.length, 0))

async function load() {
  failed.value = false
  try {
    parts.value = (await loadThemes()).parts
  } catch {
    failed.value = true
  }
}

document.title = 'Themes · Ayah'
load()
</script>

<template>
  <h1>Themes</h1>
  <p>
    Subjects, and ayahs about them. <strong>This is the selection of one book from 1930, not a complete list.</strong> Which ayahs
    belong to a subject is an interpretation. The number says how many passages the book names.
  </p>
  <LoadError v-if="failed" @retry="load" />
  <p v-else-if="parts.length === 0" class="message">Loading…</p>
  <template v-else>
    <label class="filter">
      <span>Find a theme, for example Noah</span>
      <!-- Not v-model, which waits until a phone's keyboard has finished a word. -->
      <input :value="query" type="search" autocomplete="off" spellcheck="false" @input="query = ($event.target as HTMLInputElement).value" />
    </label>
    <p role="status">{{ total }} {{ total === 1 ? 'heading' : 'headings' }}</p>
    <section v-for="part in shown" :key="part.id" :aria-labelledby="`part-${part.id}`">
      <h2 :id="`part-${part.id}`">{{ part.title }}</h2>
      <ul class="themes">
        <li v-for="theme in part.themes" :key="theme.id">
          <template v-if="onlyLink(theme)">
            <RouterLink :to="{ name: 'theme', params: { part: onlyLink(theme)!.part, id: onlyLink(theme)!.id } }">{{ theme.heading }}</RouterLink>
            {{ ' ' }}<span>see {{ onlyLink(theme)!.text }}</span>
          </template>
          <template v-else>
            <RouterLink :to="{ name: 'theme', params: { part: part.id, id: theme.id } }">{{ theme.heading }}</RouterLink>
            {{ ' ' }}<span>({{ countReferences(theme) }})</span>
            <p v-if="theme.entries">{{ theme.entries.map(({ heading }) => heading).join(' · ') }}</p>
          </template>
        </li>
      </ul>
    </section>
    <p>
      The book has no headings for some subjects, such as mercy, patience and knowledge. You can also
      <RouterLink to="/search">search the translations</RouterLink>, or find ayahs by <RouterLink to="/roots">the root of an Arabic word</RouterLink>.
    </p>
    <ThemeSource />
  </template>
</template>
