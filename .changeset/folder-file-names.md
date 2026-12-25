---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix `usePhotoFolder` for two kinds of files. A folder with `lake.jpg` and `lake.webp` stopped the page with a `duplicate-id` error; the second file now has the id `lake.webp`. The address of a photo with `#` or `?` in its file name was wrong; it now loads in development and from hosts that serve `public/` as files. The Node server of Nuxt itself cannot serve such names in production.
