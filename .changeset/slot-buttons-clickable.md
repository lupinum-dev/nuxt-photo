---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix your own buttons in the lightbox slots `actions` and `counter`: they react to mouse clicks again. Before, a click went through to the photo and closed the lightbox. The same applies to your own buttons in the `controls` slot of `PhotoCarousel`.

If one of your elements directly in these slots must let clicks through, a Tailwind 4 class now needs the important form, `pointer-events-none!`, because the styles of the viewer are not in a cascade layer.
