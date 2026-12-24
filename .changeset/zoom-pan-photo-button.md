---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix keyboard and screen reader gaps in `Photo` and the lightbox.

`ArrowUp` and `ArrowDown` pan a zoomed photo, as `ArrowLeft` and `ArrowRight` already did. A `Photo` that opens a lightbox now has a real button inside its figure instead of `role="button"` on the figure, so screen readers also read the caption. `aria-*` attributes, `tabindex` and focus listeners that you pass to `Photo` go to that button. Layout and class names stay the same, and the focus ring now shows inside the photo's edge. If your CSS styles `.np-photo:focus-visible`, use `.np-photo:has(:focus-visible)`.
