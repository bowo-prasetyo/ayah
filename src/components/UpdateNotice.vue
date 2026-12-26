<script setup lang="ts">
import { loadUpdate, updateReady } from '../services/offline.ts'
</script>

<template>
  <div role="status">
    <div v-if="updateReady" class="update">
      <p>A new version of Ayah is ready.</p>
      <div class="choices">
        <button type="button" @click="loadUpdate">Load it now</button>
        <button type="button" @click="updateReady = false">Later</button>
      </div>
    </div>
  </div>
</template>
