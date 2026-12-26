import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { COLORS } from './src/brand.ts'

/**
 * GitHub Pages cannot send response headers, so the policy is a <meta> element. It is added
 * only to the build, because the development server needs inline scripts.
 */
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "default-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
}

/** Waits with drawing until the script has set the reader's theme, so that no other theme flashes up. */
const waitForTheme: Plugin = {
  name: 'wait-for-theme',
  apply: 'build',
  transformIndexHtml: {
    order: 'post',
    handler: (html) => html.replace('<script type="module"', '<script type="module" blocking="render"'),
  },
}

const offline = VitePWA({
  // src/services/offline.ts registers the service worker and lets the reader load new versions.
  injectRegister: false,
  registerType: 'prompt',
  includeManifestIcons: false,
  workbox: {
    cacheId: 'ayah',
    // Everything the reader needs. Not the original datasets, nor the search data that is not used yet.
    globPatterns: [
      'index.html',
      'favicon.ico',
      'assets/*',
      'fonts/**/*',
      'icons/*',
      '*license*',
      'data/quran/metadata.json',
      'data/quran/surahs/*.json',
    ],
    dontCacheBustURLsMatching: /^assets\//,
    ignoreURLParametersMatching: [/.*/],
    navigateFallback: null,
    // The first visit can go offline at once, without a reload.
    clientsClaim: true,
    cleanupOutdatedCaches: true,
    inlineWorkboxRuntime: true,
  },
  manifest: {
    name: "Ayah: read the Qur'an",
    short_name: 'Ayah',
    description: "Read the Qur'an in a free, open-source reader without accounts, ads or tracking.",
    lang: 'en',
    start_url: './',
    scope: './',
    display: 'standalone',
    theme_color: COLORS.indigo,
    background_color: COLORS.paper,
    icons: [
      { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
})

export default defineConfig({
  // Relative, so that the same build works on a custom domain and below a path.
  base: './',
  plugins: [vue(), contentSecurityPolicy, waitForTheme, offline],
  build: { license: { fileName: 'licenses.md' } },
})
