import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { buildData, DATA_DIR } from './build.ts'

/** With --check, reports differences instead of writing files. */
const check = process.argv.includes('--check')
const files = await buildData()
const problems: string[] = []

for (const [path, content] of files) {
  const target = join(DATA_DIR, path)
  if (check) {
    const current = await readFile(target, 'utf8').catch(() => undefined)
    if (current !== content) problems.push(`${path} is ${current === undefined ? 'missing' : 'out of date'}`)
  } else {
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, content)
  }
}

for (const directory of ['surahs', 'search']) {
  for (const name of await readdir(join(DATA_DIR, directory)).catch(() => [])) {
    if (!files.has(`${directory}/${name}`)) problems.push(`${directory}/${name} is not a generated file`)
  }
}

if (problems.length > 0) {
  console.error(problems.join('\n'))
  if (check) console.error('Run "npm run data:build" and review the changes.')
  process.exitCode = 1
} else {
  console.log(`${check ? 'Checked' : 'Generated'} ${files.size} files.`)
}
