<script setup lang="ts">
import { computed, nextTick, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import AyahNotes from '../components/AyahNotes.vue'
import FontError from '../components/FontError.vue'
import LoadError from '../components/LoadError.vue'
import PlanStep from '../components/PlanStep.vue'
import QuranText from '../components/QuranText.ts'
import SurahNavigation from '../components/SurahNavigation.vue'
import TranslationTexts from '../components/TranslationTexts.vue'
import { dayOf } from '../services/history.ts'
import { loadDivisions, loadMetadata, loadPages, loadSurah, loadTranslation } from '../services/quran-data.ts'
import { useReadingPlace } from '../composables/useReadingPlace.ts'
import { divisionsFrom, partOf, partsIn, type Divisions } from '../services/parts.ts'
import { portionCount, portionName, portionRange, startsOf } from '../services/plan.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { arabicNumber, splitBasmalah } from '../services/surah-text.ts'
import { describeTranslations, notesByAyah, remarksOn, TRANSLATION_INFO, type TranslationId } from '../services/translations.ts'
import { plan } from '../stores/plan.ts'
import { preferences } from '../stores/preferences.ts'
import type { AyahRef, SurahInfo } from '../types/quran.ts'
import type { TranslationNote } from '../types/translation.ts'

const props = defineProps<{ surah: number; ayah: number | null }>()

interface Loaded {
  surahs: SurahInfo[]
  info: SurahInfo
  basmalah: string | null
  ayahs: string[]
  /** Null if they could not be loaded. The text is shown without them. */
  pageStarts: AyahRef[] | null
  divisions: Divisions | null
}

const loaded = shallowRef<Loaded | null>(null)
const status = ref<'loading' | 'ready' | 'failed' | 'no-font' | 'unknown'>('loading')
/** The chosen translations. They never belong to another surah than the one on screen. */
const translations = shallowRef<{
  id: TranslationId
  ayahs: string[]
  numberingNote: string | undefined
  notes: Map<number, TranslationNote[]>
}[]>([])
const failedTranslations = ref<TranslationId[]>([])
const shownIds = computed(() => translations.value.map(({ id }) => id))
const translationsOf = (ayah: number) =>
  translations.value.map(({ id, ayahs, notes }) => ({ id, text: ayahs[ayah - 1]!, notes: notes.get(ayah) }))

const ayahExists = computed(() => props.ayah === null || (props.ayah >= 1 && props.ayah <= (loaded.value?.ayahs.length ?? 0)))
const neighbour = (offset: number) => loaded.value?.surahs[props.surah - 1 + offset]
const previous = computed(() => neighbour(-1))
const next = computed(() => neighbour(1))

const { current, settle, previousPlace, changeText } = useReadingPlace(
  () => props.surah,
  () => props.ayah,
)

/** The names of the page, the juz and the hizb, in this order. Those that could not be loaded are left out. */
const named = computed(() => {
  const { pageStarts, divisions } = loaded.value ?? {}
  const all: [string, AyahRef[] | undefined | null][] = [
    ['Page', pageStarts],
    ['Juz', divisions?.juzs],
    ['Hizb', divisions?.hizbs],
  ]
  return all.flatMap(([name, starts]) => (starts ? [{ name, starts }] : []))
})
const separator = ' · '
/** What begins inside this surah, by ayah. What begins with ayah 1 is in the header of the surah. */
const marks = computed(() => {
  const found = new Map<number, string>()
  for (const { name, starts } of named.value) {
    for (const [ayah, number] of partsIn(starts, props.surah)) {
      if (ayah > 1) found.set(ayah, [found.get(ayah), `${name} ${number}`].filter(Boolean).join(separator))
    }
  }
  return found
})
const placeAt = (ayah: number) =>
  named.value.map(({ name, starts }) => `${name} ${partOf(starts, { surah: props.surah, ayah })}`).join(separator)

/** Where the next portion of the reading plan ends, and the one that was read today, by ayah. */
const planSteps = computed(() => {
  const found = new Map<number, { name: string; isRead: boolean }>()
  if (!plan.value || !loaded.value) return found
  const { surahs, pageStarts, divisions } = loaded.value
  const starts = startsOf(plan.value.unit, surahs, pageStarts, divisions)
  if (!starts) return found
  const next = plan.value.days.length
  const isReadToday = plan.value.days.at(-1) === dayOf(new Date())
  for (const portion of [...(isReadToday ? [next - 1] : []), ...(next < portionCount(plan.value) ? [next] : [])]) {
    const { to } = portionRange(plan.value, portion, starts, surahs)
    if (to.surah === props.surah) found.set(to.ayah, { name: portionName(plan.value, portion), isRead: portion < next })
  }
  return found
})

async function load() {
  const { surah } = props
  status.value = 'loading'
  loaded.value = null
  const font = deviceFontChosen.value || loadQuranFont()
  const pages = loadPages().then(({ starts }) => starts, () => null)
  const parts = loadDivisions().then(({ quarters }) => divisionsFrom(quarters), () => null)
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
    const fontReady = await font
    const pageStarts = await pages
    const divisions = await parts
    if (surah !== props.surah) return
    document.title = `${info.number}. ${info.transliteration} · Ayah`
    if (!fontReady) {
      status.value = 'no-font'
      return
    }
    loaded.value = { surahs, info, pageStarts, divisions, ...splitBasmalah(file) }
    status.value = 'ready'
  } catch {
    if (surah === props.surah) status.value = 'failed'
  }
}

