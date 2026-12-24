// @vitest-environment jsdom

import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { createApp, defineAsyncComponent, defineComponent, h, ref, type Component } from 'vue'
import { makePhoto } from '@test-fixtures/photos'
import Lightbox from '../src/components/Lightbox.vue'
import PhotoAlbum from '../src/components/PhotoAlbum.vue'
import ViewerHost from '../src/lightbox/ViewerHost.vue'
import type { GalleryHandle } from '../src/gallery/runtime'
import { flushUi, installBrowserStubs } from './support/runtime'

const named = (name: string) => defineComponent(() => () => h(Lightbox, { 'data-lightbox': name }))
const app = vi.hoisted(() => ({ component: null as unknown }))

// Stands in for the host the Nuxt module generates for `nuxtPhoto.lightbox.component`.
vi.mock('@lupinum/vue-photo/viewer', () => ({
  __esModule: true,
  default: (props: object) => h(ViewerHost, { ...props, appComponent: app.component } as never),
}))

beforeEach(installBrowserStubs)
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

// Catches an app lightbox that replaces a gallery's own one, and a first open that finds nothing to
// show when the app still wraps its component in defineAsyncComponent.
it.each<[string, Component, Component | undefined, string]>([
  ['the app lightbox', named('app'), undefined, 'app'],
  [
    'an app lightbox behind an async wrapper',
    defineAsyncComponent(async () => named('wrapped')),
    undefined,
    'wrapped',
  ],
  ["the gallery's own lightbox", named('app'), named('gallery'), 'gallery'],
])('opens the first photo in %s', async (_case, appComponent, component, expected) => {
  app.component = appComponent
  const album = ref<GalleryHandle | null>(null)
  const host = document.body.appendChild(document.createElement('div'))
  const vueApp = createApp({
    render: () =>
      h(PhotoAlbum, {
        ref: album,
        photos: [makePhoto({ id: 'first' })],
        lightbox: { component, transition: 'none' },
      }),
  })
  vueApp.mount(host)
  await flushUi()

  const opening = album.value!.open(0)
  await flushUi()
  document.body
    .querySelectorAll('.np-lightbox img')
    .forEach((image) => image.dispatchEvent(new Event('load')))
  await opening

  const lightbox = document.body.querySelector<HTMLElement>('.np-lightbox')
  expect(lightbox?.dataset.lightbox).toBe(expected)
  expect(lightbox?.querySelector<HTMLElement>('.np-lightbox__backdrop')?.style.opacity).toBe('1')
  vueApp.unmount()
})
