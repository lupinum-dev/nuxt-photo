---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix an app-wide or per-gallery lightbox component that cannot load, for example while offline: the built-in lightbox opens instead of an empty one that locks the page. After a failed download of the lightbox code, the next open tries again. A deep link with an async component now waits for that component; before, the page was locked behind an invisible lightbox.
