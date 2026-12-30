import { shallowRef } from 'vue'
import type { SharedCollection } from '../services/sharing.ts'

/** A collection from a file, until it is added. One from a link is in the address instead. */
export const opened = shallowRef<SharedCollection | null>(null)
