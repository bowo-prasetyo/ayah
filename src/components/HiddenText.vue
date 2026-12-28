<script setup lang="ts">
import { computed } from 'vue'
import { isWord, textParts } from '../services/surah-text.ts'

/** The text of an ayah, unchanged, in which words can be hidden. They keep their place, so nothing moves. */
const props = defineProps<{
  text: string
  /** Numbers of words, from 0. */
  hidden: ReadonlySet<number>
}>()
defineEmits<{ toggle: [word: number] }>()

const parts = computed(() => {
  let word = 0
  return textParts(props.text).map((part) => ({ ...part, word: isWord(part) ? word++ : null }))
})
</script>

<template>
  <!-- Tapping is a shortcut. The buttons below the text show words too, also with a keyboard. -->
  <template v-for="({ text: part, word, besideTail, together }, index) in parts" :key="index"
    ><span
      v-if="word !== null"
      class="word"
      :class="{ 'beside-tail': besideTail, together, hidden: hidden.has(word) }"
      @click="$emit('toggle', word)"
      ><span>{{ part }}</span></span
    ><template v-else>{{ part }}</template></template
  >
</template>
