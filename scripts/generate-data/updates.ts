import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { QURANENC_DIR } from './quranenc.ts'

/** QuranEnc allows republishing its translations on the condition that they are updated to the latest version. */
const { version } = JSON.parse(await readFile(join(QURANENC_DIR, 'manifest.json'), 'utf8')) as { version: string }
const response = await fetch('https://quranenc.com/api/v1/translations/list/id')
if (!response.ok) throw new Error(`QuranEnc answered ${response.status}`)
const { translations } = (await response.json()) as { translations: { key: string; version: string }[] }
const latest = translations.find(({ key }) => key === 'indonesian_affairs')?.version
if (latest === version) console.log(`The Indonesian translation is up to date (${version}).`)
else {
  console.error(`The Indonesian translation has version ${version}, but QuranEnc now has ${latest ?? 'none'}.`)
  process.exitCode = 1
}
