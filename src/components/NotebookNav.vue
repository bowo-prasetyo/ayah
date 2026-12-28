<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <nav class="browse-by" aria-label="Notebook">
    <RouterLink :to="{ name: 'notebook' }">Bookmarks and notes</RouterLink>
    <RouterLink :to="{ name: 'journal' }">Journal</RouterLink>
  </nav>
</template>
