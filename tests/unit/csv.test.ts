import { expect, it } from 'vitest'
import { writeCsv } from '../../src/services/csv.ts'

it('writes the table first, and the notes below it as comments', () => {
  const notice = '# PLEASE DO NOT CHANGE \n#\n\n#  Copyright'
  expect(writeCsv(['Word', 'Count'], [['من', 2], ['', 0]], ['Statistics', notice])).toBe(
    '\uFEFFWord,Count\r\nمن,2\r\n,0\r\n\r\n# Statistics\r\n# PLEASE DO NOT CHANGE \r\n#\r\n\r\n#  Copyright\r\n',
  )
})

it('puts cells in quotes that would otherwise be divided', () => {
  expect(writeCsv(['a,b', 'c'], [['say "x"', 1]], [])).toContain('"a,b",c\r\n"say ""x""",1\r\n')
})
