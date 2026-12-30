import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, relative } from 'node:path'
import { buildData, DATA_DIR } from './build.ts'
import { buildQuranEnc, INDONESIAN_DIR, JAPANESE_DIR } from './quranenc.ts'
import { buildThemes, THEMES_DIR } from './themes.ts'
import { buildTranslation, TRANSLATION_DIR } from './translation.ts'
import { buildWords, WORDS_DIR } from './words.ts'

/** With --check, reports differences instead of writing files. */
const check = process.argv.includes('--check')
const problems: string[] = []
let count = 0

async function update(root: string, files: Map<string, string>, directories: string[]) {
  const name = (path: string) => relative('public/data', join(root, path))
  count += files.size
  for (const [path, content] of files) {
    const target = join(root, path)
    if (check) {
      const current = await readFile(target, 'utf8').catch(() => undefined)
      if (current !== content) problems.push(`${name(path)} is ${current === undefined ? 'missing' : 'out of date'}`)
    } else {
      await mkdir(dirname(target), { recursive: true })
      await writeFile(target, content)
    }
  }
  for (const directory of directories) {
    for (const file of await readdir(join(root, directory)).catch(() => [])) {
      if (!files.has(`${directory}/${file}`)) problems.push(`${name(`${directory}/${file}`)} is not a generated file`)
    }
  }
}

await update(DATA_DIR, await buildData(), ['surahs', 'search'])
await update(TRANSLATION_DIR, await buildTranslation(), ['surahs'])
for (const directory of [INDONESIAN_DIR, JAPANESE_DIR]) await update(directory, await buildQuranEnc(directory), [])
await update(WORDS_DIR, await buildWords(), [])
await update(THEMES_DIR, await buildThemes(), [])

if (problems.length > 0) {
  console.error(problems.join('\n'))
  if (check) console.error('Run "npm run data:build" and review the changes.')
  process.exitCode = 1
} else {
  console.log(`${check ? 'Checked' : 'Generated'} ${count} files.`)
}
