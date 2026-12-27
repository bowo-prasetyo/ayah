<script setup lang="ts">
import { ref } from 'vue'
import { isNavigationFailure, NavigationFailureType, useRouter } from 'vue-router'
import type { AyahRef } from '../types/quran.ts'

const props = defineProps<{ starts: AyahRef[] }>()
/** The place is already the current address, so opening it does not scroll. */
const emit = defineEmits<{ again: [] }>()

const router = useRouter()
const page = ref<number | ''>('')

async function open() {
  const start = props.starts[Number(page.value) - 1]
  if (!start) return
  // A page that begins with a new surah opens at its title, not below it.
  const params = { surah: start.surah, ayah: start.ayah === 1 ? undefined : start.ayah }
  const failure = await router.push({ name: 'reader', params })
  if (isNavigationFailure(failure, NavigationFailureType.duplicated)) emit('again')
}
</script>

<template>
  <form class="go-to" @submit.prevent="open">
    <div>
      <label for="page-input">Page</label>
      <input
        id="page-input"
        v-model.number="page"
        type="number"
        inputmode="numeric"
        min="1"
        :max="starts.length"
        :placeholder="`1–${starts.length}`"
        required
      />
    </div>
    <button type="submit">Go<span class="visually-hidden"> to page</span></button>
  </form>
</template>
