<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import SurahNavigation from '../components/SurahNavigation.vue'
import { loadMetadata, loadSurah } from '../services/quran-data.ts'
import { useReadingPlace } from '../composables/useReadingPlace.ts'
import { arabicNumber, splitBasmalah } from '../services/surah-text.ts'
import type { SurahInfo } from '../types/quran.ts'

const props = defineProps<{ surah: number; ayah: number | null }>()

interface Loaded {
  surahs: SurahInfo[]
  info: SurahInfo
  basmalah: string | null
  ayahs: string[]
}

const loaded = shallowRef<Loaded | null>(null)
const status = ref<'loading' | 'ready' | 'failed' | 'unknown'>('loading')

const ayahExists = computed(() => props.ayah === null || (props.ayah >= 1 && props.ayah <= (loaded.value?.ayahs.length ?? 0)))
const neighbour = (offset: number) => loaded.value?.surahs[props.surah - 1 + offset]
const previous = computed(() => neighbour(-1))
const next = computed(() => neighbour(1))

const { settle } = useReadingPlace(() => props.surah)

async function load() {
  const { surah } = props
  status.value = 'loading'
  loaded.value = null
  try {
    const { surahs } = await loadMetadata()
    const info = surahs[surah - 1]
    const file = info && (await loadSurah(surah))
    if (surah !== props.surah) return // another surah was opened in the meantime
    if (!info || !file) {
      status.value = 'unknown'
      document.title = 'Surah not found · Ayah'
      return
    }
    loaded.value = { surahs, info, ...splitBasmalah(file) }
    status.value = 'ready'
    document.title = `${info.number}. ${info.transliteration} · Ayah`
  } catch {
    if (surah === props.surah) status.value = 'failed'
  }
}

async function showAyah() {
  if (status.value !== 'ready') return
  await nextTick()
  if (props.ayah === null || !ayahExists.value) {
    settle(1)
    return
  }
  await document.fonts.ready // the position changes when the font arrives
  const target = document.getElementById(`ayah-${props.ayah}`)
  if (!target) return
  target.scrollIntoView()
  target.focus({ preventScroll: true })
  settle(props.ayah)
}

watch(() => props.surah, load, { immediate: true })
watch([() => props.ayah, status], showAyah)
</script>

<template>
  <LoadError v-if="status === 'failed'" @retry="load" />
  <div v-else-if="status === 'unknown'" class="message">
    <h1>Surah {{ surah }} does not exist</h1>
    <p>The Qur'an has 114 surahs. <RouterLink to="/">See all surahs</RouterLink></p>
  </div>
  <article v-else-if="loaded">
    <SurahNavigation :surahs="loaded.surahs" :current="loaded.info" :ayah="ayah" />
    <header class="surah-header">
      <h1>
        <span class="surah-name" lang="ar" dir="rtl">{{ loaded.info.name }}</span>
        <span>{{ loaded.info.transliteration }}</span>
      </h1>
      <p>{{ loaded.info.englishName }} · {{ loaded.info.ayahCount }} ayahs</p>
    </header>
    <p v-if="!ayahExists" class="message" role="alert">
      {{ loaded.info.transliteration }} has {{ loaded.info.ayahCount }} ayahs, so there is no ayah {{ ayah }}. The surah is
      shown from the beginning.
    </p>
    <p v-if="loaded.basmalah" class="quran basmalah" lang="ar" dir="rtl" data-basmalah>{{ loaded.basmalah }}</p>
    <ol class="ayahs">
      <li
        v-for="(text, index) in loaded.ayahs"
        :id="`ayah-${index + 1}`"
        :key="index"
        :class="{ selected: ayah === index + 1 }"
        :aria-current="ayah === index + 1 || undefined"
        tabindex="-1"
      >
        <p class="quran" lang="ar" dir="rtl">
          <span data-ayah-text>{{ text }}</span>
          <span class="ayah-end" aria-hidden="true">&nbsp;{{ `\u06DD${arabicNumber(index + 1)}` }}</span>
        </p>
        <RouterLink
          class="ayah-link"
          :to="{ name: 'reader', params: { surah, ayah: index + 1 } }"
          :aria-label="`Ayah ${surah}:${index + 1}`"
        >
          {{ surah }}:{{ index + 1 }}
        </RouterLink>
      </li>
    </ol>
    <nav class="neighbours" aria-label="Previous and next surah">
      <RouterLink v-if="previous" rel="prev" :to="{ name: 'reader', params: { surah: previous.number } }">
        <span>Previous</span>{{ previous.number }}. {{ previous.transliteration }}
      </RouterLink>
      <RouterLink v-if="next" rel="next" class="next" :to="{ name: 'reader', params: { surah: next.number } }">
        <span>Next</span>{{ next.number }}. {{ next.transliteration }}
      </RouterLink>
    </nav>
  </article>
  <p v-else class="message">Loading…</p>
</template>
