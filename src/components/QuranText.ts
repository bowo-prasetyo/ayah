import { h, type FunctionalComponent } from 'vue'
import { textRuns } from '../services/surah-text.ts'

/**
 * The Arabic text, unchanged. Some words get an element of their own: to keep a pause sign on the line of its
 * word, or because the font must place a kasra differently. An element never splits a word, so letters stay joined.
 */
const QuranText: FunctionalComponent<{ text: string }> = ({ text }) =>
  textRuns(text).map(({ text: run, besideTail, together }) =>
    besideTail || together ? h('span', { class: { 'beside-tail': besideTail, together } }, run) : run,
  )

QuranText.props = ['text']

export default QuranText
