<script setup lang="ts">
import { ref, shallowRef } from 'vue'
import { RouterLink } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import { loadMetadata, loadPages, loadSurah } from '../services/quran-data.ts'
import type { GeneratedMetadata } from '../types/quran.ts'

const metadata = shallowRef<GeneratedMetadata | null>(null)
const notice = ref('')
const pageLayout = ref('')
const failed = ref(false)
const base = import.meta.env.BASE_URL
const version = import.meta.env.APP_VERSION
const host = location.host

async function load() {
  failed.value = false
  try {
    const [loaded, surah, pages] = await Promise.all([loadMetadata(), loadSurah(1), loadPages()])
    metadata.value = loaded
    notice.value = surah.notice
    pageLayout.value = pages.layout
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
      You can read the complete Arabic text by surah, ayah or page, with English, Indonesian and Japanese translations if you choose them under
      “Display”, and search them, online or offline. You can look up the grammar and the root of every word, and find ayahs by theme. You can also bookmark ayahs, and write private notes and a study journal.
    </p>
    <p>
      Version {{ version }}.
      <a href="https://github.com/bowo-prasetyo/ayah/blob/main/CHANGELOG.md">What is new, and known limits</a>
    </p>

    <h2>Your privacy</h2>
    <p>
      Ayah has no accounts, ads or tracking. Your settings, last place, bookmarks, notes, collections, journal, passages to memorize, and reading history and plan (if
      you start them) are saved only on this device.
      They are not encrypted: anyone who can use this browser can read them, and so can other websites published under the same
      address, {{ host }}. Browsers can delete them, so export your
      <RouterLink to="/notebook">notebook</RouterLink> regularly. If you share a collection, its name and ayahs are in the link or file that you pass on, and nothing else. The website is hosted by GitHub, which may record visits as any web host does.
    </p>

    <h2>Offline reading and installation</h2>
    <p>
      Ayah saves the whole Qur'an, its font, the English translation, the text for searching, the word information, the themes, and the application on your device
      during the first visit. Other translations are saved when you choose them.
      <RouterLink to="/offline">Choose which translations are saved</RouterLink>. The bottom of every page says when it is ready to read offline. Browsers can delete this data, for example after a long time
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

      <h3>Page numbers</h3>
      <p>{{ pageLayout }}.</p>
      <p>
        Printed Mushafs differ, also among those with 604 pages: a page can begin one or more ayahs earlier or later. Tanzil's
        page numbers, for example, differ for 25 pages, mostly near the end. If your Mushaf has other page numbers, that is not an
        error in either of them. Ayah shows where each page begins, but not its lines as they are printed.
      </p>

      <h3>Juz and hizb</h3>
      <p>
        The starts of the juz, the hizb and their quarters come from Tanzil's list. They were compared with the sign ۞ in the texts of
        Tanzil and of the King Fahd Complex, which marks the quarters. One start was corrected: 15:49 instead of 15:50. Those that
        begin with a new surah have no sign, so they could not be confirmed. Printed Mushafs can differ.
      </p>

      <h3>How the text was checked</h3>
      <p>
        The text was compared with the official Hafs text of the King Fahd Complex. Letters, vowels and word boundaries
        match in 6,231 of the 6,236 ayahs, under general rules for comparing the two. The other five were examined one by one:
        three use different computer characters for the same sign (2:72, 11:41 and 12:11), one differs in the space between two
        words (15:7), and one has signs that the Complex's font draws although its text does not contain them (17:7). None of
        them was judged to change the wording, but a qualified reader has not confirmed this yet. Pause marks differ in 326
        ayahs.
      </p>
      <p>
        In 11 ayahs, the font draws two signs so close together that they overlap, most of all in 34:23.
        <a href="https://github.com/bowo-prasetyo/ayah/blob/main/docs/data-sources/textual-verification.md"
          >Read the full comparison</a
        >
      </p>

      <h2>The English translation</h2>
      <p>
        <cite>The Meaning of the Glorious Koran</cite> by Marmaduke Pickthall, first edition, 1930. A translation is an
        interpretation of the meaning. It does not replace the Arabic text.
      </p>
      <p>
        The text was transcribed for Ayah from scans of the printed book, without its footnotes and introductions, because
        copies found online often follow later revisions. Twelve misprints were corrected.
        <strong>A person who knows the translation has not reviewed the transcription yet</strong>.
        <a href="https://github.com/bowo-prasetyo/ayah/blob/main/public/data/translations/en/pickthall-1930/README.md"
          >How it was made and checked</a
        >
      </p>
      <p>
        The book numbers the verses of eight surahs differently: 1, 4, 6, 10, 18, 36, 38 and 106. Ayah shows them with the
        numbers of the Arabic text.
      </p>

      <h2>The Indonesian translation</h2>
      <p>
        Issued by the Ministry of Religious Affairs of the Republic of Indonesia, developed under the supervision of Rowwad
        Translation Center, and published by <a href="https://quranenc.com/en/browse/indonesian_affairs">QuranEnc.com</a>, version
        1.0.1. A translation is an interpretation of the meaning. It does not replace the Arabic text.
      </p>
      <p>
        It is not the Ministry's edition of 2019, which has another wording. Ayah shows its text and footnotes unchanged. If you find
        a mistake in it, please tell QuranEnc.com, so that it is corrected at the source.
        <a href="https://github.com/bowo-prasetyo/ayah/blob/main/public/data/translations/id/quranenc-indonesian-affairs/README.md"
          >Terms, and how it was converted</a
        >
      </p>

      <h2>The Japanese translation</h2>
      <p>
        By Saeed Sato, developed under the supervision of Rowwad Translation Center, and published by
        <a href="https://quranenc.com/en/browse/japanese_saeedsato">QuranEnc.com</a>, version 1.0.13. A translation is an
        interpretation of the meaning. It does not replace the Arabic text.
      </p>
      <p>
        Ayah shows its text and footnotes unchanged. For the terms with a star (*), the footnotes refer to a glossary, which
        QuranEnc.com does not include. If you find a mistake in the translation, please tell QuranEnc.com.
        <a href="https://github.com/bowo-prasetyo/ayah/blob/main/public/data/translations/ja/quranenc-saeed-sato/README.md"
          >Terms, and how it was converted</a
        >
      </p>

      <h2>The word information</h2>
      <p>
        The roots, dictionary forms and grammar of the words come from the
        <a href="http://corpus.quran.com">Quranic Arabic Corpus</a>, version 0.4 (2011), by Kais Dukes, Language Research Group,
        University of Leeds. All 77,429 words of the corpus were matched with the words of Tanzil's text, which Ayah shows
        unchanged. The authors say that about 99% of the information is correct and that corrections continue, so it can contain
        mistakes. Grammarians also explain some words differently.
      </p>
      <p>
        Ayah shows no meanings of single words, because no source was found that may be used freely. Words with the same root do
        not always have the same meaning.
        <a href="https://github.com/bowo-prasetyo/ayah/blob/main/docs/data-sources/word-data.md">How the source was chosen and compared</a>
      </p>

      <h2>The themes</h2>
      <p>
        <RouterLink to="/themes">The themes</RouterLink> are the General Index and the Index of Legislation of
        <cite>The Meaning of the Glorious Koran</cite>, translated by Marmaduke Pickthall, 1930. They are the selection of this book,
        not a complete list, and which ayahs belong to a subject is an interpretation. Ayah adds no ayahs of its own.
      </p>
      <p>
        The index was transcribed for Ayah from scans of the printed book. One misprint was corrected, and the verse numbers of the
        book were changed to those of the Arabic text. Some references seem to be an ayah or two off in the book. They were kept.
        <strong>No person has reviewed the transcription yet</strong>.
        <a href="https://github.com/bowo-prasetyo/ayah/blob/main/public/data/themes/pickthall-1930-index/README.md"
          >How it was made and checked</a
        >
      </p>

      <h2>The statistics</h2>
      <p>
        <RouterLink to="/statistics">The statistics</RouterLink> are counted in the texts above. Counts of words and letters differ
        between books and websites, because there are several ways to count. Ayah explains its rules on the same page.
      </p>

      <h2>Terms and licenses</h2>
      <p>Tanzil's text may be copied, but it must not be changed. Its notice reads:</p>
      <pre tabindex="0" aria-label="Tanzil copyright notice">{{ notice }}</pre>
      <p>{{ metadata.notice }}</p>
      <p>
        The word information is copyright (C) 2011 Kais Dukes, under the
        GNU General Public License. The original file names no version of it; Ayah includes
        <a :href="`${base}data/words/LICENSE.txt`">version 3</a>, which the website of the corpus shows. The terms of the file allow use “in any website or application”
        that names the source and links to it, and do not allow changing the original file. Its authors also ask not to use it
        commercially. Ayah arranges it in another format, and
        <a href="https://github.com/bowo-prasetyo/ayah/tree/main/public/data/words">keeps the original file unchanged</a>.
      </p>
      <p>
        QuranEnc.com allows republishing the Indonesian and the Japanese translation if they are not changed, and if the publisher, the source and the
        version are named. Ayah's license does not cover them.
      </p>
      <p>
        Pickthall's translation is in the public domain in the United States, and where copyright ends 70 years or less
        after the death of the author (1936). Other countries may differ. Some also protect
        an author's right to be named, and to object to changes, after copyright has ended.
      </p>
      <p>
        The subject index of the same book is in the public domain in the United States. The book does not say who made it, so the
        rights in other countries have not been verified.
      </p>
      <p>
        The Arabic text is set in Scheherazade New, a font by SIL, under the
        <a :href="`${base}fonts/scheherazade-new/OFL.txt`">SIL Open Font License</a>. Ayah's own code is
        <a href="https://github.com/bowo-prasetyo/ayah">open source</a> under the MIT License, which does not cover the
        Qur'an text or the word information. <a :href="`${base}licenses.md`">Licenses of the libraries used</a> and
        <a :href="`${base}workbox-license.txt`">of Workbox</a>
      </p>
    </template>
    <p v-else class="message">Loading…</p>
  </div>
</template>
