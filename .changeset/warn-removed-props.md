---
'@lupinum/vue-photo': minor
'@lupinum/nuxt-photo': minor
---

Add a development warning when `Photo`, `PhotoAlbum` or `PhotoCarousel` gets a prop that was removed before 1.0: `item-class`, `slide-class`, `img-class`, `thumb-class`, `caption-class`, `controls-class`, `target-row-height` or `default-container-width`. Before, the prop had no effect and nothing said so. The warning names the new way to write it.
