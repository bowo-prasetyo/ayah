<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import CollectionHeader from '../components/CollectionHeader.vue'
import CollectionLink from '../components/CollectionLink.vue'
import LoadError from '../components/LoadError.vue'
import NotebookNav from '../components/NotebookNav.vue'
import NotebookImport from '../components/NotebookImport.vue'
import { inQuranOrder, nameKey } from '../services/notebook.ts'
import { loadMetadata } from '../services/quran-data.ts'
import {
  checkStorage,
  collections,
  confirmCopy,
  copy,
  deleteNotebook,
  entries,
  exportNotebook,
  findCollection,
  isPlanNotCopied,
  journal,
  journalNotCopiedCount,
  loadNotebook,
  notebookStatus,
  notCopiedCount,
  passagesNotCopiedCount,
  storageIsPersistent,
  unsavedDrafts,
  unsavedJournalDrafts,
} from '../stores/notebook.ts'
import { passages } from '../stores/memorize.ts'
import { plan } from '../stores/plan.ts'
import type { SurahInfo } from '../types/quran.ts'

/** The collection to show, or empty for everything. */
const props = defineProps<{ collection: string }>()

const surahs = shallowRef<SurahInfo[]>([])
const failed = ref(false)
const message = ref('')
const error = ref('')
const confirming = ref(false)
/** The file that was offered. Until the reader confirms it, Ayah does not assume that it exists. */
const offered = shallowRef<Awaited<ReturnType<typeof exportNotebook>> | null>(null)
const host = location.host

const sorted = computed(() => [...entries.values()].sort(inQuranOrder))
const selected = computed(() => (props.collection ? findCollection(props.collection) : undefined))
const shown = computed(() => {
  const { value } = selected
  if (!value) return props.collection ? [] : sorted.value
  return sorted.value.filter((entry) => entry.collections.some((name) => nameKey(name) === nameKey(value.name)))
})
const bookmarkCount = computed(() => sorted.value.filter((entry) => entry.bookmarkedAt).length)
const noteCount = computed(() => sorted.value.filter((entry) => entry.note).length)
const isAnythingSaved = computed(() => entries.size + journal.size > 0)
const hasProgress = computed(() => !!plan.value || passages.value.length > 0)
/** Shows when the reader read and revised, so it can be left out of a file that others will see. */
const withProgress = ref(true)
const notCopied = computed(() =>
  new Intl.ListFormat('en').format([
    ...(notCopiedCount.value > 0 ? [notCopiedCount.value === 1 ? '1 ayah' : `${notCopiedCount.value} ayahs`] : []),
    ...(journalNotCopiedCount.value > 0
      ? [journalNotCopiedCount.value === 1 ? '1 journal entry' : `${journalNotCopiedCount.value} journal entries`]
      : []),
    ...(isPlanNotCopied.value ? ['your reading plan'] : []),
    ...(passagesNotCopiedCount.value > 0
      ? [passagesNotCopiedCount.value === 1 ? '1 passage to memorize' : `${passagesNotCopiedCount.value} passages to memorize`]
      : []),
  ]),
)
const date = (time: string) => new Date(time).toLocaleDateString('en', { dateStyle: 'medium' })
const linkTo = (surah: number | string, ayah: number | string) => ({ name: 'reader', params: { surah, ayah } })
const name = (surah: number | string) => surahs.value[Number(surah) - 1]!.transliteration

async function load() {
  failed.value = false
  try {
    surahs.value = (await loadMetadata()).surahs
  } catch {
    failed.value = true
  }
}

async function save() {
  message.value = error.value = ''
  offered.value = null
  try {
    offered.value = await exportNotebook(withProgress.value)
  } catch {
    error.value = 'The notebook could not be read from this device, so nothing was exported.'
  }
}

function answer(hasFile: boolean) {
  if (hasFile) confirmCopy(offered.value!.copy)
  offered.value = null
  message.value = hasFile
    ? 'Thank you. Keep the file in a safe place, best on another device too.'
    : 'Then your notebook is not counted as exported. You can export it again.'
}

function onImported(result: string) {
  message.value = result
  offered.value = null
}

async function deleteAll() {
  message.value = error.value = ''
  offered.value = null
  confirming.value = false
  try {
    await deleteNotebook()
    message.value = 'The whole notebook was deleted.'
  } catch {
    error.value = 'The notebook could not be deleted.'
  }
}

document.title = 'Bookmarks and notes · Ayah'
load()
checkStorage()
</script>

