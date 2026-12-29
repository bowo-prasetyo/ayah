<script setup lang="ts">
import { nameLanguages, type TranslationId } from '../services/translations.ts'
import LoadError from './LoadError.vue'

/** Says which of the chosen translations could not be loaded. Everything else on the page is still shown. */
defineProps<{ ids: readonly TranslationId[] }>()
defineEmits<{ retry: [] }>()
</script>

<template>
  <LoadError v-if="ids.length > 0" @retry="$emit('retry')">The {{ nameLanguages(ids) }} {{ ids.length > 1 ? 'translations' : 'translation' }}</LoadError>
</template>
