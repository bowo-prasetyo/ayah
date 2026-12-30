<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import CollectionLink from './CollectionLink.vue'
import { cleanName, MAX_NAME_LENGTH } from '../services/notebook.ts'
import { addToCollection, findCollection } from '../stores/notebook.ts'
import type { AyahRef } from '../types/quran.ts'

/** Copies the ayahs of a theme into a collection of the reader. `open` says that some passages have no end. */
const props = defineProps<{ heading: string; ayahs: AyahRef[]; open: boolean }>()

const editing = ref(false)
const name = ref('')
const error = ref('')
/** The collection that has the ayahs now. */
const copied = ref('')
const input = useTemplateRef('input')
const button = useTemplateRef('button')
const count = computed(() => `${props.ayahs.length} ${props.ayahs.length === 1 ? 'ayah' : 'ayahs'}`)
const existing = computed(() => findCollection(cleanName(name.value)))

async function start() {
  name.value = cleanName(props.heading).slice(0, MAX_NAME_LENGTH).trim()
  copied.value = ''
  error.value = ''
  editing.value = true
  await nextTick()
  input.value?.focus()
}

async function close() {
  editing.value = false
  await nextTick()
  button.value?.focus()
}

let saving = false
async function save() {
  const wanted = cleanName(name.value)
  if (wanted === '' || saving) return
  saving = true
  error.value = ''
  try {
    copied.value = await addToCollection(props.ayahs, wanted)
    await close()
  } catch {
    error.value = 'The collection could not be saved on this device. The storage may be full or blocked.'
  } finally {
    saving = false
  }
}
</script>

<template>
  <form v-if="editing" class="note collection-form" aria-label="Copy to a collection" @submit.prevent="save">
    <label for="theme-collection">Name of the collection</label>
    <div class="choices">
      <input id="theme-collection" ref="input" v-model="name" type="text" dir="auto" autocomplete="off" aria-describedby="theme-copy-help" :maxlength="MAX_NAME_LENGTH" />
      <button type="submit">Copy</button>
      <button type="button" @click="close">Cancel</button>
    </div>
    <p id="theme-copy-help">
      Copies {{ count }} to a private collection on this device, which you can change.
      <template v-if="open">Where the book says “and following”, only the first ayah is copied. </template>
      <template v-if="existing">You already have a collection with this name. The ayahs are added to it.</template>
    </p>
    <p v-if="error" class="message" role="alert">{{ error }}</p>
  </form>
  <button v-else ref="button" type="button" @click="start">Copy to a collection</button>
  <p v-show="copied" role="status"><template v-if="copied">{{ count }} copied to <CollectionLink :name="copied" /></template></p>
</template>
