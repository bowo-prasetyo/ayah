<script setup lang="ts">
import { RouterLink } from 'vue-router'
</script>

<template>
  <nav class="browse-by" aria-label="Browse by">
    <RouterLink :to="{ name: 'surahs' }">Surah</RouterLink>
    <RouterLink :to="{ name: 'juz' }">Juz</RouterLink>
  </nav>
</template>
