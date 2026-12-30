<script setup lang="ts">
import { nextTick, useTemplateRef } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import BrandLogo from './components/BrandLogo.vue'
import DisplaySettings from './components/DisplaySettings.vue'
import OfflineStatus from './components/OfflineStatus.vue'
import UpdateNotice from './components/UpdateNotice.vue'

const route = useRoute()
const main = useTemplateRef('main')

// Screen readers do not notice a change of view, so focus moves to the new content.
useRouter().afterEach(async (to, from) => {
  const sameView = to.name === from.name && to.params.surah === from.params.surah && to.params.root === from.params.root && to.params.part === from.params.part && to.params.id === from.params.id
  if (from.matched.length === 0 || sameView) return
  await nextTick()
  main.value?.focus({ preventScroll: true })
})
</script>

<template>
  <!-- A button, because the address after "#" belongs to the router. -->
  <button class="skip" type="button" @click="main?.focus()">Skip to content</button>
  <header class="site-header">
    <div class="bar">
      <RouterLink class="brand" to="/"><BrandLogo /></RouterLink>
      <nav aria-label="Main">
        <RouterLink to="/">Surahs</RouterLink>
        <RouterLink to="/search">Search</RouterLink>
        <RouterLink to="/notebook" :class="{ 'router-link-exact-active': route.name === 'journal' }">Notes</RouterLink>
        <RouterLink class="nav-about" to="/about">About</RouterLink>
      </nav>
      <DisplaySettings />
    </div>
  </header>
  <main ref="main" tabindex="-1">
    <RouterView v-slot="{ Component }">
      <KeepAlive :include="['SearchView', 'RootView', 'ThemeView', 'SharedView', 'StatisticsView']"><component :is="Component" /></KeepAlive>
    </RouterView>
  </main>
  <footer class="site-footer">
    Qur'an text from the <a href="https://tanzil.net/">Tanzil Project</a>, in the transmission of Hafs 'an Asim.
    <RouterLink to="/about">About Ayah and the text</RouterLink>
    <OfflineStatus />
  </footer>
  <UpdateNotice />
</template>
