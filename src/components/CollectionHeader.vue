<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import ShareCollection from './ShareCollection.vue'
import { cleanName, MAX_NAME_LENGTH, nameKey } from '../services/notebook.ts'
import { deleteCollection, findCollection, renameCollection } from '../stores/notebook.ts'

const props = defineProps<{
  name: string
  count: number
  /** Not an event: after a change, the old name is gone, and this component with it, before the address follows. */
  done: (message: string) => void
}>()

const router = useRouter()
const doing = ref<'rename' | 'delete' | 'share' | null>(null)
const newName = ref('')
const error = ref('')
const input = useTemplateRef('input')

const FAILED = 'The change could not be saved on this device. The storage may be full or blocked.'

watch(
  () => props.name,
  () => {
    doing.value = null
    error.value = ''
  },
)

async function startRename() {
  newName.value = props.name
  doing.value = 'rename'
  error.value = ''
  await nextTick()
  input.value?.select()
}

async function close() {
  doing.value = null
  error.value = ''
  await nextTick()
  document.getElementById('rename-collection')?.focus()
}

async function closeSharing() {
  doing.value = null
  await nextTick()
  document.getElementById('share-collection')?.focus()
}

async function rename() {
  const { name } = props
  const wanted = cleanName(newName.value)
  error.value = ''
  if (wanted === '') return
  const other = findCollection(wanted)
  if (other && nameKey(other.name) !== nameKey(name)) {
    error.value = `There is already a collection with the name “${other.name}”.`
    return
  }
  try {
    if (wanted !== name) await renameCollection(name, wanted)
    props.done(wanted === name ? '' : 'The collection has a new name.')
    await router.replace({ name: 'notebook', query: { in: wanted } })
    await close()
  } catch {
    error.value = FAILED
  }
}

async function remove() {
  error.value = ''
  try {
    await deleteCollection(props.name)
    props.done('The collection was deleted.')
    await router.replace({ name: 'notebook' })
    // This part of the page is gone, and the focus with it.
    document.querySelector('main')?.focus({ preventScroll: true })
  } catch {
    error.value = FAILED
  }
}
</script>

<template>
  <h2><bdi>{{ name }}</bdi></h2>
  <p>{{ count }} {{ count === 1 ? 'ayah' : 'ayahs' }}</p>
  <div v-if="doing === null" class="choices">
    <button id="share-collection" type="button" @click="doing = 'share'">Share</button>
    <button id="rename-collection" type="button" @click="startRename">Rename</button>
    <button type="button" @click="doing = 'delete'">Delete collection</button>
  </div>
  <ShareCollection v-else-if="doing === 'share'" :name="name" @close="closeSharing" />
  <form v-else-if="doing === 'rename'" @submit.prevent="rename">
    <label for="new-name">New name</label>
    <div class="choices">
      <input id="new-name" ref="input" v-model="newName" type="text" dir="auto" autocomplete="off" required :maxlength="MAX_NAME_LENGTH" />
      <button type="submit">Save</button>
      <button type="button" @click="close">Cancel</button>
    </div>
  </form>
  <div v-else class="message" role="alert">
    <p>Delete this collection? The bookmarks and notes of its ayahs stay.</p>
    <div class="choices">
      <button type="button" @click="close">Keep it</button>
      <button type="button" @click="remove">Delete collection</button>
    </div>
  </div>
  <p v-if="error" class="message" role="alert">{{ error }}</p>
</template>
