<script setup lang="ts">
defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="message" role="alert">
    <p><slot>The text</slot> could not be loaded. Check your connection, then try again.</p>
    <button type="button" @click="$emit('retry')">Try again</button>
  </div>
</template>
