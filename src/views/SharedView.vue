<script setup lang="ts">
import { computed, nextTick, onActivated, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AyahList from '../components/AyahList.vue'
import CollectionLink from '../components/CollectionLink.vue'
import LoadError from '../components/LoadError.vue'
import { cleanName, MAX_NAME_LENGTH } from '../services/notebook.ts'
import { loadMetadata } from '../services/quran-data.ts'
import { readLink, type SharedCollection } from '../services/sharing.ts'
import { addToCollection, findCollection, notebookStatus } from '../stores/notebook.ts'
import { opened } from '../stores/sharing.ts'

/** From a link. Without them, the collection comes from a file. Nothing is saved before the reader agrees. */
const props = defineProps<{ name: string; ayahs: string }>()

const status = ref<'loading' | 'ready' | 'failed' | 'damaged' | 'no-file'>('loading')
const shared = shallowRef<SharedCollection | null>(null)
const name = ref('')
const error = ref('')
/** The collection that has the ayahs now. */
const added = ref('')
const saving = ref(false)
const result = useTemplateRef('result')
const existing = computed(() => findCollection(cleanName(name.value)))
const count = computed(() => {
  const { length } = shared.value?.ayahs ?? []
  return `${length} ${length === 1 ? 'ayah' : 'ayahs'}`
})

function show(collection: SharedCollection | null, otherwise: 'damaged' | 'no-file') {
  shared.value = collection
  name.value = collection?.name ?? ''
  added.value = error.value = ''
  status.value = collection ? 'ready' : otherwise
}

async function load() {
  const { name, ayahs } = props
  if (name === '' && ayahs === '') return show(opened.value, 'no-file')
  status.value = 'loading'
  try {
    const { surahs } = await loadMetadata()
    if (name === props.name && ayahs === props.ayahs) show(readLink(name, ayahs, surahs), 'damaged')
  } catch {
    status.value = 'failed'
  }
}

async function add() {
  const wanted = cleanName(name.value)
  if (wanted === '' || saving.value) return
  saving.value = true
  error.value = ''
  try {
    added.value = await addToCollection(shared.value!.ayahs, wanted)
    // The form is gone, and the focus with it.
    await nextTick()
    result.value?.focus()
  } catch {
    error.value = 'The collection could not be saved on this device. The storage may be full or blocked.'
  } finally {
    saving.value = false
  }
}

const setTitle = () => (document.title = 'Shared collection · Ayah')
// This page stays in memory while the reader opens an ayah, so that "Back" returns to the same place.
onActivated(setTitle)
watch([() => props.name, () => props.ayahs, opened], load, { immediate: true })
</script>

<template>
  <h1>Shared collection</h1>
  <LoadError v-if="status === 'failed'" @retry="load" />
  <p v-else-if="status === 'loading'" class="message">Loading…</p>
  <div v-else-if="status === 'damaged'" class="message" role="alert">
    <p>This link is damaged or not complete. Ask for it again, or for a file. Nothing was added to your notebook.</p>
  </div>
  <p v-else-if="status === 'no-file'" class="message">
    No shared collection is open. If you have a file, choose “Import a file” under <RouterLink to="/notebook">Notes</RouterLink>.
  </p>
  <template v-else-if="shared">
    <h2 class="shared-name"><bdi>{{ shared.name }}</bdi></h2>
    <p>
      Someone shared this selection of {{ count }} with you. <strong>Ayah has not checked it</strong>, and does not know who made it or
      chose its name.
    </p>
    <p v-if="added" ref="result" class="message" tabindex="-1">
      {{ count }} added to <CollectionLink :name="added" />. The collection is now yours, and you can change it.
    </p>
    <p v-else-if="notebookStatus === 'unavailable'" class="message">
      This browser does not let Ayah save anything, for example in a private window. You can read the ayahs here.
    </p>
    <form v-else class="note collection-form" aria-label="Add to my collections" @submit.prevent="add">
      <label for="shared-name">Name in my collections</label>
      <div class="choices">
        <input id="shared-name" v-model="name" type="text" dir="auto" autocomplete="off" aria-describedby="shared-help" :maxlength="MAX_NAME_LENGTH" />
        <button type="submit" :disabled="saving || notebookStatus !== 'ready'">Add to my collections</button>
      </div>
      <p id="shared-help">
        <template v-if="existing">You already have a collection with this name. The ayahs are added to it.</template>
        <template v-else>Nothing is saved until you add it. The collection stays private on this device.</template>
      </p>
      <p v-if="error" class="message" role="alert">{{ error }}</p>
    </form>
    <AyahList :ayahs="shared.ayahs" />
  </template>
</template>
