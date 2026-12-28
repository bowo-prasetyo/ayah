<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { compareNotebooks, MAX_FILE_SIZE, NotebookFileError, readNotebook, type NoteChoice } from '../services/notebook.ts'
import { loadMetadata } from '../services/quran-data.ts'
import { entries, importEntries } from '../stores/notebook.ts'

const emit = defineEmits<{ imported: [message: string] }>()

const input = useTemplateRef('input')
const error = ref('')
const read = shallowRef<ReturnType<typeof readNotebook> | null>(null)
const choice = ref<NoteChoice>('both')
const busy = ref(false)
const effect = computed(() => read.value && compareNotebooks(entries, read.value.entries))

const count = (number: number, word: string) => `${number.toLocaleString('en')} ${word}${number === 1 ? '' : 's'}`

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
  const { bookmarks, notes } = effect.value!
  try {
    await importEntries(read.value, choice.value)
    read.value = null
    emit('imported', `Imported a file with ${count(bookmarks, 'bookmark')} and ${count(notes, 'note')}.`)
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
    </p>
    <fieldset v-if="effect.differentNotes > 0">
      <legend>
        {{ effect.differentNotes === 1 ? 'One ayah has' : `${effect.differentNotes} ayahs have` }} a different note in the file
      </legend>
      <label><input v-model="choice" type="radio" value="both" /> Keep both texts, one below the other</label>
      <label><input v-model="choice" type="radio" value="mine" /> Keep only the notes on this device</label>
      <label><input v-model="choice" type="radio" value="file" /> Replace them with the notes in the file</label>
    </fieldset>
    <div class="choices">
      <button type="submit" :disabled="busy">Add to my notebook</button>
      <button type="button" :disabled="busy" @click="read = null">Cancel</button>
    </div>
  </form>
</template>
