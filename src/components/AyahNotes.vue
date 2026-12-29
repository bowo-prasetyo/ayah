<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import CollectionForm from './CollectionForm.vue'
import CollectionLink from './CollectionLink.vue'
import { keyOf } from '../services/notebook.ts'
import { drafts, entries, NoteChangedError, setBookmark, setNote } from '../stores/notebook.ts'

/** The link of the ayah goes into the slot, in front of the buttons. */
const props = defineProps<{ surah: number; ayah: number }>()

const key = computed(() => keyOf(props))
const entry = computed(() => entries.get(key.value))
const draft = computed(() => drafts.get(key.value))
const error = ref('')
/** The text that another tab saved while this one was being written. */
const otherText = ref<string | null>(null)
const input = useTemplateRef('input')
const noteButton = useTemplateRef('noteButton')
const collecting = ref(false)
const collectButton = useTemplateRef('collectButton')

const FAILED = 'could not be saved on this device. The storage may be full or blocked.'

async function toggleBookmark() {
  error.value = ''
  try {
    await setBookmark(props, !entry.value?.bookmarkedAt)
  } catch {
    error.value = `The bookmark ${FAILED}`
  }
}

async function write() {
  const note = entry.value?.note ?? ''
  if (!draft.value) drafts.set(key.value, { text: note, base: note })
  await nextTick()
  input.value?.focus()
}

async function close() {
  drafts.delete(key.value)
  error.value = ''
  otherText.value = null
  await nextTick()
  noteButton.value?.focus()
}

function closeCollections() {
  collecting.value = false
  collectButton.value?.focus()
}

async function save(text = draft.value!.text) {
  error.value = ''
  try {
    await setNote(props, text, draft.value!.base)
    await close()
  } catch (reason) {
    if (reason instanceof NoteChangedError) {
      otherText.value = reason.current
      // Saving again is now a decision, because the reader has seen the other text.
      draft.value!.base = reason.current
    } else error.value = `The note ${FAILED}`
  }
}
</script>

<template>
  <div class="ayah-tools">
    <slot />
    <button
      type="button"
      :class="{ bookmarked: entry?.bookmarkedAt }"
      :aria-pressed="!!entry?.bookmarkedAt"
      :aria-label="`Bookmark ayah ${key}`"
      @click="toggleBookmark"
    >
      <span aria-hidden="true">{{ entry?.bookmarkedAt ? '★' : '☆' }}</span> Bookmark
    </button>
    <button
      v-if="!draft"
      ref="noteButton"
      type="button"
      :aria-label="`${entry?.note ? 'Edit note' : 'Note'} on ayah ${key}`"
      @click="write"
    >
      {{ entry?.note ? 'Edit note' : 'Note' }}
    </button>
    <button
      ref="collectButton"
      type="button"
      :aria-expanded="collecting"
      :aria-label="`Collections of ayah ${key}`"
      @click="collecting = !collecting"
    >
      Collections
    </button>
    <RouterLink :to="{ name: 'words', params: { surah, ayah } }" :aria-label="`Words of ayah ${key}`">Words</RouterLink>
  </div>
  <CollectionForm v-if="collecting" :surah="surah" :ayah="ayah" @close="closeCollections" />
  <p v-else-if="entry && entry.collections.length > 0" class="in-collections" data-collections>
    In: <CollectionLink v-for="name in entry.collections" :key="name" :name="name" />
  </p>
  <form v-if="draft" class="note" @submit.prevent="save()">
    <label :for="`note-${key}`">My note on {{ key }}</label>
    <!-- Not v-model, which waits until a phone's keyboard has finished a word. -->
    <textarea :id="`note-${key}`" ref="input" :value="draft.text" dir="auto" rows="4" @input="draft.text = ($event.target as HTMLTextAreaElement).value"></textarea>
    <div v-if="otherText !== null" role="alert">
      <p>
        This note was {{ otherText ? 'changed' : 'deleted' }} in another tab in the meantime. If you save, your text replaces
        it{{ otherText ? '. The other text is:' : '.' }}
      </p>
      <p v-if="otherText" class="note-text" dir="auto">{{ otherText }}</p>
    </div>
    <div class="choices">
      <button type="submit">Save</button>
      <button type="button" @click="close">Cancel</button>
      <button v-if="entry?.note" type="button" @click="save('')">Delete note</button>
    </div>
  </form>
  <div v-else-if="entry?.note" class="note" data-note>
    <p class="note-label">My note</p>
    <p class="note-text" dir="auto">{{ entry.note }}</p>
  </div>
  <p v-if="error" class="message" role="alert">{{ error }}</p>
</template>
