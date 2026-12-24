---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix keyboard and screen reader gaps in `Photo` and the lightbox, and let Nuxt apps install patched Nuxt packages.

`ArrowUp` and `ArrowDown` pan a zoomed photo, as `ArrowLeft` and `ArrowRight` already did. A `Photo` that opens a lightbox now has a real button inside its figure instead of `role="button"` on the figure, so screen readers also read the caption. `aria-*` attributes, `tabindex` and focus listeners that you pass to `Photo` go to that button. Layout and class names stay the same, and the focus ring now shows inside the photo's edge. If your CSS styles `.np-photo:focus-visible`, use `.np-photo:has(:focus-visible)`.

The Nuxt module now accepts newer releases of `@nuxt/kit`, `@nuxt/schema` and `h3`. Its minimum `@nuxt/schema` is 4.6.4, which fixes [GHSA-mjrq-cffv-q4qc](https://github.com/advisories/GHSA-mjrq-cffv-q4qc).
