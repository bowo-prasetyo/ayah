<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import LoadError from '../components/LoadError.vue'
import { loadMetadata, loadSurah } from '../services/quran-data.ts'
import type { GeneratedMetadata } from '../types/quran.ts'

const metadata = shallowRef<GeneratedMetadata | null>(null)
const notice = ref('')
const failed = ref(false)
const base = import.meta.env.BASE_URL

async function load() {
  failed.value = false
  try {
    const [loaded, surah] = await Promise.all([loadMetadata(), loadSurah(1)])
    metadata.value = loaded
    notice.value = surah.notice
  } catch {
    failed.value = true
  }
}

document.title = 'About Ayah'
load()
</script>

<template>
  <div class="prose">
    <h1>About Ayah</h1>
    <p>
      Ayah is a free, open-source app for reading the Qur'an. In Arabic, <i>ayah</i> (<span lang="ar" dir="rtl">آية</span>)
      means both a verse of the Qur'an and a sign.
    </p>
    <p>
      It is in early development. Today you can read the complete Arabic text, online or offline. Translations, search,
      bookmarks and private notes are planned.
    </p>

    <h2>Your privacy</h2>
    <p>
      Ayah has no accounts, ads or tracking. Your settings and last place are saved only on this device. The website is
      hosted by GitHub, which may record visits as any web host does.
    </p>

    <h2>Offline reading and installation</h2>
    <p>
      Ayah saves the whole Qur'an, its font and the application on your device during the first visit. The bottom of
      every page says when it is ready to read offline. Browsers can delete this data, for example after a long time
      without a visit. Ayah then saves it again when you are online.
    </p>
    <p>
      To open Ayah like an app, use “Add to Home Screen” or “Install” in the menu of your browser. On iPhone and iPad,
      it is in the Share menu.
    </p>

    <h2>Questions and corrections</h2>
    <p>
      Ayah is developed in the open on <a href="https://github.com/bowo-prasetyo/ayah">GitHub</a>. You can
      <a href="https://github.com/bowo-prasetyo/ayah/issues">report a problem</a> there.
    </p>

    <h2>The Qur'an text</h2>
    <LoadError v-if="failed" @retry="load" />
    <template v-else-if="metadata">
      <p>
        The Qur'an text and the names and divisions of the surahs come from the
        <a href="https://tanzil.net/">Tanzil Project</a>. Ayah shows the text exactly as Tanzil publishes it.
      </p>

      <h3>Reading tradition</h3>
      <dl>
        <dt>Reading (qira'ah)</dt>
        <dd>{{ metadata.readingTradition.qiraah }}</dd>
        <dt>Transmission (riwayah)</dt>
        <dd>{{ metadata.readingTradition.riwayah }}</dd>
        <dt>Script</dt>
        <dd>{{ metadata.readingTradition.orthography }}</dd>
        <dt>Ayah numbering</dt>
        <dd>{{ metadata.readingTradition.ayahNumbering }}</dd>
      </dl>
      <p>
        The Qur'an is transmitted in several canonical readings, and there is more than one established way to number its
        ayahs. If your Mushaf differs from this text, that is not in itself an error in either of them.
      </p>

      <h3>How the text was checked</h3>
      <p>
        The text was compared with the official Hafs text of the King Fahd Complex. Letters, vowels and word boundaries
        match in 6,235 of 6,236 ayahs once differences in computer encoding are set aside. One word in ayah 17:7 is written
        differently in the two sources and awaits review by a qualified reader. Pause marks differ in 326 ayahs.
        <a href="https://github.com/bowo-prasetyo/ayah/blob/main/docs/data-sources/textual-verification.md"
          >Read the full comparison</a
        >
      </p>

      <h2>Terms and licenses</h2>
      <p>Tanzil's text may be copied, but it must not be changed. Its notice reads:</p>
      <pre tabindex="0" aria-label="Tanzil copyright notice">{{ notice }}</pre>
      <p>{{ metadata.notice }}</p>
      <p>
        The Arabic text is set in Amiri Quran, under the
        <a :href="`${base}fonts/amiri-quran/OFL.txt`">SIL Open Font License</a>. Ayah's own code is
        <a href="https://github.com/bowo-prasetyo/ayah">open source</a> under the MIT License, which does not cover the
        Qur'an text. <a :href="`${base}licenses.md`">Licenses of the libraries used</a> and
        <a :href="`${base}workbox-license.txt`">of Workbox</a>
      </p>
    </template>
    <p v-else class="message">Loading…</p>
  </div>
</template>
