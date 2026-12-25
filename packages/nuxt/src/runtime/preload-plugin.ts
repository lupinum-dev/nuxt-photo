import type { NuxtApp } from '#app'
import { installImagePreload } from '@lupinum/vue-photo/internal'
import { defineNuxtPlugin, useHead } from '#imports'

/**
 * Server only, as its own plugin: Nuxt loads its head code in the browser only for a page that
 * uses it, and an import from a plugin that also runs there would put it on every page.
 */
export default defineNuxtPlugin({
  name: 'nuxt-photo:preload',
  setup(nuxtApp: NuxtApp) {
    const preloaded = new Set<string>()
    // Generated .mjs templates do not retain contextual callback types in consumer apps.
    installImagePreload(
      nuxtApp.vueApp,
      ({ src, srcset, sizes }: { src: string; srcset?: string; sizes: string }) => {
        const key = srcset ?? src
        if (preloaded.has(key) || preloaded.size >= 6) return
        preloaded.add(key)
        useHead({
          link: [
            {
              rel: 'preload',
              as: 'image',
              imagesrcset: srcset,
              imagesizes: sizes,
              href: srcset ? undefined : src,
              fetchpriority: 'high',
              key,
            },
          ],
        })
      },
    )
  },
})
