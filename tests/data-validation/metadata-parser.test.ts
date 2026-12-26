import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DATA_DIR } from '../../scripts/generate-data/build.ts'
import { parseTanzilMetadata } from '../../scripts/generate-data/parse.ts'

const source = readFileSync(join(DATA_DIR, 'source/tanzil-quran-data.xml'), 'utf8')
const PAGE_2 = '<page index="2" sura="2" aya="1" />'

/** Changes the original file in one place. */
const change = (from: string, to: string) => {
  expect(source.split(from)).toHaveLength(2)
  return source.replace(from, to)
}
const page2 = (to: string) => change(PAGE_2, to)

describe('metadata parser', () => {
  it('accepts the original file', () => {
    expect(parseTanzilMetadata(source).pages[1]).toEqual({ surah: 2, ayah: 1 })
  })

  it.each([
    ['a duplicate attribute', () => page2('<page index="2" sura="2" aya="1" aya="5" />'), /duplicate attribute "aya"/],
    ['a duplicate index', () => page2('<page index="9" index="2" sura="2" aya="1" />'), /duplicate attribute "index"/],
    ['an unexpected attribute', () => page2('<page index="2" sura="2" aya="1" line="1" />'), /unexpected attribute "line"/],
    ['a missing attribute', () => page2('<page index="2" sura="2" />'), /"aya" is missing/],
    ['an empty attribute', () => page2('<page index="2" sura="2" aya="" />'), /"aya" is missing/],
    ['a number in another notation', () => page2('<page index="2" sura="2" aya="1e0" />'), /"aya" is not an integer/],
    ['single quotes', () => page2(`<page index="2" sura="2" aya='1' />`), /unexpected content/],
    ['an entity', () => page2('<page index="2" sura="2" aya="&#49;" />'), /unexpected content/],
    ['a comment', () => page2(`${PAGE_2}<!-- ${PAGE_2} -->`), /unexpected content/],
    ['text between elements', () => page2(`${PAGE_2} text`), /unexpected content/],
    ['a missing element', () => page2(''), /expected 604 <page> elements, found 603/],
    ['an extra element', () => page2(`${PAGE_2}${PAGE_2}`), /expected 604 <page> elements, found 605/],
    ['elements out of order', () => page2('<page index="3" sura="2" aya="1" />'), /<page> 2 is out of order/],
    ['an element in the wrong section', () => page2('<juz index="2" sura="2" aya="1" />'), /misplaced <juz>/],
    ['an unknown element', () => page2('<line index="2" />'), /misplaced <line>/],
    ['an element that is not closed', () => page2('<page index="2" sura="2" aya="1">'), /misplaced <page>/],
    ['a repeated section', () => change('</pages>', '</pages><pages></pages>'), /misplaced <pages>/],
    ['a missing section', () => source.replace(/<sajdas>.*<\/sajdas>/s, ''), /expected 15 <sajda> elements, found 0/],
    ['a truncated file', () => source.slice(0, source.indexOf('</quran>')), /incomplete/],
    ['content after the end', () => `${source}<quran>`, /misplaced <quran>/],
    ['an unknown classification', () => source.replace('type="obligatory"', 'type="optional"'), /unexpected value "optional"/],
    ['ayah counts that do not add up', () => change('index="1" ayas="7"', 'index="1" ayas="8"'), /Surah 2: "start"/],
  ])('rejects %s', (_, xml, message) => {
    expect(() => parseTanzilMetadata(xml())).toThrow(message)
  })
})
