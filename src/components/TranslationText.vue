<script setup lang="ts">
import { splitAtNotes, TRANSLATION_INFO, type TranslationId } from '../services/translations.ts'
import type { TranslationNote } from '../types/translation.ts'

/** The translation of one ayah, with its footnotes below it. */
defineProps<{ id: TranslationId; text: string; notes: TranslationNote[] | undefined }>()
</script>

<template>
  <p class="translation" :lang="TRANSLATION_INFO[id].lang" data-translation-text
    ><template v-for="(part, index) in splitAtNotes(text, notes ?? [])" :key="index"
      >{{ part.text }}<sup v-if="part.note">[{{ part.note }}]</sup></template
  ></p>
  <ul v-if="notes" class="footnotes" :lang="TRANSLATION_INFO[id].lang" aria-label="Footnotes">
    <li v-for="note in notes" :key="note.number"><span>[{{ note.number }}]</span> {{ note.text }}</li>
  </ul>
</template>
