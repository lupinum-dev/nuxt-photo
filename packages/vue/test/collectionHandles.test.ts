// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import {
  computed,
  createApp,
  defineAsyncComponent,
  defineComponent,
  h,
  nextTick,
  provide,
  ref,
  type Component,
} from 'vue'
import { makePhoto } from '@test-fixtures/photos'
import { computeFramePlan } from '../src/core/index'
import Lightbox from '../src/components/Lightbox.vue'
import PhotoAlbum from '../src/components/PhotoAlbum.vue'
import PhotoGroup from '../src/components/PhotoGroup.vue'
import type { GalleryHandle } from '../src/gallery/runtime'
import { PhotoGroupContextKey, type PhotoGroupContext } from '../src/components/photo-group/context'
import { flushUi, installBrowserStubs } from './support/runtime'

describe('collection lightbox handles', () => {
  beforeEach(installBrowserStubs)
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('keeps mosaic reading order and hidden-photo handles aligned', async () => {
    const photos = Array.from({ length: 8 }, (_, index) =>
      makePhoto({
        id: `mosaic-${index}`,
        alt: `Photo ${index}`,
        width: 900 + index * 200,
        height: 1000,
      }),
    )
    const frame = computeFramePlan({ type: 'mosaic', photos, max: 5, containerName: 'test' })
    const album = ref<GalleryHandle | null>(null)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () =>
        h(
          PhotoAlbum,
          {
            ref: album,
            photos,
            layout: { type: 'mosaic', max: 5 },
            lightbox: { transition: 'none' },
          },
          {
            thumbnail: ({ photo }: { photo: { id: string } }) =>
              h('span', { 'data-photo': photo.id }),
          },
        ),
    })
    app.mount(host)
    await flushUi()
    const items = Array.from(host.querySelectorAll('.np-album__item'))
    expect(
      items.map((item) => item.querySelector('[data-photo]')?.getAttribute('data-photo')),
    ).toEqual(frame.order.slice(0, 5).map((index) => photos[index]!.id))
    expect(items.at(-1)?.getAttribute('aria-label')).toBe(`Photo ${frame.order[4]}`)
    const opening = album.value!.open(6)
    await flushUi()
    expect(document.body.querySelector('.np-lightbox__counter')?.textContent).toContain('7 / 8')
    expect(document.body.querySelector('[data-np-active] img')?.getAttribute('alt')).toBe('Photo 6')
    document.body
      .querySelectorAll('.np-lightbox img')
      .forEach((image) => image.dispatchEvent(new Event('load')))
    await opening
    await expect(album.value!.open(99)).rejects.toThrow('[nuxt-photo] No photo found at index 99')
    app.unmount()
    host.remove()
  })

  it('shows the first photo of a lightbox component that loads later', async () => {
    let load!: (component: Component) => void
    const component = defineAsyncComponent(
      () => new Promise<Component>((resolve) => (load = resolve)),
    )
    const album = ref<GalleryHandle | null>(null)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () =>
        h(PhotoAlbum, {
          ref: album,
          photos: [makePhoto({ id: 'late' })],
          lightbox: { component, transition: 'none' },
        }),
    })
    app.mount(host)
    await flushUi()

    const opening = album.value!.open(0)
    await flushUi()
    load(Lightbox)
    await flushUi()
    document.body
      .querySelectorAll('.np-lightbox img')
      .forEach((image) => image.dispatchEvent(new Event('load')))
    await opening

    const backdrop = document.body.querySelector<HTMLElement>('.np-lightbox__backdrop')
    expect(backdrop?.style.opacity).toBe('1')
    app.unmount()
    host.remove()
  })

  it('ends a pending open when the gallery unmounts before its lightbox has loaded', async () => {
    const component = defineAsyncComponent(() => new Promise<Component>(() => {}))
    const album = ref<GalleryHandle | null>(null)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () =>
        h(PhotoAlbum, {
          ref: album,
          photos: [makePhoto({ id: 'gone' })],
          lightbox: { component, transition: 'none' },
        }),
    })
    app.mount(host)
    await flushUi()

    const ended = vi.fn()
    void album.value!.open(0).then(ended)
    await flushUi()
    expect(ended).not.toHaveBeenCalled()
    app.unmount()
    await flushUi()
    expect(ended).toHaveBeenCalledOnce()
    host.remove()
  })

  it('shows no counter and no arrows for a single photo', async () => {
    const album = ref<GalleryHandle | null>(null)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp({
      render: () =>
        h(PhotoAlbum, {
          ref: album,
          photos: [makePhoto({ id: 'only' })],
          lightbox: { transition: 'none' },
        }),
    })
    app.mount(host)
    await flushUi()
    void album.value!.open(0)
    await flushUi()

    const buttons = [...document.body.querySelectorAll('.np-lightbox button')]
    expect(buttons.map((button) => button.getAttribute('aria-label'))).toEqual(['Zoom', 'Close'])
    expect(document.body.querySelector('.np-lightbox__counter')).toBeNull()
    app.unmount()
    host.remove()
  })

  it('maps nested album-local indexes through stable photo ids', async () => {
    const canonical = [
      makePhoto({ id: 'before' }),
      makePhoto({ id: 'album-a' }),
      makePhoto({ id: 'album-b' }),
      makePhoto({ id: 'after' }),
    ]
    const albumPhotos = canonical.slice(1, 3)
    const album = ref<GalleryHandle | null>(null)
    const openById = vi.fn(async () => {})
    const close = vi.fn(async () => {})
    const context: PhotoGroupContext = {
      enabled: true,
      hasPhoto: (id) => canonical.some((photo) => photo.id === id),
      replaceCapabilities: vi.fn(),
      removeCapabilities: vi.fn(),
      activate: vi.fn(async () => {}),
      openById,
      close,
      hiddenId: computed(() => null),
      isOpen: computed(() => true),
      activeId: computed(() => canonical[0]?.id ?? null),
      activePhoto: computed(() => canonical[0] ?? null),
    }

    const App = defineComponent({
      setup() {
        provide(PhotoGroupContextKey, context)
        return () => h(PhotoAlbum, { ref: album, photos: albumPhotos })
      },
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(App)
    app.mount(host)
    await nextTick()

    await album.value!.open(1)
    expect(openById).toHaveBeenLastCalledWith('album-b')
    expect(album.value!.isOpen).toBe(true)

    await album.value!.close()
    await album.value!.openById('album-a')
    expect(close).toHaveBeenCalledOnce()
    expect(openById).toHaveBeenLastCalledWith('album-a')

    app.unmount()
    host.remove()
  })

  it('rejects ids outside an album even when its parent group contains them', async () => {
    const canonical = [makePhoto({ id: 'inside' }), makePhoto({ id: 'outside' })]
    const album = ref<GalleryHandle | null>(null)
    const App = defineComponent({
      setup: () => () =>
        h(PhotoGroup, { photos: canonical, lightbox: { transition: 'none' } }, () =>
          h(PhotoAlbum, { ref: album, photos: [canonical[0]!] }),
        ),
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(App)
    app.mount(host)
    await nextTick()

    await expect(album.value!.openById('outside')).rejects.toThrow(/No photo found/)
    app.unmount()
    host.remove()
  })

  it('exposes the collection handle from PhotoGroup', async () => {
    const group = ref<GalleryHandle | null>(null)
    const photos = [makePhoto({ id: 'group-photo' })]
    const App = defineComponent({
      setup: () => () => h(PhotoGroup, { ref: group, photos, lightbox: false }),
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(App)
    app.mount(host)
    await nextTick()

    expect(group.value?.isOpen).toBe(false)
    await expect(group.value?.openById('missing')).rejects.toThrow(/No photo found/)
    app.unmount()
    host.remove()
  })

  it('keeps lightbox navigation aligned after opening a nested album photo by id', async () => {
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(600)
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(400)
    const photos = Array.from({ length: 8 }, (_, index) => makePhoto({ id: `group-${index + 1}` }))
    const group = ref<GalleryHandle | null>(null)
    const App = defineComponent({
      setup: () => () =>
        h(PhotoGroup, { ref: group, photos, lightbox: { transition: 'none' } }, () => [
          h(PhotoAlbum, { photos: photos.slice(0, 3) }),
          h(PhotoAlbum, { photos: photos.slice(3) }),
        ]),
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(App)
    app.mount(host)
    await flushUi()

    const opening = group.value!.openById('group-4')
    await flushUi()
    expect(document.body.querySelector('.np-lightbox__counter')?.textContent).toContain('4 / 8')
    document.body
      .querySelectorAll('.np-lightbox img')
      .forEach((image) => image.dispatchEvent(new Event('load')))
    await opening

    ;(document.body.querySelector('.np-lightbox__btn--next') as HTMLButtonElement).click()
    await flushUi()
    expect(document.body.querySelector('.np-lightbox__counter')?.textContent).toContain('5 / 8')

    app.unmount()
    host.remove()
  })

  it('keeps valid group photos and reports dropped entries', async () => {
    const invalidPhotos = vi.fn()
    const photos = [makePhoto({ id: 'valid' }), { id: 'invalid', src: '', width: 1, height: 1 }]
    const App = defineComponent({
      setup: () => () =>
        h(
          PhotoGroup,
          {
            photos,
            validation: 'drop',
            lightbox: false,
            onInvalidPhotos: invalidPhotos,
          },
          {
            default: ({ photos: validPhotos }: { photos: readonly unknown[] }) =>
              h('span', { 'data-count': validPhotos.length }),
          },
        ),
    })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(App)
    app.mount(host)
    await flushUi()

    expect(host.querySelector('[data-count]')?.getAttribute('data-count')).toBe('1')
    expect(invalidPhotos).toHaveBeenCalledOnce()
    app.unmount()
    host.remove()
  })
})
