<script setup lang="ts">
import { computed, nextTick, onActivated, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import FontError from '../components/FontError.vue'
import LoadError from '../components/LoadError.vue'
import MissingTranslations from '../components/MissingTranslations.vue'
import QuranText from '../components/QuranText.ts'
import ThemeCopy from '../components/ThemeCopy.vue'
import ThemeSource from '../components/ThemeSource.vue'
import TranslationTexts from '../components/TranslationTexts.vue'
import { loadMetadata, loadSurah, loadThemes, loadTranslationsOf } from '../services/quran-data.ts'
import { deviceFontChosen, loadQuranFont } from '../services/quran-font.ts'
import { splitBasmalah } from '../services/surah-text.ts'
import { ayahsOf, countReferences, describeReference, findTheme, sectionsOf, shownAyahs, type ThemeSection } from '../services/themes.ts'
import { describeTranslations, translationsIn, type ShownTranslation, type TranslationId } from '../services/translations.ts'
import { preferences } from '../stores/preferences.ts'
import type { AyahRef, SurahInfo } from '../types/quran.ts'
import type { Theme, ThemeIndex, ThemeLink, ThemeReference } from '../types/themes.ts'

const props = defineProps<{ part: string; id: string }>()

const AT_ONCE = 20

interface ShownAyah extends AyahRef {
  text: string
  translations: ShownTranslation[]
  failed: TranslationId[]
}
interface Passage {
  reference: ThemeReference
  ayahs: ShownAyah[]
}
interface Section extends ThemeSection {
  passages: Passage[]
}

const status = ref<'loading' | 'ready' | 'failed' | 'no-font' | 'unknown'>('loading')
const surahs = shallowRef<SurahInfo[]>([])
const index = shallowRef<ThemeIndex | null>(null)
const theme = shallowRef<Theme | null>(null)
const sections = shallowRef<Section[]>([])

const ayahs = computed(() => sections.value.flatMap(({ passages }) => passages.flatMap((passage) => passage.ayahs)))
const shownIds = computed(() => translationsIn(ayahs.value.map(({ translations }) => translations.map(({ id }) => id))))
const failedIds = computed(() => translationsIn(ayahs.value.map(({ failed }) => failed)))
const total = computed(() => (theme.value ? countReferences(theme.value) : 0))
const shown = computed(() => sections.value.reduce((sum, { passages }) => sum + passages.length, 0))
const all = computed(() => (theme.value ? ayahsOf(theme.value) : []))
const isOpen = computed(() => !!theme.value && sectionsOf(theme.value, Infinity).some(({ references }) => references.some(({ open }) => open)))
const summary = computed(() => {
  const rest = shown.value < total.value ? ` The first ${shown.value} are shown.` : ''
  return `${total.value} ${total.value === 1 ? 'passage' : 'passages'}.${rest}`
})
const nameOf = ({ part, id }: ThemeLink) => {
  const { heading } = findTheme(index.value!, part, id)!
  return part === props.part ? heading : `${heading} (${index.value!.parts.find((other) => other.id === part)!.title})`
}

async function readAyah(ayah: AyahRef): Promise<ShownAyah> {
  const [file, loaded] = await Promise.all([loadSurah(ayah.surah), loadTranslationsOf(ayah, preferences.translations)])
  return { ...ayah, text: splitBasmalah(file).ayahs[ayah.ayah - 1]!, ...loaded }
}
const readPassage = async (reference: ThemeReference): Promise<Passage> => ({
  reference,
  ayahs: await Promise.all(shownAyahs(reference).map(readAyah)),
})

let loads = 0
/** With a number, the same page shows that many passages, and stays on the screen meanwhile. */
async function load(show?: number) {
  const id = ++loads
  const isCurrent = () => id === loads
  const font = deviceFontChosen.value || loadQuranFont()
  if (show === undefined) status.value = 'loading'
  try {
    const [metadata, themes] = await Promise.all([loadMetadata(), loadThemes()])
    const found = findTheme(themes, props.part, props.id) ?? null
    const read = await Promise.all(
      (found ? sectionsOf(found, show ?? AT_ONCE) : []).map(
        async (section): Promise<Section> => ({ ...section, passages: await Promise.all(section.references.map(readPassage)) }),
      ),
    )
    const fontReady = await font
    if (!isCurrent()) return
    surahs.value = metadata.surahs
    index.value = themes
    theme.value = found
    sections.value = read
    status.value = !found ? 'unknown' : fontReady ? 'ready' : 'no-font'
    setTitle()
  } catch {
    if (isCurrent()) status.value = 'failed'
  }
}

const list = useTemplateRef('list')
async function showMore() {
  const next = shown.value
  await load(next + AT_ONCE)
  await nextTick()
  // The button moves down, or disappears. Keyboard and screen reader users continue at the first new passage.
  list.value?.querySelectorAll<HTMLElement>('[data-passage] > a')[next]?.focus()
}

function chooseDeviceFont() {
  deviceFontChosen.value = true
  load()
}

const setTitle = () => (document.title = `${theme.value?.heading ?? 'Theme'} · Ayah`)
// This page stays in memory while the reader opens a passage, so that "Back" returns to the same place.
onActivated(setTitle)
watch(
  () => [props.part, props.id],
  () => load(),
  { immediate: true },
)
watch(
  () => preferences.translations,
  () => load(shown.value || undefined),
)
</script>

<template>
  <LoadError v-if="status === 'failed'" @retry="load()" />
  <FontError v-else-if="status === 'no-font'" @retry="load()" @use-device-font="chooseDeviceFont" />
  <template v-else-if="status === 'unknown'">
    <h1>Theme not found</h1>
    <p class="message">The book has no heading with this address. <RouterLink to="/themes">See all themes</RouterLink></p>
  </template>
  <template v-else-if="status === 'ready' && theme && index">
    <h1>{{ theme.heading }}</h1>
    <p>
      The selection of one book from 1930, not a complete list. <RouterLink to="/themes">All themes</RouterLink>
    </p>
    <p v-if="isOpen">“And following” means that the passage continues. The book does not say where it ends.</p>
    <p v-if="deviceFontChosen" class="message">The Qur'an font is not available. This device's font may draw some marks incorrectly.</p>
    <p v-if="total > 0" role="status">{{ summary }}</p>
    <ThemeCopy v-if="all.length > 0" :key="`${part}/${id}`" :heading="theme.heading" :ayahs="all" :open="isOpen" />
    <MissingTranslations :ids="failedIds" @retry="load(shown)" />
    <div ref="list">
      <template v-for="(section, number) in sections" :key="number">
        <component :is="section.level > 1 ? 'h3' : 'h2'" v-if="section.level > 0" class="theme-part">{{ section.heading }}</component>
        <p v-if="section.note" class="message">Note by Ayah: {{ section.note }}</p>
        <p v-if="section.see">
          See also
          <template v-for="(link, position) in section.see" :key="link.id"
            ><template v-if="position > 0">, </template
            ><RouterLink :to="{ name: 'theme', params: { part: link.part, id: link.id } }">{{ nameOf(link) }}</RouterLink></template
          >
        </p>
        <ol v-if="section.passages.length > 0" class="results">
          <li v-for="({ reference, ayahs: shownHere }, position) in section.passages" :key="position" data-passage>
            <RouterLink :to="{ name: 'reader', params: { surah: reference.surah, ayah: reference.from } }">
              {{ surahs[reference.surah - 1]!.transliteration }} {{ describeReference(reference) }}
            </RouterLink>
            <p v-if="reference.footnote" class="passage-note">The book means its footnote on this ayah, which Ayah does not have.</p>
            <div v-for="ayah in shownHere" :key="ayah.ayah">
              <p v-if="shownHere.length > 1" class="passage-note">{{ ayah.surah }}:{{ ayah.ayah }}</p>
              <p class="quran" lang="ar" dir="rtl" data-result-arabic><QuranText :text="ayah.text" /></p>
              <TranslationTexts v-if="ayah.translations.length > 0" :items="ayah.translations" :terms="[]" />
            </div>
            <p v-if="reference.to - reference.from >= shownHere.length">
              <RouterLink :to="{ name: 'reader', params: { surah: reference.surah, ayah: reference.from + shownHere.length } }">
                Continue in the reader with {{ reference.surah }}:{{ reference.from + shownHere.length }}
              </RouterLink>
            </p>
          </li>
        </ol>
      </template>
    </div>
    <button v-if="shown < total" type="button" @click="showMore">Show more</button>
    <p v-if="shownIds.length > 0" class="word-source">{{ describeTranslations(shownIds) }}</p>
    <ThemeSource />
  </template>
  <p v-else class="message">Loading…</p>
</template>
