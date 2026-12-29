<script setup lang="ts">
import { markMatches } from '../services/search.ts'
import { splitAtNotes, TRANSLATION_INFO, type ShownTranslation } from '../services/translations.ts'

/** The chosen translations of one ayah. With `terms`, which can be empty, these are marked, and the footnotes are left out. */
defineProps<{ items: ShownTranslation[]; terms?: string[] }>()
</script>

<template>
  <div class="translations" :class="{ compared: items.length > 1 }">
    <div v-for="{ id, text, notes } in items" :key="id">
      <p v-if="items.length > 1" class="translation-name">{{ TRANSLATION_INFO[id].language }}</p>
      <p v-if="terms" class="translation" :lang="TRANSLATION_INFO[id].lang" data-translation-text
        ><template v-for="(part, index) in markMatches(text, terms)" :key="index"
          ><mark v-if="part.match">{{ part.text }}</mark
          ><template v-else>{{ part.text }}</template></template
      ></p>
      <template v-else>
        <p class="translation" :lang="TRANSLATION_INFO[id].lang" data-translation-text
          ><template v-for="(part, index) in splitAtNotes(text, notes ?? [])" :key="index"
            >{{ part.text }}<sup v-if="part.note">[{{ part.note }}]</sup></template
        ></p>
        <ul v-if="notes" class="footnotes" :lang="TRANSLATION_INFO[id].lang" aria-label="Footnotes">
          <li v-for="note in notes" :key="note.number"><span>[{{ note.number }}]</span> {{ note.text }}</li>
        </ul>
      </template>
    </div>
  </div>
</template>
