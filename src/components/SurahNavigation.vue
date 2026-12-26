<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { SurahInfo } from '../types/quran.ts'

const props = defineProps<{ surahs: SurahInfo[]; current: SurahInfo; ayah: number | null }>()

const router = useRouter()
const ayahInput = ref<number | ''>('')

watch(
  () => [props.current.number, props.ayah],
  () => (ayahInput.value = props.ayah ?? ''),
  { immediate: true },
)

const openSurah = (event: Event) =>
  router.push({ name: 'reader', params: { surah: (event.target as HTMLSelectElement).value } })

const openAyah = () => {
  if (ayahInput.value !== '') {
    router.push({ name: 'reader', params: { surah: props.current.number, ayah: ayahInput.value } })
  }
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
    <form @submit.prevent="openAyah">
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
      <button type="submit">Go</button>
    </form>
  </div>
</template>
