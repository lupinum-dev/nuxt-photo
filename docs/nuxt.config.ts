import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import { exampleSources } from './example-sources'
import ginko from './ginko.config'

export default defineNuxtConfig({
  extends: ['@lupinum/ginko-docs'],
  modules: ['@lupinum/ginko/nuxt', '@nuxt/image', '@lupinum/nuxt-photo'],
  css: ['~/assets/css/main.css'],
  ginko,
  nuxtPhoto: { css: 'all' },
  vite: { plugins: [exampleSources(), tailwindcss()] },
  // Previews and local builds are not counted.
  runtimeConfig: {
    public: {
      plausibleScriptId: process.env.VERCEL_ENV === 'production' ? 'AdOTbq5X_7FOIbPeaHoma' : '',
    },
  },
  // The MCP server's address before Ginko 0.19. 308 keeps the POST request a POST.
  routeRules: { '/mcp': { redirect: { to: '/__ginko/docs-mcp', statusCode: 308 } } },
  nitro: {
    // The agent Markdown plugin writes each example's source into the page.
    virtual: {
      '#docs/example-sources': () => {
        const directory = fileURLToPath(new URL('./app/examples', import.meta.url))
        const sources = Object.fromEntries(
          readdirSync(directory)
            .filter((file) => file.endsWith('.vue'))
            .map((file) => [file, readFileSync(join(directory, file), 'utf8').trimEnd()]),
        )
        return `export default ${JSON.stringify(sources)}`
      },
    },
  },
  app: {
    head: {
      // Search engines may show a large preview image.
      meta: [{ name: 'robots', content: 'max-image-preview:large' }],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/png', sizes: '96x96', href: '/favicon-96x96.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
      ],
    },
  },
  compatibilityDate: '2026-12-01',
})
