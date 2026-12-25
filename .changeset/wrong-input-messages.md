---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix two messages for wrong input. A `width` or `height` that is text, as some CMSs return it, is now named as text. An unknown `type` in `:layout="{ type: '...' }"` warns and falls back to `rows`, as the short form already did.
