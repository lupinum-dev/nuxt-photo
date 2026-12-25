---
'@lupinum/vue-photo': minor
'@lupinum/nuxt-photo': minor
---

Change three defaults of the ready-made lightbox. A long caption is no longer cut after two lines: it scrolls when it needs more room than there is below its photo, also with the keyboard. To cut captions again, set all four properties on `.np-lightbox__label p`: `display: -webkit-box`, `-webkit-box-orient: vertical`, `-webkit-line-clamp` and `overflow: hidden`. The structure CSS alone no longer shows the glow; set `--np-ambient-opacity` to bring it back. A single photo has no counter and no arrows.
