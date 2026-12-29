<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { RouterLink } from 'vue-router'
import LoadError from '../components/LoadError.vue'
import PlanForm from '../components/PlanForm.vue'
import { dayOf } from '../services/history.ts'
import { divisionsFrom, startOf } from '../services/parts.ts'
import { lastDay, portionCount, portionName, portionRange, startsOf } from '../services/plan.ts'
import { loadDivisions, loadMetadata, loadPages } from '../services/quran-data.ts'
import { endPlan, markAsRead, plan, undoLast } from '../stores/plan.ts'
import type { AyahRef } from '../types/quran.ts'

const data = shallowRef<Awaited<ReturnType<typeof loadAll>> | null>(null)
const failed = ref(false)
const confirming = ref(false)
const message = ref('')
const error = ref('')
const now = shallowRef(new Date())
const host = location.host

async function loadAll() {
  const [{ surahs }, pages, divisions] = await Promise.all([loadMetadata(), loadPages(), loadDivisions()])
  return { surahs, pages: pages.starts, divisions: divisionsFrom(divisions.quarters) }
}
async function load() {
  failed.value = false
  try {
    data.value = await loadAll()
  } catch {
    failed.value = true
  }
}

const state = computed(() => {
  if (!plan.value || !data.value) return null
  const { surahs, pages, divisions } = data.value
  const { days, place } = plan.value
  const count = portionCount(plan.value)
  const isFinished = days.length === count
  const name = (portion: number) => portionName(plan.value!, portion)
  const range = isFinished ? null : portionRange(plan.value, days.length, startsOf(plan.value.unit, surahs, pages, divisions)!, surahs)
  const isAtStart = place?.surah === range?.from.surah && place?.ayah === range?.from.ayah
  return {
    count,
    isFinished,
    next: isFinished ? '' : name(days.length),
    range,
    place: isAtStart ? null : place,
    readToday: days.flatMap((day, portion) => (day === dayOf(now.value) ? [name(portion)] : [])),
    end: lastDay(plan.value, days, now.value).toLocaleDateString('en', { dateStyle: 'long' }),
    read: days.map((day, portion) => ({ name: name(portion), day: new Date(`${day}T00:00`).toLocaleDateString('en', { dateStyle: 'medium' }) })).reverse(),
  }
})
const at = ({ surah, ayah }: AyahRef) => `${data.value!.surahs[surah - 1]!.transliteration} ${surah}:${ayah}`

function change(make: typeof markAsRead, done: string) {
  message.value = error.value = ''
  now.value = new Date()
  if (make(plan.value!)) message.value = done
  else error.value = 'This could not be saved on this device. The storage may be full or blocked.'
}

async function end() {
  confirming.value = false
  message.value = error.value = ''
  endPlan()
  if (plan.value) error.value = 'The plan could not be deleted.'
  else message.value = 'The plan was deleted.'
  await nextTick()
  document.querySelector('main')?.focus({ preventScroll: true })
}

// The page can stay open for days.
const onVisible = () => (now.value = new Date())
document.addEventListener('visibilitychange', onVisible)
onBeforeUnmount(() => document.removeEventListener('visibilitychange', onVisible))
watch(plan, () => (confirming.value = false))

document.title = 'Reading plan · Ayah'
load()
</script>

<template>
  <h1>Reading plan</h1>
  <LoadError v-if="failed" @retry="load" />
  <p v-else-if="!data" class="message">Loading…</p>
  <template v-else>
    <template v-if="!state">
      <p>
        Choose how much you want to read every day. Ayah shows your next portion, and you mark it when you have read it. If you
        miss a day, the plan simply continues where you stopped.
      </p>
      <PlanForm @started="message = 'Your plan has started.'" />
      <p>
        The plan is saved only in this browser, on this device, together with the days on which you mark something as read. Ayah
        never sends it anywhere. You can <RouterLink to="/notebook">export it</RouterLink> together with your notebook. It is not encrypted: anyone who can use this browser
        can read it, and so can other websites published under the same address, {{ host }}.
      </p>
    </template>
    <template v-else>
      <p v-if="state.readToday.length > 0">Marked as read today: {{ state.readToday.join(', ') }}.</p>
      <p v-if="state.isFinished">You have marked every portion of this plan as read.</p>
      <section v-else-if="state.range" class="portion" aria-labelledby="portion">
        <h2 id="portion">Next: {{ state.next }}</h2>
        <p>{{ at(state.range.from) }} to {{ at(state.range.to) }}</p>
        <p v-if="state.place">
          <RouterLink :to="{ name: 'reader', params: { ...state.place } }">Continue at {{ at(state.place) }}</RouterLink>
        </p>
        <p>
          <RouterLink :to="startOf(state.range.from)">{{ state.place ? `Read ${state.next} from the beginning` : `Read ${state.next}` }}</RouterLink>
        </p>
        <button type="button" @click="change(markAsRead, `${state.next} was marked as read.`)">Mark as read</button>
      </section>
      <p role="status">{{ message }}</p>
      <p v-if="error" class="message" role="alert">{{ error }}</p>
      <progress :max="state.count" :value="state.read.length" aria-label="Progress"></progress>
      <p>
        {{ state.read.length }} of {{ state.count }} portions read.
        <template v-if="!state.isFinished">If you read one every day, the last day is {{ state.end }}.</template>
      </p>
      <details v-if="state.read.length > 0">
        <summary>What you have read</summary>
        <ul>
          <li v-for="item in state.read" :key="item.name">{{ item.name }}, {{ item.day }}</li>
        </ul>
      </details>
      <div class="choices">
        <button v-if="state.read.length > 0" type="button" @click="change(undoLast, 'The last mark was removed.')">
          Undo the last mark
        </button>
        <button v-if="!confirming" type="button" @click="confirming = true">Delete this plan</button>
      </div>
      <div v-if="confirming" class="message" role="alert">
        <p>Delete this plan and what you marked as read? You can then start another one, at any place.</p>
        <div class="choices">
          <button type="button" @click="confirming = false">Keep it</button>
          <button type="button" @click="end">Delete the plan</button>
        </div>
      </div>
    </template>
    <p v-if="!state" role="status">{{ message }}</p>
  </template>
</template>
