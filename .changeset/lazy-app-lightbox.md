---
'@lupinum/vue-photo': minor
'@lupinum/nuxt-photo': minor
---

Change `nuxtPhoto.lightbox.component` to load together with the lightbox code instead of on every page. A `defineAsyncComponent` wrapper around your component is no longer needed; existing wrappers still work.
