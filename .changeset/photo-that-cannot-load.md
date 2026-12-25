---
'@lupinum/vue-photo': patch
'@lupinum/nuxt-photo': patch
---

Fix the lightbox for a photo that cannot load. After opening such a photo, the message "Image could not be loaded." and every photo after it stayed invisible until the lightbox closed. The message now shows with each photo that cannot load, and only there. In the included theme it has its own dark background, so it is readable on a light placeholder.
