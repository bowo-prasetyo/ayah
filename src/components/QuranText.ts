import { h, type FunctionalComponent } from 'vue'
import { kasraRuns } from '../services/surah-text.ts'

/**
 * The Arabic text, unchanged. Only a few words get an element of their own, because the font must
 * place a kasra differently in them. An element never splits a word, so letters stay joined.
 */
const QuranText: FunctionalComponent<{ text: string }> = ({ text }) =>
  kasraRuns(text).map(({ text: run, besideTail }) => (besideTail ? h('span', { class: 'beside-tail' }, run) : run))

QuranText.props = ['text']

export default QuranText
