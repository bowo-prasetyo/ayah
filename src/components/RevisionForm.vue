<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { FIRST_PAUSE, isSame, PAUSES, type Range } from '../services/memorize.ts'
import { keepPassage, passages, removePassage } from '../stores/memorize.ts'

const props = defineProps<{ range: Range }>()

const passage = computed(() => passages.value.find((other) => isSame(other, props.range)))
const pause = ref<number>(FIRST_PAUSE)
const message = ref('')
const failed = ref(false)

watch(
  () => [props.range.surah, props.range.from, props.range.to],
  () => {
    pause.value = passage.value?.pause ?? FIRST_PAUSE
    message.value = ''
    failed.value = false
  },
  { immediate: true },
)

const date = (day: string) => new Date(`${day}T00:00`).toLocaleDateString('en', { dateStyle: 'long' })
// "without a date" is last, although it is 0.
const choices = Object.entries(PAUSES)
  .map(([days, name]) => ({ days: Number(days), name }))
  .sort((a, b) => (a.days || Infinity) - (b.days || Infinity))

function change(isSaved: boolean, done: string) {
  failed.value = !isSaved
  message.value = isSaved ? done : ''
}
</script>

<template>
  <section class="revision" aria-labelledby="revision">
    <h2 id="revision">Revision</h2>
    <p v-if="!passage">Keep this passage in your list, to find it again and to revise it. You choose when.</p>
    <p v-else>
      In your list. {{ passage.revised ? `Last revised: ${date(passage.revised)}.` : 'Not revised yet.' }}
      {{ passage.next ? `Revise again from ${date(passage.next)}.` : 'No date for the next time.' }}
    </p>
    <label>
      <span>Revise again</span>
      <select v-model="pause">
        <option v-for="{ days, name } in choices" :key="days" :value="days">{{ name }}</option>
      </select>
    </label>
    <div class="choices">
      <template v-if="passage">
        <button type="button" @click="change(keepPassage(range, pause, true), 'Saved as revised today.')">I revised it today</button>
        <button v-if="pause !== passage.pause" type="button" @click="change(keepPassage(range, pause, false), 'The date was changed.')">
          Only change the date
        </button>
        <button type="button" @click="change(removePassage(range), 'Removed from your list.')">Remove from my list</button>
      </template>
      <button v-else type="button" @click="change(keepPassage(range, pause, false), 'Added to your list.')">Keep in my list</button>
    </div>
    <p role="status">{{ message }}</p>
    <p v-if="failed" class="message" role="alert">This could not be saved on this device. The storage may be full or blocked.</p>
  </section>
</template>
