<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { journal, JournalChangedError, journalConflicts, journalDrafts, setJournalEntry } from '../stores/notebook.ts'

const props = defineProps<{
  id: string
  /** Not an event: a new entry moves into the list once it is saved, and this form is gone by then. */
  close: (message: string) => void
}>()

const draft = computed(() => journalDrafts.get(props.id)!)
const isSaved = computed(() => journal.has(props.id))
const input = useTemplateRef('input')
const error = ref('')
const confirming = ref(false)
/** What another tab saved while this one was writing. Null if nothing. */
const other = computed(() => journalConflicts.get(props.id) ?? null)

async function save(text: string, message: string) {
  error.value = ''
  try {
    // Saving after the warning is a decision, because the reader has seen the other text.
    const base = other.value ? (other.value.entry?.updatedAt ?? '') : draft.value.base
    await setJournalEntry(props.id, { ...draft.value, text, base })
    props.close(message)
  } catch (reason) {
    if (reason instanceof JournalChangedError) {
      journalConflicts.set(props.id, { entry: reason.current })
      confirming.value = false
    } else error.value = 'The entry could not be saved on this device. The storage may be full or blocked.'
  }
}

function submit() {
  if (draft.value.text.trim() !== '') return save(draft.value.text, 'The entry was saved.')
  error.value = 'Write something first.'
  input.value?.focus()
}

onMounted(() => input.value?.focus())
</script>

<template>
  <form class="note" aria-label="Journal entry" @submit.prevent="submit">
    <label :for="`day-${id}`">Day</label>
    <input :id="`day-${id}`" v-model="draft.day" type="date" required max="9999-12-31" />
    <label :for="`text-${id}`">My entry</label>
    <!-- Not v-model, which waits until a phone's keyboard has finished a word. -->
    <textarea :id="`text-${id}`" ref="input" :value="draft.text" dir="auto" rows="8" @input="draft.text = ($event.target as HTMLTextAreaElement).value"></textarea>
    <div v-if="other" role="alert">
      <p>
        This entry was {{ other.entry ? 'changed' : 'deleted' }} in another tab in the meantime. If you save, your text
        replaces it{{ other.entry ? '. The other text is:' : '.' }}
      </p>
      <p v-if="other.entry" class="note-text" dir="auto">{{ other.entry.text }}</p>
    </div>
    <p v-if="error" class="message" role="alert">{{ error }}</p>
    <div v-if="confirming" class="message" role="alert">
      <p>Delete this entry? This cannot be undone.</p>
      <div class="choices">
        <button type="button" @click="confirming = false">Keep it</button>
        <button type="button" @click="save('', 'The entry was deleted.')">Delete it</button>
      </div>
    </div>
    <div v-else class="choices">
      <button type="submit">Save</button>
      <button type="button" @click="close('')">Cancel</button>
      <button v-if="isSaved" type="button" @click="confirming = true">Delete entry</button>
    </div>
  </form>
</template>
