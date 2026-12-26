<script setup lang="ts">
import { offlineStatus } from '../services/offline.ts'

const messages = {
  saving: 'Saving for offline reading…',
  ready: 'Ready to read offline.',
  failed: 'Not saved for offline reading yet. Ayah will try again later.',
  unsupported: 'This browser cannot save Ayah for offline reading.',
}
</script>

<template>
  <p role="status" data-offline-status>{{ messages[offlineStatus] }}</p>
</template>
