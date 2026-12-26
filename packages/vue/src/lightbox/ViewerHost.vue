<template>
  <!-- A replacement component may load later (defineAsyncComponent): opening before it is there
       would find nothing to show, and the lightbox would stay invisible. -->
  <Suspense @resolve="attach">
    <component :is="failed ? Lightbox : (bridge.component ?? appComponent ?? Lightbox)" />
  </Suspense>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onErrorCaptured, ref, type Component } from 'vue'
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

let markReady = () => {}
const ready = new Promise<void>((resolve) => (markReady = resolve))
const viewer = provideLightbox(bridge.photos, undefined, {
  resolveSlide: bridge.resolveSlide,
  thumbnailFor: bridge.thumbnailFor,
  gallery: bridge.gallery,
  linked: bridge.linked,
  ready,
})
onBeforeUnmount(() => bridge.attach(null))

// A replacement that cannot load (offline, or its file is gone after a deployment) would leave an
// open lightbox with nothing in it and a page that cannot scroll. The built-in one takes over;
// the error still reaches the app's error handler.
const failed = ref(false)
let attached = false
onErrorCaptured(() => {
  if (!attached) failed.value = true
})
function attach() {
  attached = true
  markReady()
  bridge.attach(viewer)
}
</script>
