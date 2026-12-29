import type { AyahRef } from '../types/quran.ts'

export const THEMES = ['device', 'light', 'dark'] as const
export const LINE_SPACINGS = ['normal', 'wide', 'wider'] as const
/** None by default: a translation is an interpretation that the reader chooses. The other values are names of folders with data. */
export const TRANSLATIONS = ['none', 'pickthall-1930', 'quranenc-indonesian-affairs', 'quranenc-saeed-sato'] as const
/** Percent of the standard size of the Arabic text. */
export const TEXT_SIZE = { min: 80, max: 200, step: 10 } as const

export interface Preferences {
  theme: (typeof THEMES)[number]
  textSize: number
  lineSpacing: (typeof LINE_SPACINGS)[number]
  translation: (typeof TRANSLATIONS)[number]
}

export const DEFAULTS: Readonly<Preferences> = {
  theme: 'device',
  textSize: 100,
  lineSpacing: 'normal',
  translation: 'none',
}

const parse = (stored: string | null): Record<string, unknown> => {
  try {
    const value: unknown = JSON.parse(stored ?? '')
    return typeof value === 'object' && value !== null ? { ...value } : {}
  } catch {
    return {}
  }
}

const oneOf = <T>(allowed: readonly T[], value: unknown, fallback: T) => allowed.find((item) => item === value) ?? fallback

/** Reads stored preferences. Anything missing or invalid gets its default. */
export function parsePreferences(stored: string | null): Preferences {
  const { theme, textSize, lineSpacing, translation } = parse(stored)
  const validSize = Number.isInteger(textSize) && Number(textSize) >= TEXT_SIZE.min && Number(textSize) <= TEXT_SIZE.max
  return {
    theme: oneOf(THEMES, theme, DEFAULTS.theme),
    textSize: validSize ? Number(textSize) : DEFAULTS.textSize,
    lineSpacing: oneOf(LINE_SPACINGS, lineSpacing, DEFAULTS.lineSpacing),
    translation: oneOf(TRANSLATIONS, translation, DEFAULTS.translation),
  }
}

/** Reads the stored reading position, or null. Whether the ayah exists is checked against the metadata. */
export function parsePosition(stored: string | null): AyahRef | null {
  const { surah, ayah } = parse(stored)
  if (!Number.isInteger(surah) || !Number.isInteger(ayah)) return null
  return { surah: Number(surah), ayah: Number(ayah) }
}
