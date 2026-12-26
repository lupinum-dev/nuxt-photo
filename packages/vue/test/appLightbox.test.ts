// @vitest-environment jsdom

import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { createApp, defineAsyncComponent, defineComponent, h, ref, type Component } from 'vue'
import { makePhoto } from '@test-fixtures/photos'
import Lightbox from '../src/components/Lightbox.vue'
import Photo from '../src/components/Photo.vue'
import PhotoAlbum from '../src/components/PhotoAlbum.vue'
import PhotoGroup from '../src/components/PhotoGroup.vue'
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
it.each<[string, Component, Component | undefined, string | undefined]>([
  ['the app lightbox', named('app'), undefined, 'app'],
  [
    'an app lightbox behind an async wrapper',
    defineAsyncComponent(async () => named('wrapped')),
    undefined,
    'wrapped',
  ],
  ["the gallery's own lightbox", named('app'), named('gallery'), 'gallery'],
  // Without a fallback the page is locked behind a lightbox with nothing in it.
  [
    'the built-in lightbox when the wrapped component cannot load',
    defineAsyncComponent(() => Promise.reject(new Error('Offline'))),
    undefined,
    undefined,
  ],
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
  const errors: unknown[] = []
  vueApp.config.errorHandler = (error) => errors.push(error)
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
  expect(errors).toHaveLength(expected ? 0 : 1)
  vueApp.unmount()
})

// Catches a deep link that opens before the wrapped component is there and stays invisible.
it('opens a deep link once a wrapped component has loaded', async () => {
  let load = (_: Component) => {}
  app.component = defineAsyncComponent(() => new Promise<Component>((resolve) => (load = resolve)))
  history.replaceState(null, '', '?photo=first')
  const vueApp = createApp({
    render: () =>
      h(PhotoAlbum, { photos: [makePhoto({ id: 'first' })], lightbox: { deepLink: true } }),
  })
  vueApp.mount(document.body.appendChild(document.createElement('div')))
  await flushUi()
  load(named('wrapped'))
  await flushUi()

  const backdrop = document.body.querySelector<HTMLElement>('.np-lightbox__backdrop')
  expect(backdrop?.style.opacity).toBe('1')
  vueApp.unmount()
  history.replaceState(null, '', location.pathname)
})

// Catches a shared link that opens another photo, or an empty lightbox, because the list was sorted
// or filtered while the lightbox component loaded.
it.each([
  ['opens the linked photo after the photos changed their order', ['second', 'first'], 'second'],
  ['stays closed when the linked photo is gone', ['first'], undefined],
])('%s', async (_case, after, expected) => {
  history.replaceState(null, '', '?photo=second')
  let load = (_component: Component) => {}
  app.component = defineAsyncComponent(() => new Promise<Component>((resolve) => (load = resolve)))
  const photo = (id: string) => makePhoto({ id, src: `/${id}.jpg` })
  const photos = ref([photo('first'), photo('second')])
  const vueApp = createApp({
    render: () =>
      h(PhotoAlbum, { photos: photos.value, lightbox: { deepLink: true, transition: 'none' } }),
  })
  const errors: unknown[] = []
  vueApp.config.errorHandler = (error) => errors.push(error)
  vueApp.mount(document.body.appendChild(document.createElement('div')))
  await flushUi()
  photos.value = after.map(photo)
  await flushUi()
  load(named('wrapped'))
  await flushUi()
  document.body
    .querySelectorAll('.np-lightbox img')
    .forEach((image) => image.dispatchEvent(new Event('load')))
  await flushUi()

  expect(errors).toEqual([])
  expect(Boolean(document.body.querySelector('.np-lightbox'))).toBe(Boolean(expected))
  if (expected) expect(new URL(location.href).searchParams.get('photo')).toBe(expected)
  vueApp.unmount()
  history.replaceState(null, '', '/')
})

// Catches a viewer that reads the address again on the first open: it reported the linked photo,
// which nobody opened, before the clicked one.
it('reports only the opened photo when the linked photo arrived after setup', async () => {
  app.component = null
  history.replaceState(null, '', '?photo=first')
  const photos = ref<ReturnType<typeof makePhoto>[]>([])
  const album = ref<GalleryHandle | null>(null)
  const active: unknown[] = []
  const vueApp = createApp({
    render: () =>
      h(PhotoAlbum, {
        ref: album,
        photos: photos.value,
        lightbox: { deepLink: true, transition: 'none' },
        'onUpdate:active': (id: unknown) => active.push(id),
      }),
  })
  vueApp.mount(document.body.appendChild(document.createElement('div')))
  await flushUi()
  photos.value = ['first', 'second'].map((id) => makePhoto({ id, src: `/${id}.jpg` }))
  await flushUi()
  void album.value!.open(1)
  await vi.waitFor(() => expect(album.value!.isOpen).toBe(true))
  await flushUi()

  expect(active).toEqual(['second'])
  vueApp.unmount()
  history.replaceState(null, '', '/')
})

