import { readFileSync } from 'node:fs'
import { join } from 'node:path'

/** Tanzil's original file by surah, read without the generator or the app's own code. */
export const original = new Map<number, string[]>()

const file = join(import.meta.dirname, '../../public/data/quran/source/tanzil-uthmani.txt')
for (const line of readFileSync(file, 'utf8').split('\n')) {
  const [surah, , text] = line.split('|')
  if (!text) continue
  original.set(Number(surah), [...(original.get(Number(surah)) ?? []), text])
}
