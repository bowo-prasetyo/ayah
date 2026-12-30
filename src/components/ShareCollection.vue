<script setup lang="ts">
import { computed, onMounted, ref, useTemplateRef } from 'vue'
import { offerFile } from '../services/download.ts'
import { fileName, MAX_LINK_LENGTH, writeFile, writeLink } from '../services/sharing.ts'
import { ayahsIn } from '../stores/notebook.ts'

const props = defineProps<{ name: string }>()
const emit = defineEmits<{ close: [] }>()

const shared = computed(() => ({ name: props.name, ayahs: ayahsIn(props.name) }))
const link = computed(() => writeLink(location.origin + location.pathname, shared.value))
const isTooLong = computed(() => link.value.length > MAX_LINK_LENGTH)
const count = computed(() => `${shared.value.ayahs.length} ${shared.value.ayahs.length === 1 ? 'ayah' : 'ayahs'}`)
const message = ref('')
const input = useTemplateRef('input')
const fileButton = useTemplateRef('fileButton')

async function copy() {
  try {
    await navigator.clipboard.writeText(link.value)
    message.value = 'The link was copied.'
  } catch {
    // Some browsers do not allow it. Then the reader copies the marked text.
    input.value?.select()
    message.value = 'The browser did not allow copying. The link is selected, so that you can copy it yourself.'
  }
}

function save() {
  offerFile(fileName(props.name), writeFile(shared.value), 'application/json')
  message.value = 'The file was offered as a download. To open it, others choose “Import a file” under “Notes”.'
}

onMounted(() => (input.value ?? fileButton.value)?.focus())
</script>

<template>
  <section class="note collection-form" aria-label="Share this collection">
    <p>
      Others get the name “<bdi>{{ name }}</bdi>” and {{ count }}. Your notes, bookmarks and everything else stay private. Later
      changes are not shared.
    </p>
    <p v-if="isTooLong">This collection is too large for a link that works in all apps. You can share it as a file.</p>
    <template v-else>
      <label for="share-link">Link</label>
      <input id="share-link" ref="input" type="text" readonly :value="link" @focus="($event.target as HTMLInputElement).select()" />
      <p class="passage-note">Everyone who sees the link can read the name and the ayahs in it.</p>
    </template>
    <div class="choices">
      <button v-if="!isTooLong" type="button" @click="copy">Copy link</button>
      <button ref="fileButton" type="button" @click="save">Save as a file</button>
      <button type="button" @click="emit('close')">Close</button>
    </div>
    <p role="status">{{ message }}</p>
  </section>
</template>
