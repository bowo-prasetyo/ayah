<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { compareNotebooks, MAX_FILE_SIZE, NotebookFileError, readNotebook, type NoteChoice } from '../services/notebook.ts'
import { loadMetadata } from '../services/quran-data.ts'
import { entries, importNotebook, journal } from '../stores/notebook.ts'

const emit = defineEmits<{ imported: [message: string] }>()

const input = useTemplateRef('input')
const error = ref('')
const read = shallowRef<ReturnType<typeof readNotebook> | null>(null)
const choice = ref<NoteChoice>('both')
const busy = ref(false)
const effect = computed(() => read.value && compareNotebooks(entries, journal, read.value))

const count = (number: number, word: string, words = `${word}s`) => `${number.toLocaleString('en')} ${number === 1 ? word : words}`
const texts = (number: number) => count(number, 'journal entry', 'journal entries')
const different = computed(() => {
  const { differentNotes: notes, differentJournal: entries } = effect.value!
  const parts = [
    ...(notes > 0 ? [notes === 1 ? 'One ayah has a different note in the file' : `${notes} ayahs have a different note in the file`] : []),
    ...(entries > 0 ? [entries === 1 ? 'One journal entry is different in the file' : `${entries} journal entries are different in the file`] : []),
  ]
  return parts.join('. ')
})

async function choose() {
  const file = input.value?.files?.[0]
  error.value = ''
  read.value = null
  choice.value = 'both'
  if (!file) return
  try {
    if (file.size > MAX_FILE_SIZE) throw new NotebookFileError('The file is too large to be a notebook exported from Ayah.')
    const text = await file.text()
    read.value = readNotebook(text, (await loadMetadata()).surahs)
  } catch (reason) {
    error.value = reason instanceof NotebookFileError ? reason.message : 'The file could not be read.'
  } finally {
    // The same file can be chosen again.
    if (input.value) input.value.value = ''
  }
}

async function add() {
  if (!read.value) return
  busy.value = true
  const { bookmarks, notes, journal: written } = effect.value!
  try {
    await importNotebook(read.value, choice.value)
    read.value = null
    emit('imported', `Imported a file with ${count(bookmarks, 'bookmark')}, ${count(notes, 'note')} and ${texts(written)}.`)
  } catch {
    error.value = 'The file could not be saved on this device. The storage may be full or blocked.'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <input ref="input" class="visually-hidden" type="file" accept=".json,application/json" tabindex="-1" aria-hidden="true" @change="choose" />
  <button type="button" @click="input?.click()">Import a file</button>
  <div v-if="error" class="message" role="alert">
    <p>{{ error }}</p>
    <p>Nothing was imported, and your notebook has not changed.</p>
  </div>
  <form v-if="read && effect" class="message" aria-label="Import" @submit.prevent="add">
    <p role="status">
      The file has {{ count(effect.bookmarks, 'bookmark') }} and {{ count(effect.notes, 'note') }}. New here:
      {{ count(effect.newBookmarks, 'bookmark') }} and {{ count(effect.newNotes, 'note') }}. Nothing in your notebook is
      removed.
      <template v-if="effect.collections > 0">
        The file also has {{ count(effect.collections, 'collection') }}.
        {{ count(effect.newInCollections, 'ayah') }} will be added to a collection.
      </template>
      <template v-if="effect.journal > 0"> It has {{ texts(effect.journal) }}, {{ effect.newJournal }} of them new.</template>
    </p>
    <fieldset v-if="different">
      <legend>{{ different }}</legend>
      <label><input v-model="choice" type="radio" value="both" /> Keep both texts, one below the other</label>
      <label><input v-model="choice" type="radio" value="mine" /> Keep only the texts on this device</label>
      <label><input v-model="choice" type="radio" value="file" /> Replace them with the texts in the file</label>
    </fieldset>
    <div class="choices">
      <button type="submit" :disabled="busy">Add to my notebook</button>
      <button type="button" :disabled="busy" @click="read = null">Cancel</button>
    </div>
  </form>
</template>
