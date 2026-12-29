import { expect, it } from 'vitest'
import { countLetters, countModern, filterFrequencies, lettersIn } from '../../src/services/statistics.ts'

it('counts letters as they are written, without signs', () => {
  expect(lettersIn('أَإِآٱ ؤُئِىي ةءه')).toEqual([...'ااااويييةءه'])
  // Shadda, small alef, tatweel, small waw and yeh, and a pause sign.
  expect(lettersIn('رَّ\u0670\u0640\u0654\u06E5\u06E6 \u06D6')).toEqual(['ر'])
})

it('puts the most frequent first, and the others in the order of the text', () => {
  expect(countModern([['من في', 'ما'], ['في']])).toEqual([{ name: 'في', count: 2 }, { name: 'من', count: 1 }, { name: 'ما', count: 1 }])
  expect(countLetters([['بب', 'اب']])).toEqual([{ name: 'ب', count: 3 }, { name: 'ا', count: 1 }])
})

it('finds words by any of their letters', () => {
  const list = [{ name: 'ٱلرَّحْمَـٰنِ', count: 2 }, { name: 'أَحَد', count: 1 }]
  const find = (query: string) => filterFrequencies(list, query).map(({ count }) => count)
  expect(find('رحمن')).toEqual([2])
  expect(find('احد')).toEqual([1])
  expect(find(' ')).toEqual([2, 1])
  expect(find('كتب')).toEqual([])
})
