<script setup lang="ts">
import { ref, watch } from 'vue'
import { isNavigationFailure, NavigationFailureType, useRouter } from 'vue-router'
import PageForm from './PageForm.vue'
import type { AyahRef, SurahInfo } from '../types/quran.ts'

const props = defineProps<{
  surahs: SurahInfo[]
  current: SurahInfo
  ayah: number | null
  /** The first ayah of every page, or null if they could not be loaded. */
  pageStarts: AyahRef[] | null
}>()
/** The place is already the current address, so opening it does not scroll. */
const emit = defineEmits<{ again: [] }>()

const router = useRouter()
const ayahInput = ref<number | ''>('')

watch(
  () => [props.current.number, props.ayah],
  () => (ayahInput.value = props.ayah ?? ''),
  { immediate: true },
)

const openSurah = (event: Event) =>
  router.push({ name: 'reader', params: { surah: (event.target as HTMLSelectElement).value } })

async function openAyah() {
  if (ayahInput.value === '') return
  const failure = await router.push({ name: 'reader', params: { surah: props.current.number, ayah: ayahInput.value } })
  if (isNavigationFailure(failure, NavigationFailureType.duplicated)) emit('again')
}
</script>

<template>
  <div class="toolbar">
    <div>
      <label for="surah-select">Surah</label>
      <select id="surah-select" :value="current.number" @change="openSurah">
        <option v-for="surah in surahs" :key="surah.number" :value="surah.number">
          {{ surah.number }}. {{ surah.transliteration }}
        </option>
      </select>
    </div>
    <form class="go-to" @submit.prevent="openAyah">
      <div>
        <label for="ayah-input">Ayah</label>
        <input
          id="ayah-input"
          v-model.number="ayahInput"
          type="number"
          inputmode="numeric"
          min="1"
          :max="current.ayahCount"
          :placeholder="`1–${current.ayahCount}`"
          required
        />
      </div>
      <button type="submit">Go<span class="visually-hidden"> to ayah</span></button>
    </form>
    <PageForm v-if="pageStarts" :starts="pageStarts" @again="emit('again')" />
  </div>
</template>
