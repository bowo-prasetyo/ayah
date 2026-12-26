import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'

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

export default defineConfig({
  // Relative, so that the same build works on a custom domain and below a path.
  base: './',
  plugins: [vue(), contentSecurityPolicy],
  build: { license: { fileName: 'licenses.md' } },
})
