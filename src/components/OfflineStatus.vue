<script setup lang="ts">
import { computed } from 'vue'
import { offlineStatus, unsavedChoices } from '../services/offline.ts'
import { nameLanguages } from '../services/translations.ts'

const messages = {
  saving: 'Saving for offline reading…',
  ready: 'Ready to read offline.',
  failed: 'Not saved for offline reading yet. Ayah will try again later.',
  unsupported: 'This browser cannot save Ayah for offline reading.',
}
const message = computed(() => {
  const ids = unsavedChoices.value
  if (offlineStatus.value !== 'ready' || ids.length === 0) return messages[offlineStatus.value]
  return `Ready to read offline, but not the ${nameLanguages(ids)} ${ids.length > 1 ? 'translations' : 'translation'}. Ayah will try again later.`
})
</script>

<template>
  <p role="status" data-offline-status>{{ message }}</p>
</template>
