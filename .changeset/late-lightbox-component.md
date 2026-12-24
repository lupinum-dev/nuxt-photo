---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix the first opened photo staying invisible when `lightbox.component` is an async component. The gallery now waits until the component has loaded before it opens the photo. An `open()` that still waits ends when the gallery unmounts.