<template>
  <NotebookNav />
  <h1>Bookmarks and notes</h1>
  <LoadError v-if="failed" @retry="load" />
  <div v-else-if="notebookStatus === 'unavailable'" class="message" role="alert">
    <p>This browser does not let Ayah read its storage, for example in a private window. Bookmarks, notes, collections and the journal cannot be used.</p>
    <button type="button" @click="loadNotebook">Try again</button>
  </div>
  <p v-else-if="notebookStatus === 'loading' || surahs.length === 0" class="message">Loading…</p>
  <template v-else>
    <p>
      Your bookmarks, notes, collections and journal are saved in this browser, on this device. Ayah never sends them anywhere. They are not
      encrypted: anyone who can use this browser can read them, and so can other websites published under the same address,
      {{ host }}.
    </p>
    <div v-if="unsavedDrafts.length + unsavedJournalDrafts.length > 0" class="message">
      <p>Not saved yet:</p>
      <ul>
        <li v-for="key in unsavedDrafts" :key="key">
          <RouterLink :to="linkTo(key.split(':')[0]!, key.split(':')[1]!)">
            My note on {{ name(key.split(':')[0]!) }} {{ key }}
          </RouterLink>
        </li>
        <li v-if="unsavedJournalDrafts.length > 0"><RouterLink to="/journal">My journal</RouterLink></li>
      </ul>
    </div>

    <p v-if="entries.size === 0">There are no bookmarks or notes yet. Below every ayah, you can add a bookmark, write a note, or put the ayah into a collection.</p>
    <template v-else>
      <nav v-if="collections.length > 0" class="collections" aria-label="Collections">
        <CollectionLink :current="!collection" />
        <CollectionLink
          v-for="item in collections"
          :key="item.name"
          :name="item.name"
          :count="item.count"
          :current="item === selected"
        />
      </nav>
      <CollectionHeader v-if="selected" :name="selected.name" :count="selected.count" :done="(text) => (message = text)" />
      <p v-else-if="collection" class="message">There is no collection with the name “<bdi>{{ collection }}</bdi>”.</p>
      <p v-else class="notebook-count">
        {{ bookmarkCount }} {{ bookmarkCount === 1 ? 'bookmark' : 'bookmarks' }}, {{ noteCount }}
        {{ noteCount === 1 ? 'note' : 'notes' }}
      </p>
      <ol class="notebook">
        <li v-for="entry in shown" :key="`${entry.surah}:${entry.ayah}`">
          <RouterLink :to="linkTo(entry.surah, entry.ayah)">{{ name(entry.surah) }} {{ entry.surah }}:{{ entry.ayah }}</RouterLink>
          <span v-if="entry.bookmarkedAt" class="bookmarked"><span aria-hidden="true">★</span> Bookmarked</span>
          <div v-if="entry.note" class="note">
            <p class="note-text" dir="auto">{{ entry.note }}</p>
          </div>
          <p v-if="!selected && entry.collections.length > 0" class="in-collections">
            In: <CollectionLink v-for="item in entry.collections" :key="item" :name="item" />
          </p>
        </li>
      </ol>
    </template>

    <h2>Keep a copy</h2>
    <p>
      Browsers can delete what a website has saved, for example when the device is full or after a long time without a visit.
      Export your notebook regularly. You can import the file here again, or on another device. Anyone who has the file can
      read your notes and your journal.
    </p>
    <p v-if="isAnythingSaved || hasProgress">
      <strong v-if="notCopied">Not in an exported file yet: {{ notCopied }}.</strong>
      <template v-if="copy.exportedAt"> Last export: {{ date(copy.exportedAt) }}.</template>
      <template v-if="storageIsPersistent === true"> This browser has agreed not to delete your notebook on its own.</template>
      <template v-else-if="storageIsPersistent === false"> This browser has not agreed to keep your notebook permanently.</template>
    </p>
    <label v-if="hasProgress" class="option">
      <input v-model="withProgress" type="checkbox" />
      Also export my reading plan and what I memorize. They show on which days you read and revised.
    </label>
    <div class="choices">
      <button v-if="isAnythingSaved || (hasProgress && withProgress)" type="button" @click="save">Export to a file</button>
      <NotebookImport @imported="onImported" />
      <button v-if="isAnythingSaved && !confirming" type="button" @click="confirming = true">Delete everything</button>
    </div>
    <div v-if="confirming" class="message" role="alert">
      <p>Delete all bookmarks, notes, collections and journal entries on this device? This cannot be undone. Your reading plan, what you memorize, and exported files are not deleted.</p>
      <div class="choices">
        <button type="button" @click="confirming = false">Keep them</button>
        <button type="button" @click="deleteAll">Delete the whole notebook</button>
      </div>
    </div>
    <div v-if="offered" class="message">
      <p role="status">
        Do you have the file “{{ offered.name }}”, for example in your downloads? Your browser does not tell Ayah whether it was
        saved.
      </p>
      <div class="choices">
        <button type="button" @click="answer(true)">Yes, I have it</button>
        <button type="button" @click="answer(false)">No</button>
      </div>
    </div>
    <p role="status">{{ message }}</p>
    <p v-if="error" class="message" role="alert">{{ error }}</p>
  </template>
</template>
