<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import { byDay, dayOf, DAYS_KEPT } from '../services/history.ts'
import { loadMetadata } from '../services/quran-data.ts'
import { deleteHistory, history, startHistory } from '../stores/history.ts'
import type { SurahInfo } from '../types/quran.ts'

const surahs = shallowRef<SurahInfo[]>([])
const failed = ref(false)
const confirming = ref(false)
const message = ref('')
const error = ref('')
const host = location.host

/** Leaves out places that do not exist, for example if the saved data is damaged. */
const known = computed(() =>
  (history.value?.entries ?? []).filter(({ surah, ayah }) => ayah >= 1 && ayah <= (surahs.value[surah - 1]?.ayahCount ?? 0)),
)
const days = computed(() => byDay(known.value))

function dayName(day: string) {
  const today = new Date()
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1)
  if (day === dayOf(today)) return 'Today'
  if (day === dayOf(yesterday)) return 'Yesterday'
  return new Date(`${day}T00:00`).toLocaleDateString('en', { dateStyle: 'full' })
}

async function load() {
  failed.value = false
  try {
    surahs.value = (await loadMetadata()).surahs
  } catch {
    failed.value = true
  }
}

function start() {
  message.value = error.value = ''
  if (startHistory()) message.value = 'Your reading history has started.'
  else error.value = 'The history cannot be saved on this device. The storage may be full or blocked.'
}

function remove() {
  confirming.value = false
  message.value = error.value = ''
  deleteHistory()
  if (history.value === null) message.value = 'Your reading history was deleted, and nothing more is recorded.'
  else error.value = 'The history could not be deleted.'
}

document.title = 'Reading history · Ayah'
load()
</script>

<template>
  <h1>Reading history</h1>
  <LoadError v-if="failed" @retry="load" />
  <p v-else-if="surahs.length === 0" class="message">Loading…</p>
  <template v-else>
    <template v-if="history === null">
      <p>
        Ayah can keep a list of the surahs you open on each day, and where you were last. It is off until you start it.
      </p>
      <p>
        The history is saved only in this browser, on this device, and Ayah never sends it anywhere. It is not encrypted: anyone
        who can use this browser can read it, and so can other websites published under the same address, {{ host }}.
      </p>
      <button type="button" @click="start">Start a reading history</button>
    </template>
    <template v-else>
      <p>
        The surahs that were open for at least 10 seconds, and your last place in each. Ayah cannot know what you have read. It
        keeps the last {{ DAYS_KEPT }} days with reading, only in this browser.
      </p>
      <p v-if="days.length === 0">Nothing is recorded yet.</p>
      <section v-for="{ day, entries } in days" :key="day" class="history">
        <h2>{{ dayName(day) }}</h2>
        <ul>
          <li v-for="{ surah, ayah } in entries" :key="surah">
            <RouterLink :to="{ name: 'reader', params: { surah, ayah } }">
              {{ surahs[surah - 1]!.transliteration }}, ayah {{ ayah }}
            </RouterLink>
            of {{ surahs[surah - 1]!.ayahCount }}
          </li>
        </ul>
      </section>
      <button v-if="!confirming" type="button" @click="confirming = true">Stop and delete the history</button>
      <div v-else class="message" role="alert">
        <p>Delete the whole reading history and stop recording? Your bookmarks, notes, collections and journal stay.</p>
        <div class="choices">
          <button type="button" @click="confirming = false">Keep it</button>
          <button type="button" @click="remove">Delete the history</button>
        </div>
      </div>
    </template>
    <p role="status">{{ message }}</p>
    <p v-if="error" class="message" role="alert">{{ error }}</p>
  </template>
</template>