/** The Arabic text never waits for the translations. They appear together, so that the text moves only once. */
async function showTranslations() {
  const { surah } = props
  const chosen = preferences.translations
  const isCurrent = () => surah === props.surah && chosen === preferences.translations
  failedTranslations.value = []
  const files = await Promise.allSettled(chosen.map((id) => loadTranslation(id, surah)))
  if (!isCurrent()) return
  const shown = files.flatMap((result, index) =>
    result.status === 'rejected'
      ? []
      : [{ id: chosen[index]!, ayahs: result.value.ayahs, numberingNote: result.value.numberingNote, notes: notesByAyah(result.value) }],
  )
  if (shown.length > 0 || translations.value.length > 0) changeText(() => isCurrent() && (translations.value = shown))
  if (surah >= 1 && surah <= 114) failedTranslations.value = chosen.filter((_, index) => files[index]!.status === 'rejected')
}

function chooseDeviceFont(chosen: boolean) {
  deviceFontChosen.value = chosen
  load()
}

async function showAyah() {
  if (status.value !== 'ready') return
  await nextTick()
  const returningTo = previousPlace()
  // The beginning of a surah is its title, not ayah 1, unless the address asks for ayah 1.
  const ayah = returningTo === 1 ? null : (returningTo ?? props.ayah)
  const target = document.getElementById(`ayah-${ayah}`)
  if (ayah === null || !target) {
    settle(1)
    return
  }
  target.scrollIntoView()
  if (returningTo === null) target.focus({ preventScroll: true })
  settle(ayah)
}

/** The reader asked for the address that is already open, after scrolling away from it. */
function showAgain() {
  const target = document.getElementById(`ayah-${props.ayah}`)
  if (target) {
    target.scrollIntoView()
    target.focus({ preventScroll: true })
  } else {
    window.scrollTo(0, 0)
  }
  settle(target ? props.ayah! : 1)
}

watch(
  () => props.surah,
  () => {
    translations.value = []
    load()
  },
  { immediate: true },
)
watch([() => props.surah, () => preferences.translations], showTranslations, { immediate: true })
watch([() => props.ayah, status], showAyah)
</script>

