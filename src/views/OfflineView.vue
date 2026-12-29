<script setup lang="ts">
import { ref } from 'vue'
import { removeTranslation, savedTranslations, saveTranslation } from '../services/offline.ts'
import { TRANSLATION_INFO, type TranslationId } from '../services/translations.ts'
import { TRANSLATIONS } from '../services/preferences.ts'
import { preferences } from '../stores/preferences.ts'

const busy = ref<TranslationId | null>(null)
/** The last thing that happened, for everyone who cannot see the list change. */
const message = ref('')

const isShown = (id: TranslationId) => preferences.translations.includes(id)
const isSaved = (id: TranslationId) => savedTranslations.value?.includes(id) ?? false

async function change(id: TranslationId) {
  if (busy.value) return
  const { language } = TRANSLATION_INFO[id]
  const remove = isSaved(id)
  busy.value = id
  message.value = remove ? '' : `Saving the ${language} translation…`
  const done = await (remove ? removeTranslation(id) : saveTranslation(id))
  busy.value = null
  if (remove) message.value = done ? `The ${language} translation was removed.` : `The ${language} translation could not be removed.`
  else message.value = done ? `The ${language} translation is saved.` : `The ${language} translation could not be saved. Check your connection, then try again.`
}

function describe(id: TranslationId) {
  const { download } = TRANSLATION_INFO[id]
  if (!download) return 'Always saved, because search uses it when you have chosen no translation.'
  if (isSaved(id)) return isShown(id) ? 'Saved, because you show it. To remove it, first turn it off under “Display”.' : 'Saved.'
  return `Not saved. The download is about ${download}.`
}

document.title = 'Offline reading · Ayah'
</script>

<template>
  <h1>Offline reading</h1>
  <p>
    Ayah saves the application, the whole Arabic text, the word information and the English translation on your device. Other
    translations are saved when you choose them under “Display”, and stay saved until you remove them here. You can also save one
    without showing it.
  </p>
  <p v-if="!savedTranslations" class="message">Ayah is not saved on this device yet. The bottom of the page says when it is.</p>
  <template v-else>
    <h2 id="saved-translations">Translations</h2>
    <ul class="saved-translations" aria-labelledby="saved-translations">
      <li v-for="id in TRANSLATIONS" :key="id">
        <div>
          <strong>{{ TRANSLATION_INFO[id].option }}</strong>
          <p>{{ describe(id) }}</p>
        </div>
        <!-- Not disabled while it works, so that the keyboard focus stays on it. -->
        <button
          v-if="TRANSLATION_INFO[id].download && !(isSaved(id) && isShown(id))"
          type="button"
          :aria-disabled="busy !== null"
          @click="change(id)"
        >
          {{ isSaved(id) ? 'Remove' : 'Save' }}<span class="visually-hidden">{{ ` ${TRANSLATION_INFO[id].language}` }}</span>
        </button>
      </li>
    </ul>
    <p role="status">{{ message }}</p>
  </template>
</template>
