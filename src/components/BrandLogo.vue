<script setup lang="ts">
import { ALEF, MADDA, MEDALLION, WORD, WORD_END } from '../brand.ts'
</script>

<template>
  <svg class="logo" :viewBox="`0 0 ${WORD_END} 64`" preserveAspectRatio="xMinYMid slice" aria-hidden="true">
    <path class="logo-medallion" :d="MEDALLION" />
    <path class="logo-madda" :d="MADDA" />
    <path class="logo-alef" :d="ALEF" />
    <path :d="WORD" />
  </svg>
  <span class="visually-hidden">Ayah</span>
</template>
