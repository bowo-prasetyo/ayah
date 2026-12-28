<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { RouterLink } from 'vue-router'
import { markAsRead, plan, undoLast } from '../stores/plan.ts'

/** Stands in the text at the end of a portion: the next one, or the one that was just read. */
defineProps<{ name: string; isRead: boolean }>()

const failed = ref(false)
const button = useTemplateRef('button')

async function change(make: typeof markAsRead) {
  failed.value = !make(plan.value!)
  await nextTick()
  button.value?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="plan-step" data-plan-step>
    <p role="status">{{ isRead ? `${name} is marked as read.` : `End of ${name} in your reading plan.` }}</p>
    <div class="choices">
      <button ref="button" type="button" @click="change(isRead ? undoLast : markAsRead)">{{ isRead ? 'Undo' : 'Mark as read' }}</button>
      <RouterLink to="/plan">Reading plan</RouterLink>
    </div>
    <p v-if="failed" role="alert">This could not be saved on this device. The storage may be full or blocked.</p>
  </div>
</template>