// Catches a gallery that stays dead after one failed download of the viewer.
it('loads the viewer again on the next open after a failed download', async () => {
  app.component = null
  const viewer = await import('@lupinum/vue-photo/viewer')
  vi.resetModules()
  let online = false
  vi.doMock('@lupinum/vue-photo/viewer', () => {
    if (!online) throw new Error('Offline')
    return viewer
  })
  const { default: FreshAlbum } = await import('../src/components/PhotoAlbum.vue')
  const album = ref<GalleryHandle | null>(null)
  const vueApp = createApp({
    render: () => h(FreshAlbum, { ref: album, photos: [makePhoto({ id: 'first' })] }),
  })
  vueApp.config.errorHandler = () => {}
  vueApp.mount(document.body.appendChild(document.createElement('div')))
  await flushUi()

  await expect(album.value!.open(0)).rejects.toThrow()
  expect(album.value!.isOpen).toBe(false)
  online = true
  void album.value!.open(0)
  await vi.waitFor(() => expect(album.value!.isOpen).toBe(true))
  vueApp.unmount()
})

// Catches a photo with a broken address that stops the lightbox's tools with an error.
it('shows the tools for a photo whose src is not a URL', async () => {
  app.component = null
  const album = ref<GalleryHandle | null>(null)
  const errorHandler = vi.fn()
  const vueApp = createApp({
    render: () =>
      h(PhotoAlbum, {
        ref: album,
        photos: [makePhoto({ id: 'broken', src: 'http://[' })],
        lightbox: { transition: 'none', tools: ['download'] },
      }),
  })
  vueApp.config.errorHandler = errorHandler
  vueApp.mount(document.body.appendChild(document.createElement('div')))
  await flushUi()
  void album.value!.open(0)
  await flushUi()

  expect(document.body.querySelector('.np-lightbox a[download]')).not.toBeNull()
  expect(errorHandler).not.toHaveBeenCalled()
  vueApp.unmount()
})

// Catches a photo that cannot load leaving every photo after it invisible, and its message staying
// on top of them.
it('shows the message only with the photo that cannot load', async () => {
  app.component = null
  const album = ref<GalleryHandle | null>(null)
  const active = ref<string | null>(null)
  const photos = ['broken', 'good'].map((id) => makePhoto({ id }))
  const vueApp = createApp({
    render: () =>
      h(PhotoAlbum, {
        ref: album,
        photos,
        active: active.value ?? undefined,
        lightbox: { transition: 'fade' },
      }),
  })
  vueApp.mount(document.body.appendChild(document.createElement('div')))
  await flushUi()

  const opening = album.value!.open(0)
  await flushUi()
  const box = document.body.querySelector('.np-lightbox')!
  const slideImage = () => box.querySelector('[data-np-active] [data-np-slide-img]')!
  slideImage().dispatchEvent(new Event('error'))
  await opening
  await flushUi()
  expect(box.querySelector<HTMLElement>('.np-lightbox__media')!.style.opacity).toBe('1')
  expect(box.querySelector('.np-lightbox__fallback')).not.toBeNull()

  // The message belongs to its photo: it goes and comes back before the browser reports an image.
  active.value = 'good'
  await flushUi()
  expect(box.querySelector('.np-lightbox__fallback')).toBeNull()
  slideImage().dispatchEvent(new Event('load'))
  await flushUi()
  expect(box.querySelector('.np-lightbox__fallback')).toBeNull()

  active.value = 'broken'
  await flushUi()
  expect(box.querySelector('.np-lightbox__fallback')).not.toBeNull()
  vueApp.unmount()
})

// Catches a slide with own content, such as a video, that opens with "could not be loaded" because
// the photo it shows while it is off the screen has failed.
it('shows no image message over a slide with its own content', async () => {
  app.component = null
  const group = ref<GalleryHandle | null>(null)
  const active = ref<string | undefined>()
  const photos = ['photo', 'video'].map((id) => makePhoto({ id }))
  const vueApp = createApp({
    render: () =>
      h(
        PhotoGroup,
        { ref: group, photos, active: active.value, lightbox: { transition: 'none' } },
        {
          default: () => [
            h(Photo, { photo: photos[0]! }),
            h(Photo, { photo: photos[1]! }, { slide: () => h('video') }),
          ],
        },
      ),
  })
  vueApp.mount(document.body.appendChild(document.createElement('div')))
  await flushUi()
  const opening = group.value!.open(0)
  await flushUi()
  const box = document.body.querySelector('.np-lightbox')!
  box.querySelector('[data-np-active] [data-np-slide-img]')!.dispatchEvent(new Event('load'))
  await opening
  await flushUi()
  box
    .querySelector('[data-np-slide]:not([data-np-active]) [data-np-slide-img]')!
    .dispatchEvent(new Event('error'))
  active.value = 'video'
  await flushUi()

  expect(box.querySelector('[data-np-active] video')).not.toBeNull()
  expect(box.querySelector('.np-lightbox__fallback')).toBeNull()
  vueApp.unmount()
})
