<script setup lang="ts">
import { RouterLink } from 'vue-router'

/** Without a name, the link leads to the whole notebook. */
defineProps<{ name?: string; count?: number; current?: boolean }>()
</script>

<template>
  <!-- RouterLink ignores the part after "?" when it marks the current page. -->
  <RouterLink v-slot="{ href, navigate }" custom :to="{ name: 'notebook', query: name ? { in: name } : {} }">
    <a :href="href" class="collection" :aria-current="current ? 'page' : undefined" @click="navigate"
      ><bdi>{{ name ?? 'All' }}</bdi
      ><template v-if="count !== undefined"> ({{ count }})</template></a
    >
  </RouterLink>
</template>
