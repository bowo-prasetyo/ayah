<script setup lang="ts">
import { computed, nextTick, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import JournalForm from '../components/JournalForm.vue'
import LoadError from '../components/LoadError.vue'
import NotebookNav from '../components/NotebookNav.vue'
import { dayOf } from '../services/history.ts'
import { newestFirst, type JournalEntry } from '../services/notebook.ts'
import { loadMetadata } from '../services/quran-data.ts'
import { splitReferences } from '../services/references.ts'
import { journal, journalConflicts, journalDrafts, loadNotebook, notebookStatus } from '../stores/notebook.ts'
import type { SurahInfo } from '../types/quran.ts'

const surahs = shallowRef<SurahInfo[]>([])
const failed = ref(false)
const message = ref('')

const days = computed(() => {
  const found = new Map<string, JournalEntry[]>()
  for (const entry of [...journal.values()].sort(newestFirst)) {
    const same = found.get(entry.day)
    if (same) same.push(entry)
    else found.set(entry.day, [entry])
  }
  return [...found].map(([day, entries]) => ({ day, name: dayName(day), entries }))
})
/** Not in the list: new, or deleted in another tab while they were being changed here. */
const newDrafts = computed(() => [...journalDrafts.keys()].filter((id) => !journal.has(id)))

function dayName(day: string) {
  const date = new Date(`${day}T00:00`)
  return date.toLocaleDateString('en', { dateStyle: 'full' })
}

async function load() {
  failed.value = false
  try {
    surahs.value = (await loadMetadata()).surahs
  } catch {
    failed.value = true
  }
}

function write() {
  message.value = ''
  journalDrafts.set(crypto.randomUUID(), { day: dayOf(new Date()), text: '', base: '' })
}

function edit({ id, day, text, updatedAt }: JournalEntry) {
  message.value = ''
  journalDrafts.set(id, { day, text, base: updatedAt })
}

async function close(id: string, result: string) {
  journalDrafts.delete(id)
  journalConflicts.delete(id)
  message.value = result
  await nextTick()
  document.getElementById(journal.has(id) ? `edit-${id}` : 'new-entry')?.focus()
}

document.title = 'Journal · Ayah'
load()
</script>

<template>
  <NotebookNav />
  <h1>Journal</h1>
  <LoadError v-if="failed" @retry="load" />
  <div v-else-if="notebookStatus === 'unavailable'" class="message" role="alert">
    <p>This browser does not let Ayah read its storage, for example in a private window. The journal cannot be used.</p>
    <button type="button" @click="loadNotebook">Try again</button>
  </div>
  <p v-else-if="notebookStatus === 'loading' || surahs.length === 0" class="message">Loading…</p>
  <template v-else>
    <p>
      Write down what you learn or think about as you study. The number of an ayah, such as 2:255, becomes a link. Like your
      notes, the journal is saved only in this browser and is not encrypted.
      <RouterLink to="/notebook">Export it</RouterLink> regularly.
    </p>
    <JournalForm v-for="id in newDrafts" :id="id" :key="id" :close="(result) => close(id, result)" />
    <button v-if="newDrafts.length === 0" id="new-entry" type="button" @click="write">New entry</button>
    <p role="status">{{ message }}</p>
    <section v-for="{ day, name, entries } in days" :key="day" class="journal-day">
      <h2>{{ name }}</h2>
      <template v-for="entry in entries" :key="entry.id">
        <JournalForm v-if="journalDrafts.has(entry.id)" :id="entry.id" :close="(result) => close(entry.id, result)" />
        <div v-else class="note" data-entry>
          <!-- On one line, because every space in this paragraph is shown. -->
          <p class="note-text" dir="auto"><template v-for="(part, index) in splitReferences(entry.text, surahs)" :key="index"><RouterLink v-if="part.to" :to="{ name: 'reader', params: { ...part.to } }">{{ part.text }}</RouterLink><template v-else>{{ part.text }}</template></template></p>
          <button :id="`edit-${entry.id}`" type="button" :aria-label="`Edit entry of ${name}`" @click="edit(entry)">Edit</button>
        </div>
      </template>
    </section>
  </template>
</template>
