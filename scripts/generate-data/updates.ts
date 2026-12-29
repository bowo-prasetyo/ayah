import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { INDONESIAN_DIR, JAPANESE_DIR } from './quranenc.ts'

/** QuranEnc allows republishing its translations on the condition that they are updated to the latest version. */
for (const directory of [INDONESIAN_DIR, JAPANESE_DIR]) {
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8')) as Record<string, string>
  const response = await fetch(`https://quranenc.com/api/v1/translations/list/${manifest.language}`)
  if (!response.ok) throw new Error(`QuranEnc answered ${response.status}`)
  const { translations } = (await response.json()) as { translations: { key: string; version: string }[] }
  const latest = translations.find(({ key }) => key === manifest.provider_key)?.version
  if (latest === manifest.version) console.log(`${manifest.title}: up to date (${latest}).`)
  else {
    console.error(`${manifest.title}: Ayah has version ${manifest.version}, but QuranEnc now has ${latest ?? 'none'}.`)
    process.exitCode = 1
  }
}
