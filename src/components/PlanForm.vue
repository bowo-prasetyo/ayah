<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { isChoice, lastDay, portionCount, portionName, UNITS, type PlanChoice, type Unit } from '../services/plan.ts'
import { startPlan } from '../stores/plan.ts'

const emit = defineEmits<{ started: [] }>()

const names: Record<Unit, string> = { juz: 'juz', hizb: 'hizb', page: 'pages', surah: 'surahs' }
const single: Record<Unit, string> = { juz: 'juz', hizb: 'hizb', page: 'page', surah: 'surah' }
/** About one juz a day, except for surahs, which differ in length. */
const usual: Record<Unit, number> = { juz: 1, hizb: 2, page: 20, surah: 1 }

const unit = ref<Unit>('juz')
/** Number fields give an empty text while they are empty. */
const amount = ref<number | ''>(1)
const first = ref<number | ''>(1)
const failed = ref(false)

watch(unit, (value) => {
  amount.value = usual[value]
  first.value = 1
})

const choice = computed(() => {
  const value = { unit: unit.value, amount: amount.value, first: first.value }
  return isChoice(value) ? (value as PlanChoice) : null
})
const effect = computed(() => {
  if (!choice.value) return ''
  const count = portionCount(choice.value)
  const end = lastDay(choice.value, [], new Date()).toLocaleDateString('en', { dateStyle: 'long' })
  return `${count} ${count === 1 ? 'day' : 'days'}, beginning with ${portionName(choice.value, 0)}. If you start today and read every day, the last day is ${end}.`
})

function start() {
  if (!choice.value) return
  failed.value = !startPlan(choice.value)
  if (!failed.value) emit('started')
}
</script>

<template>
  <form class="plan-form" @submit.prevent="start">
    <div class="fields">
      <label>
        <span>Every day</span>
        <input v-model.number="amount" type="number" inputmode="numeric" required min="1" :max="UNITS[unit]" />
      </label>
      <label>
        <span>Of what</span>
        <select v-model="unit">
          <option v-for="(name, key) in names" :key="key" :value="key">{{ name }}</option>
        </select>
      </label>
      <label>
        <span>Start at {{ single[unit] }}</span>
        <input v-model.number="first" type="number" inputmode="numeric" required min="1" :max="UNITS[unit]" />
      </label>
    </div>
    <p role="status">{{ effect || `Choose numbers from 1 to ${UNITS[unit]}.` }}</p>
    <button type="submit">Start this plan</button>
    <p v-if="failed" class="message" role="alert">The plan cannot be saved on this device. The storage may be full or blocked.</p>
  </form>
</template>
