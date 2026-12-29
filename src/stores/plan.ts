import { shallowRef, watch } from 'vue'
import { dayOf } from '../services/history.ts'
import { divisionsFrom } from '../services/parts.ts'
import { isInside, parsePlan, portionCount, portionRange, startsOf, type Plan, type PlanChoice } from '../services/plan.ts'
import { loadDivisions, loadMetadata, loadPages } from '../services/quran-data.ts'
import type { AyahRef } from '../types/quran.ts'
import { position } from './preferences.ts'

const KEY = 'ayah:plan'

// Read again before every change, so that two tabs do not overwrite each other.
export function readPlan(): Plan | null {
  try {
    return parsePlan(localStorage.getItem(KEY))
  } catch {
    return null
  }
}

/** Null if the reader has no plan. */
export const plan = shallowRef(readPlan())

window.addEventListener('storage', ({ key }) => {
  // The key is null when everything is deleted.
  if (key === KEY || key === null) plan.value = readPlan()
})

/** Returns whether it was saved. Storage can be blocked or full. */
function save(value: Plan): boolean {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    return false
  }
  plan.value = value
  return true
}

/** For an import. */
export function replacePlan(value: Plan | null): boolean {
  if (value) return save(value)
  endPlan()
  return plan.value === null
}

export const startPlan = ({ unit, amount, first }: PlanChoice) =>
  save({ id: crypto.randomUUID(), unit, amount, first, days: [], place: null })

export function endPlan() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    // Blocked storage has no plan.
  }
  plan.value = readPlan()
}

/** Changes the plan that is on screen. If another tab has changed it, that is shown instead. */
function change({ id, days }: Plan, make: (saved: Plan) => Plan): boolean {
  const saved = readPlan()
  if (saved?.id === id && saved.days.length === days.length) return save(make(saved))
  plan.value = saved
  return true
}

export const markAsRead = (shown: Plan) =>
  change(shown, (saved) =>
    saved.days.length < portionCount(saved) ? { ...saved, days: [...saved.days, dayOf(new Date())], place: null } : saved,
  )
export const undoLast = (shown: Plan) => change(shown, (saved) => ({ ...saved, days: saved.days.slice(0, -1), place: null }))

/** Remembers the place in the next portion, also when the reader opens other places in between. */
async function rememberPlace(place: AyahRef | null) {
  const before = plan.value
  if (!before || before.days.length >= portionCount(before)) return
  if (place) {
    const [{ surahs }, pages, divisions] = await Promise.all([loadMetadata(), loadPages(), loadDivisions()])
    const starts = startsOf(before.unit, surahs, pages.starts, divisionsFrom(divisions.quarters))!
    if (!isInside(portionRange(before, before.days.length, starts, surahs), place)) return
  }
  change(before, (saved) => ({ ...saved, place }))
}
watch(position, (place) => {
  // Without the data, for example offline before it was saved, the portion opens at its beginning.
  rememberPlace(place).catch(() => {})
})
