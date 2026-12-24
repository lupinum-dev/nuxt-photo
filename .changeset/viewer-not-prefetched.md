---
'@lupinum/nuxt-photo': patch
---

Fix pages with photos downloading the lightbox code at once in apps that keep their pages in the project root instead of `app/`. Nuxt added a prefetch hint for it, also for visitors who save data. The code now loads when a visitor is about to open a photo, or when the browser is idle.
