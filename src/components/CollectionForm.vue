<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { cleanName, keyOf, MAX_NAME_LENGTH, nameKey } from '../services/notebook.ts'
import { collections, entries, setCollection } from '../stores/notebook.ts'

const props = defineProps<{ surah: number; ayah: number }>()
const emit = defineEmits<{ close: [] }>()

const key = computed(() => keyOf(props))
const input = useTemplateRef('input')
const first = useTemplateRef('first')
const name = ref('')
const error = ref('')
/** Also those that lost their last ayah while this form is open, so that a mistake can be undone. */
const seen = new Map<string, string>()
const names = computed(() => {
  for (const collection of collections.value) seen.set(nameKey(collection.name), collection.name)
  return [...seen.values()].sort((a, b) => a.localeCompare(b))
})
const isIn = (collection: string) =>
  entries.get(key.value)?.collections.some((own) => nameKey(own) === nameKey(collection)) ?? false

async function set(collection: string, included: boolean) {
  error.value = ''
  try {
    await setCollection(props, collection, included)
    return true
  } catch {
    error.value = 'The collection could not be saved on this device. The storage may be full or blocked.'
    return false
  }
}

async function toggle(collection: string, event: Event) {
  const box = event.target as HTMLInputElement
  await set(collection, box.checked)
  // If it could not be saved, nothing has changed that would correct the box.
  box.checked = isIn(collection)
}

async function add() {
  const wanted = cleanName(name.value)
  // Not what was typed while the first name was being saved.
  if (wanted !== '' && (await set(wanted, true)) && cleanName(name.value) === wanted) name.value = ''
  input.value?.focus()
}

onMounted(() => (first.value?.[0] ?? input.value)?.focus())
</script>

<template>
  <form class="note collection-form" :aria-label="`Collections of ${key}`" @submit.prevent="add">
    <fieldset v-if="names.length > 0">
      <legend class="note-label">Collections of {{ key }}</legend>
      <label v-for="collection in names" :key="collection">
        <input ref="first" type="checkbox" :checked="isIn(collection)" @change="toggle(collection, $event)" />
        <bdi>{{ collection }}</bdi>
      </label>
    </fieldset>
    <label :for="`collection-${key}`">New collection</label>
    <div class="choices">
      <input
        :id="`collection-${key}`"
        ref="input"
        v-model="name"
        type="text"
        dir="auto"
        autocomplete="off"
        :maxlength="MAX_NAME_LENGTH"
      />
      <button type="submit">Add</button>
      <button type="button" @click="emit('close')">Done</button>
    </div>
    <p v-if="error" class="message" role="alert">{{ error }}</p>
  </form>
</template>
