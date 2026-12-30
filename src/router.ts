import { createRouter, createWebHashHistory } from 'vue-router'
import AboutAyah from './views/AboutAyah.vue'
import HistoryView from './views/HistoryView.vue'
import JournalView from './views/JournalView.vue'
import JuzList from './views/JuzList.vue'
import MemorizeView from './views/MemorizeView.vue'
import NotebookView from './views/NotebookView.vue'
import NotFound from './views/NotFound.vue'
import OfflineView from './views/OfflineView.vue'
import PlanView from './views/PlanView.vue'
import PracticeView from './views/PracticeView.vue'
import RootsView from './views/RootsView.vue'
import RootView from './views/RootView.vue'
import SearchView from './views/SearchView.vue'
import SharedView from './views/SharedView.vue'
import StatisticsView from './views/StatisticsView.vue'
import SurahList from './views/SurahList.vue'
import SurahReader from './views/SurahReader.vue'
import ThemesView from './views/ThemesView.vue'
import ThemeView from './views/ThemeView.vue'
import WordsView from './views/WordsView.vue'

export const router = createRouter({
  // Hash addresses work offline and on static hosting without server rules.
  history: createWebHashHistory(),
  // Not loaded on demand: after an update, an open tab could no longer find the files of its version.
  routes: [
    { path: '/', name: 'surahs', component: SurahList },
    { path: '/juz', name: 'juz', component: JuzList },
    {
      path: '/:surah(\\d+)/:ayah(\\d+)?',
      name: 'reader',
      component: SurahReader,
      props: ({ params }) => ({ surah: Number(params.surah), ayah: params.ayah ? Number(params.ayah) : null }),
    },
    {
      path: '/search',
      name: 'search',
      component: SearchView,
      // An address can repeat a parameter. Only its first value counts.
      props: ({ query }) => ({ query: [query.q].flat()[0] ?? '', within: [query.in].flat()[0] ?? '' }),
    },
    {
      path: '/memorize',
      name: 'memorize',
      component: MemorizeView,
      props: ({ query }) => ({ surah: Number([query.surah].flat()[0]) || 1, ayah: Number([query.ayah].flat()[0]) || 1 }),
    },
    {
      path: '/memorize/:surah(\\d+)/:from(\\d+)/:to(\\d+)',
      name: 'practice',
      component: PracticeView,
      props: ({ params }) => ({ surah: Number(params.surah), from: Number(params.from), to: Number(params.to) }),
    },
    {
      path: '/words/:surah(\\d+)/:ayah(\\d+)/:word(\\d+)?',
      name: 'words',
      component: WordsView,
      props: ({ params }) => ({ surah: Number(params.surah), ayah: Number(params.ayah), word: params.word ? Number(params.word) : null }),
    },
    { path: '/offline', name: 'offline', component: OfflineView },
    { path: '/roots', name: 'roots', component: RootsView },
    {
      path: '/root/:root',
      name: 'root',
      component: RootView,
      props: ({ params, query }) => ({ root: String(params.root), form: [query.form].flat()[0] ?? '' }),
    },
    { path: '/themes', name: 'themes', component: ThemesView },
    {
      path: '/themes/:part/:id',
      name: 'theme',
      component: ThemeView,
      props: ({ params }) => ({ part: String(params.part), id: String(params.id) }),
    },
    {
      path: '/statistics',
      name: 'statistics',
      component: StatisticsView,
      props: ({ query }) => ({ show: [query.show].flat()[0] ?? '', by: [query.by].flat()[0] ?? '', order: [query.order].flat()[0] ?? '' }),
    },
    { path: '/plan', name: 'plan', component: PlanView },
    { path: '/history', name: 'history', component: HistoryView },
    { path: '/notebook', name: 'notebook', component: NotebookView, props: ({ query }) => ({ collection: [query.in].flat()[0] ?? '' }) },
    {
      path: '/shared',
      name: 'shared',
      component: SharedView,
      props: ({ query }) => ({ name: [query.name].flat()[0] ?? '', ayahs: [query.ayahs].flat()[0] ?? '' }),
    },
    { path: '/journal', name: 'journal', component: JournalView },
    { path: '/about', name: 'about', component: AboutAyah },
    { path: '/:path(.*)*', name: 'not-found', component: NotFound },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    // The reader scrolls to the ayah itself, once the text has loaded.
    if (to.name === 'reader' && to.params.ayah) return false
    // Another list, or another order, appears in the same place.
    if (to.name === 'statistics' && from.name === 'statistics') return false
    // Choosing a word does not move the text.
    const isSameAyah = to.name === 'words' && from.name === 'words' && to.params.surah === from.params.surah && to.params.ayah === from.params.ayah
    return isSameAyah ? false : { top: 0 }
  },
})
