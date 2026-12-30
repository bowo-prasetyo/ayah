import { writeCsv, type Cell } from './csv.ts'
import { loadDivisions, loadMetadata, loadSearchText, loadSurah, loadWords } from './quran-data.ts'

export type StatisticsList = 'surahs' | 'juz' | 'roots' | 'forms' | 'written' | 'modern' | 'letters'

type Source = 'uthmani' | 'modern' | 'words' | 'metadata' | 'divisions'
/** The complete copyright notices, as their terms ask for in files that are derived from the texts. */
const NOTICES: Record<Source, () => Promise<{ notice: string }>> = {
  uthmani: () => loadSurah(1),
  modern: loadSearchText,
  words: loadWords,
  metadata: loadMetadata,
  divisions: loadDivisions,
}

const WORDS = 'Words are divided as in the Quranic Arabic Corpus: a joined particle, article or pronoun is part of a word.'
const LETTERS =
  'Letters are counted as they are written. All forms of alef are one letter, and ى is counted as ي. A hamza is counted only where it stands alone. Vowel signs and small letters are not counted.'
const BASMALAH = 'The basmalah is counted in 1:1 and 27:30, but not where it stands above a surah without a number.'

/** What a file contains, how it was counted, and from what. Shorter than on the page, and without its links. */
const ABOUT: Record<StatisticsList, { columns: string[]; rules: string[]; sources: Source[] }> = {
  surahs: {
    columns: ['Number', 'Surah', 'Revelation', 'Ayahs', 'Words', 'Letters'],
    rules: [WORDS, LETTERS, BASMALAH, 'Meccan or Medinan as classified by the Tanzil Project. Scholars differ on some surahs.'],
    sources: ['uthmani', 'words', 'metadata'],
  },
  juz: {
    columns: ['Juz', 'First surah', 'First ayah', 'Ayahs', 'Words', 'Letters'],
    rules: [WORDS, LETTERS, BASMALAH, 'The first ayah of a juz can differ between printed editions.'],
    sources: ['uthmani', 'words', 'divisions'],
  },
  roots: {
    columns: ['Root', 'Count'],
    rules: ['Count: the words that have this root in the Quranic Arabic Corpus. A word with two roots is counted for both.'],
    sources: ['words'],
  },
  forms: {
    columns: ['Dictionary form', 'Root', 'Count'],
    rules: [
      'Count: the words that have this dictionary form (lemma) in the Quranic Arabic Corpus.',
      'Root is empty if the words have no root or not all the same one.',
    ],
    sources: ['words'],
  },
  written: {
    columns: ['Word', 'Count'],
    rules: ['Words are the same only if all their letters and signs are the same. Pause signs are not part of a word.', WORDS, BASMALAH],
    sources: ['uthmani', 'words'],
  },
  modern: {
    columns: ['Word', 'Count'],
    rules: ['Words are divided at the spaces of this spelling, which has no vowel signs.', BASMALAH],
    sources: ['modern'],
  },
  letters: { columns: ['Letter', 'Count'], rules: [LETTERS, BASMALAH], sources: ['uthmani'] },
}

/** `whole` is the number in which the shares on the page are counted. There is no date, so that a version always makes the same file. */
export async function writeStatistics(list: StatisticsList, title: string, rows: Cell[][], whole: string, version: string) {
  const { columns, rules, sources } = ABOUT[list]
  const notices = await Promise.all(sources.map(async (source) => (await NOTICES[source]()).notice))
  return writeCsv(columns, rows, [
    `Statistics of the Qur'an: ${title}`,
    `Counted by Ayah ${version}: https://bowo-prasetyo.github.io/ayah/#/statistics?show=${list}`,
    whole,
    ...rules,
    'All rules: https://github.com/bowo-prasetyo/ayah/blob/main/docs/design/SOFTWARE_DESIGN.md#47-quran-statistics',
    'Counted from these sources. Their terms apply to this file:',
    ...(sources.includes('words') ? ['The Quranic Arabic Corpus is for research and non-commercial use: https://corpus.quran.com/faq.jsp'] : []),
    ...notices.flatMap((notice) => ['', notice]),
  ])
}