<template>
  <h1 v-if="status === 'failed' || status === 'no-font'">Surah {{ surah }}</h1>
  <LoadError v-if="status === 'failed'" @retry="load" />
  <FontError v-else-if="status === 'no-font'" @retry="load" @use-device-font="chooseDeviceFont(true)" />
  <div v-else-if="status === 'unknown'" class="message">
    <h1>Surah {{ surah }} does not exist</h1>
    <p>The Qur'an has 114 surahs. <RouterLink to="/">See all surahs</RouterLink></p>
  </div>
  <article v-else-if="loaded">
    <SurahNavigation :surahs="loaded.surahs" :current="loaded.info" :ayah="ayah" :page-starts="loaded.pageStarts" @again="showAgain" />
    <header class="surah-header">
      <h1>
        <span class="surah-name" lang="ar" dir="rtl">{{ loaded.info.name }}</span>
        <span>{{ loaded.info.transliteration }}</span>
      </h1>
      <p>{{ loaded.info.englishName }} · {{ loaded.info.ayahCount }} ayahs<template v-if="named.length > 0">{{ separator }}{{ placeAt(1) }}</template></p>
      <p><RouterLink :to="{ name: 'memorize', query: { surah, ayah: (ayahExists && ayah) || 1 } }">Memorize</RouterLink></p>
    </header>
    <p v-if="!ayahExists" class="message" role="alert">
      {{ loaded.info.transliteration }} has {{ loaded.info.ayahCount }} ayahs, so there is no ayah {{ ayah }}. The surah is
      shown from the beginning.
    </p>
    <div v-if="deviceFontChosen" class="message">
      <p>The Qur'an font is not available. This device's font may draw some marks incorrectly.</p>
      <button type="button" @click="chooseDeviceFont(false)">Try the Qur'an font again</button>
    </div>
    <div v-if="translations.length > 0" class="translation-note">
      <p>
        {{ describeTranslations(shownIds, { notReplacing: true }) }}
        <RouterLink to="/about">About {{ translations.length > 1 ? 'these translations' : 'this translation' }}</RouterLink>
      </p>
      <p v-for="remark in remarksOn(shownIds)" :key="remark">{{ remark }}</p>
      <template v-for="{ id, numberingNote } in translations" :key="id">
        <p v-if="numberingNote"><template v-if="translations.length > 1">{{ TRANSLATION_INFO[id].language }}: </template>{{ numberingNote }}</p>
      </template>
    </div>
    <LoadError v-for="id in failedTranslations" :key="id" @retry="showTranslations">
      The {{ TRANSLATION_INFO[id].language }} translation
    </LoadError>
    <p v-if="loaded.basmalah" class="quran basmalah" lang="ar" dir="rtl" data-basmalah><QuranText :text="loaded.basmalah" /></p>
    <ol class="ayahs">
      <li
        v-for="(text, index) in loaded.ayahs"
        :id="`ayah-${index + 1}`"
        :key="index"
        :class="{ selected: ayah === index + 1 }"
        :aria-current="ayah === index + 1 || undefined"
        tabindex="-1"
      >
        <p v-if="marks.has(index + 1)" class="part-mark">{{ marks.get(index + 1) }}</p>
        <p class="quran" lang="ar" dir="rtl">
          <span data-ayah-text><QuranText :text="text" /></span>
          <span class="ayah-end" aria-hidden="true">&nbsp;{{ `\u06DD${arabicNumber(index + 1)}` }}</span>
        </p>
        <TranslationTexts v-if="translations.length > 0" :items="translationsOf(index + 1)" />
        <AyahNotes :surah="surah" :ayah="index + 1">
          <RouterLink
            class="ayah-link"
            :to="{ name: 'reader', params: { surah, ayah: index + 1 } }"
            :aria-label="`Ayah ${surah}:${index + 1}`"
          >
            {{ surah }}:{{ index + 1 }}
          </RouterLink>
        </AyahNotes>
        <PlanStep v-if="planSteps.has(index + 1)" v-bind="planSteps.get(index + 1)!" />
      </li>
    </ol>
    <p v-if="named.length > 0" class="current-place">{{ placeAt(current) }}</p>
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
