import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import packageInfo from './package.json' with { type: 'json' }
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

/** The Qur'an text, and the translations that the reader can show. */
const SURAH_FOLDERS = ['data/quran/surahs/', 'data/translations/en/pickthall-1930/surahs/']

/**
 * Adds one file with all surahs and their translations, each exactly as in its own file, so that saving them for offline
 * reading takes one request instead of hundreds. The name contains a hash of the content: a service
 * worker can never get the text of another version.
 */
const combinedSurahs: Plugin = {
  name: 'combined-surahs',
  apply: 'build',
  generateBundle() {
    const contents = SURAH_FOLDERS.flatMap((folder) =>
      readdirSync(`public/${folder}`)
        .sort()
        .map((name) => [folder + name, readFileSync(`public/${folder}${name}`, 'utf8')]),
    )
    this.emitFile({ type: 'asset', name: 'surahs.json', source: JSON.stringify(Object.fromEntries(contents)) })
  },
}

const offline = VitePWA({
  // src/services/offline.ts registers the service worker and lets the reader load new versions.
  injectRegister: false,
  registerType: 'prompt',
  includeManifestIcons: false,
  strategies: 'injectManifest',
  srcDir: 'src',
  filename: 'sw.ts',
  injectManifest: {
    // Everything the reader needs. Not the original datasets.
    globPatterns: [
      'index.html',
      'favicon.ico',
      'assets/*',
      'fonts/**/*',
      'icons/*',
      '*license*',
      'data/quran/metadata.json',
      'data/quran/pages.json',
      'data/quran/divisions.json',
      'data/quran/search/simple-clean.json',
      'data/translations/id/quranenc-indonesian-affairs/translation.json',
      'data/translations/ja/quranenc-saeed-sato/translation.json',
      'data/words/words.json',
      'data/themes/pickthall-1930-index/index.json',
      'data/words/LICENSE.txt',
      ...SURAH_FOLDERS.map((folder) => `${folder}*.json`),
    ],
    // The file with all surahs is larger than the usual limit. It is not saved itself, see src/sw.ts.
    maximumFileSizeToCacheInBytes: 4_000_000,
    dontCacheBustURLsMatching: /^assets\//,
    // With these, a service worker never saves a file of another version, see src/sw.ts.
    manifestTransforms: [
      (entries) => ({
        manifest: entries.map((entry) => {
          const hash = createHash('sha256').update(readFileSync(`dist/${entry.url}`)).digest('base64')
          return { ...entry, integrity: `sha256-${hash}` }
        }),
      }),
    ],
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
  plugins: [vue(), contentSecurityPolicy, waitForTheme, combinedSurahs, offline],
  define: { 'import.meta.env.APP_VERSION': JSON.stringify(packageInfo.version) },
  build: { license: { fileName: 'licenses.md' } },
})
