<script setup lang="ts">
defineEmits<{ retry: []; useDeviceFont: [] }>()
</script>

<template>
  <div class="message" role="alert">
    <p>
      The Qur'an font could not be loaded, so the text is not shown. Other fonts can draw some of its marks incorrectly.
      Check your connection, then try again.
    </p>
    <div class="choices">
      <button type="button" @click="$emit('retry')">Try again</button>
      <button type="button" @click="$emit('useDeviceFont')">Show with this device's font</button>
    </div>
  </div>
</template>
