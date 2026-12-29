<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { LINE_SPACINGS, TEXT_SIZE, THEMES, TRANSLATIONS } from '../services/preferences.ts'
import { TRANSLATION_INFO, type TranslationId } from '../services/translations.ts'
import { clearSavedData, preferences } from '../stores/preferences.ts'

const themeNames = { device: 'Device', light: 'Light', dark: 'Dark' }
const close = (event: Event) => (event.currentTarget as HTMLElement).closest<HTMLElement>('[popover]')?.hidePopover()

function choose(id: TranslationId, isChosen: boolean) {
  preferences.translations = TRANSLATIONS.filter((item) => (item === id ? isChosen : preferences.translations.includes(item)))
}

const spacingNames = { normal: 'Normal', wide: 'Wide', wider: 'Wider' }
</script>

<template>
  <button type="button" popovertarget="display-settings">Display</button>
  <section id="display-settings" class="settings" popover aria-label="Display settings">
    <fieldset>
      <legend>Theme</legend>
      <label v-for="theme in THEMES" :key="theme">
        <input v-model="preferences.theme" type="radio" name="theme" :value="theme" />
        {{ themeNames[theme] }}
      </label>
    </fieldset>
    <div>
      <label for="text-size">Arabic text size</label>
      <div class="size">
        <input
          id="text-size"
          v-model.number="preferences.textSize"
          type="range"
          :min="TEXT_SIZE.min"
          :max="TEXT_SIZE.max"
          :step="TEXT_SIZE.step"
          :aria-valuetext="`${preferences.textSize}%`"
        />
        <span aria-hidden="true">{{ preferences.textSize }}%</span>
      </div>
    </div>
    <fieldset>
      <legend>Arabic line spacing</legend>
      <label v-for="spacing in LINE_SPACINGS" :key="spacing">
        <input v-model="preferences.lineSpacing" type="radio" name="line-spacing" :value="spacing" />
        {{ spacingNames[spacing] }}
      </label>
    </fieldset>
    <fieldset>
      <legend>Translations</legend>
      <label v-for="id in TRANSLATIONS" :key="id">
        <input
          type="checkbox"
          :checked="preferences.translations.includes(id)"
          @change="choose(id, ($event.target as HTMLInputElement).checked)"
        />
        {{ TRANSLATION_INFO[id].option }}
      </label>
    </fieldset>
    <p>
      A translation that you choose is also saved for reading offline.
      <RouterLink to="/offline" @click="close">Choose what is saved</RouterLink>
    </p>
    <p>These settings, your last place, your reading history, your reading plan and what you memorize are saved only on this device.</p>
    <button type="button" @click="clearSavedData">Reset and forget my places</button>
  </section>
</template>
