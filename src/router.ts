import { createRouter, createWebHashHistory } from 'vue-router'
import SurahList from './views/SurahList.vue'

export const router = createRouter({
  // Hash addresses work offline and on static hosting without server rules.
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'surahs', component: SurahList },
    {
      path: '/:surah(\\d+)/:ayah(\\d+)?',
      name: 'reader',
      component: () => import('./views/SurahReader.vue'),
      props: ({ params }) => ({ surah: Number(params.surah), ayah: params.ayah ? Number(params.ayah) : null }),
    },
    { path: '/about', name: 'about', component: () => import('./views/AboutText.vue') },
    { path: '/:path(.*)*', name: 'not-found', component: () => import('./views/NotFound.vue') },
  ],
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) return savedPosition
    // The reader scrolls to the ayah itself, once the text has loaded.
    return to.params.ayah ? false : { top: 0 }
  },
})
