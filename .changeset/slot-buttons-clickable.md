---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix your own buttons in the lightbox slots `actions` and `counter`: they react to mouse clicks again. Before, a click went through to the photo and closed the lightbox. The same applies to your own buttons in the `controls` slot of `PhotoCarousel`.
