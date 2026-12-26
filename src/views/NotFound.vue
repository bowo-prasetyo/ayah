<script setup lang="ts">
import { RouterLink } from 'vue-router'

document.title = 'Page not found · Ayah'
</script>

<template>
  <div class="message">
    <h1>Page not found</h1>
    <p>This address does not lead to a surah or an ayah. <RouterLink to="/">See all surahs</RouterLink></p>
  </div>
</template>
