---
'@lupinum/nuxt-photo': patch
---

Change the preload hint of the first photo to a server-only plugin. With Nuxt 4.7, a page that does not set its own title or meta tags in the browser loads about 6 kB less JavaScript. The hint itself stays the same.
