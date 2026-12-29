<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'
import { isWord, textParts } from '../services/surah-text.ts'
import type { Word } from '../services/words.ts'

/** The text of an ayah, unchanged. Its words are links, or some of them are marked. */
const props = defineProps<{
  text: string
  words: Word[]
  /** Numbers of words, from 0. */
  marked: ReadonlySet<number>
  linkTo?: (word: number) => RouteLocationRaw
}>()

const parts = computed(() => {
  let at = 0
  return textParts(props.text).map((part) => {
    const start = at
    at += part.text.length
    return { ...part, word: isWord(part) ? props.words.findIndex((word) => start < word.end) : null }
  })
})
</script>

<template>
  <template v-for="({ text: part, word, besideTail, together }, index) in parts" :key="index"
    ><RouterLink
      v-if="word !== null && linkTo"
      class="word-link"
      :class="{ 'beside-tail': besideTail, together }"
      :to="linkTo(word)"
      replace
      :aria-current="marked.has(word) || undefined"
      >{{ part }}</RouterLink
    ><mark v-else-if="word !== null && marked.has(word)" :class="{ 'beside-tail': besideTail, together }">{{ part }}</mark
    ><span v-else-if="besideTail || together" :class="{ 'beside-tail': besideTail, together }">{{ part }}</span
    ><template v-else>{{ part }}</template></template
  >
</template>
