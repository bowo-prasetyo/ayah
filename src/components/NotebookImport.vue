<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef } from 'vue'
import { useRouter } from 'vue-router'
import { compareNotebooks, MAX_FILE_SIZE, NotebookFileError, readNotebook, type NoteChoice, type PlanChoice } from '../services/notebook.ts'
import { portionCount } from '../services/plan.ts'
import { loadMetadata } from '../services/quran-data.ts'
import { readFile } from '../services/sharing.ts'
import { passages } from '../stores/memorize.ts'
import { entries, importNotebook, journal } from '../stores/notebook.ts'
import { plan } from '../stores/plan.ts'
import { opened } from '../stores/sharing.ts'

const emit = defineEmits<{ imported: [message: string] }>()

const router = useRouter()
const input = useTemplateRef('input')
const error = ref('')
const read = shallowRef<ReturnType<typeof readNotebook> | null>(null)
const choice = ref<NoteChoice>('both')
const planChoice = ref<PlanChoice>('mine')
const busy = ref(false)
const effect = computed(() => read.value && compareNotebooks(entries, journal, { plan: plan.value, passages: passages.value }, read.value))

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
  planChoice.value = 'mine'
  if (!file) return
  try {
    if (file.size > MAX_FILE_SIZE) throw new NotebookFileError('The file is too large to be a notebook exported from Ayah.')
    const text = await file.text()
    const { surahs } = await loadMetadata()
    const shared = readFile(text, surahs)
    if (shared) {
      // A collection from someone else has its own page, which shows it before anything is saved.
      opened.value = shared
      await router.push({ name: 'shared' })
    } else read.value = readNotebook(text, surahs)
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
  const { bookmarks, notes, journal: written, plan: theirPlan, passages: theirPassages } = effect.value!
  try {
    await importNotebook(read.value, choice.value, planChoice.value)
    read.value = null
    const parts = [
      count(bookmarks, 'bookmark'),
      count(notes, 'note'),
      ...(theirPlan ? ['a reading plan'] : []),
      ...(theirPassages > 0 ? [count(theirPassages, 'passage')] : []),
    ]
    emit('imported', `Imported a file with ${parts.join(', ')} and ${texts(written)}.`)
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
      <template v-if="effect.passages > 0">
        It has {{ count(effect.passages, 'passage') }} to memorize: {{ effect.newPassages }} new,
        {{ effect.revisedPassages }} revised later than here.
      </template>
      <template v-if="effect.plan">
        It has a reading plan with {{ effect.plan.days.length }} of {{ portionCount(effect.plan) }} portions read{{
          effect.isPlanDifferent ? '' : effect.isPlanNew ? ', which will be used here' : ', and nothing in it is new here'
        }}.
      </template>
    </p>
    <fieldset v-if="different">
      <legend>{{ different }}</legend>
      <label><input v-model="choice" type="radio" value="both" /> Keep both texts, one below the other</label>
      <label><input v-model="choice" type="radio" value="mine" /> Keep only the texts on this device</label>
      <label><input v-model="choice" type="radio" value="file" /> Replace them with the texts in the file</label>
    </fieldset>
    <fieldset v-if="effect.isPlanDifferent">
      <legend>You already have another reading plan. There is only one at a time.</legend>
      <label><input v-model="planChoice" type="radio" name="plan" value="mine" /> Keep the plan on this device</label>
      <label><input v-model="planChoice" type="radio" name="plan" value="file" /> Replace it with the plan in the file</label>
    </fieldset>
    <div class="choices">
      <button type="submit" :disabled="busy">Add to my notebook</button>
      <button type="button" :disabled="busy" @click="read = null">Cancel</button>
    </div>
  </form>
</template>
