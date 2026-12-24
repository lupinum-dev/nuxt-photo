<template>
  <!-- A replacement component may load later (defineAsyncComponent): opening before it is there
       would find nothing to show, and the lightbox would stay invisible. -->
  <Suspense @resolve="bridge.attach(viewer)">
    <component :is="bridge.component ?? appComponent ?? Lightbox" />
  </Suspense>
</template>

<script setup lang="ts">
import { onBeforeUnmount, type Component } from 'vue'
import { provideLightbox } from '../composables/provideLightbox'
import Lightbox from '../components/Lightbox.vue'
import type { ViewerBridge } from '../gallery/viewer'

// The lazy half of a photo group: it runs the viewer engine on the group's photos and
// identity store, and tells the group once the lightbox can open photos.
const { bridge } = defineProps<{
  bridge: ViewerBridge
  /** The app's own lightbox, passed by the host the Nuxt module generates; a gallery's component wins. */
  appComponent?: Component
}>()

const viewer = provideLightbox(bridge.photos, undefined, {
  resolveSlide: bridge.resolveSlide,
  thumbnailFor: bridge.thumbnailFor,
  gallery: bridge.gallery,
})
onBeforeUnmount(() => bridge.attach(null))
</script>
