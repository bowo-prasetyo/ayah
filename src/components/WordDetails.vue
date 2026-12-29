<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { describePart, lemmaName, spacedRoot, type Word } from '../services/words.ts'
import type { WordData } from '../types/words.ts'

const props = defineProps<{ word: Word; data: WordData }>()

const parts = computed(() =>
  props.word.parts.map((part) => ({
    ...describePart(part),
    text: part.text.trim(),
    form: part.lemma === undefined ? null : lemmaName(props.data.lemmas[part.lemma]!),
    root: part.root === undefined ? null : props.data.roots[part.root]!,
  })),
)
</script>

<template>
  <ul class="word-parts">
    <li v-for="(part, index) in parts" :key="index">
      <span v-if="part.text" class="word-form" lang="ar" dir="rtl">{{ part.text }}</span>
      <span v-else class="word-form">Not written</span>
      <span>
        {{ part.name }}<template v-if="part.details.length > 0">: {{ part.details.join(', ') }}</template>
        <span v-if="part.form || part.root" class="word-origin">
          <span v-if="part.form">Dictionary form: <bdi class="word-form" lang="ar" dir="rtl">{{ part.form }}</bdi></span>
          <span v-if="part.root"
            >Root:
            <RouterLink :to="{ name: 'root', params: { root: part.root } }"
              ><bdi class="word-form" lang="ar" dir="rtl">{{ spacedRoot(part.root) }}</bdi></RouterLink
            ></span
          >
        </span>
      </span>
    </li>
  </ul>
</template>
