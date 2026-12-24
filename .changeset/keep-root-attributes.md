---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix the glow behind the lightbox photo missing its `np-lightbox__ambient` class, and so its styles, in production builds since 1.1.0. Attributes set on `LightboxAmbient` apply again.
