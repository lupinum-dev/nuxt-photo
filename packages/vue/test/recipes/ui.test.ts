// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from 'vite-plus/test'
import { Photo, PhotoAlbum, PhotoCarousel } from '../../src'
import { makePhoto } from '@test-fixtures/photos'
import { installBrowserStubs, mountComponent } from '../support/runtime'

beforeEach(installBrowserStubs)
afterEach(() => {
  vi.unstubAllGlobals()
  document.body.innerHTML = ''
})

// Catch ui classes replacing built-in classes or landing on the wrong element.
it.each([
  [Photo, { root: 'np-photo', img: 'np-photo__img', caption: 'np-photo__caption' }],
  [PhotoAlbum, { root: 'np-album', item: 'np-album__item', img: 'np-album__img' }],
  [
    PhotoCarousel,
    {
      root: 'np-carousel',
      slide: 'np-carousel__slide',
      img: 'np-carousel__media',
      thumb: 'np-carousel__thumb',
      caption: 'np-carousel__caption',
      controls: 'np-carousel__controls',
    },
  ],
] as const)('merges the ui keys into recipe classes', async (component, classes) => {
  const photos = [makePhoto({ id: 'first' }), makePhoto({ id: 'second' })]
  const ui = Object.fromEntries(Object.keys(classes).map((key) => [key, `custom-${key}`]))
  const mounted = await mountComponent(component, {
    props: {
      ...(component === Photo ? { photo: photos[0] } : { photos }),
      ui,
      lightbox: false,
      class: 'consumer-root',
    },
  })
  for (const [key, builtin] of Object.entries(classes)) {
    const element = mounted.container.querySelector(`.${builtin}`)
    expect(element, key).not.toBeNull()
    expect(element?.classList.contains(`custom-${key}`), key).toBe(true)
  }
  expect(
    mounted.container.querySelector(`.${classes.root}`)?.classList.contains('consumer-root'),
  ).toBe(true)
  mounted.unmount()
})

// Catches a page that keeps a removed prop and loses its styles without a word, and a warning per photo.
it.each([
  [
    'Photo',
    Photo,
    { 'img-class': `use :ui="{ img: '...' }"`, captionClass: `ui="{ caption: '...' }"` },
  ],
  [
    'PhotoAlbum',
    PhotoAlbum,
    {
      'item-class': `use :ui="{ item: '...' }"`,
      'img-class': `use :ui="{ img: '...' }"`,
      'target-row-height': `use :layout="{ type: 'rows', targetRowHeight: 300 }"`,
      'default-container-width': 'delete it',
    },
  ],
  [
    'PhotoCarousel',
    PhotoCarousel,
    {
      'slide-class': `use :ui="{ slide: '...' }"`,
      'img-class': `use :ui="{ img: '...' }"`,
      'thumb-class': `use :ui="{ thumb: '...' }"`,
      'caption-class': `use :ui="{ caption: '...' }"`,
      'controls-class': `use :ui="{ controls: '...' }"`,
    },
  ],
] as const)('warns once for each removed prop of %s', async (name, component, removed) => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    const photos = [makePhoto({ id: 'first' })]
    const props = {
      ...(component === Photo ? { photo: photos[0] } : { photos }),
      ...Object.fromEntries(Object.keys(removed).map((prop) => [prop, 'old'])),
      lightbox: false,
      title: 'Legal attribute',
    }
    for (let count = 0; count < 2; count++) (await mountComponent(component, { props })).unmount()

    const messages = warn.mock.calls.map(([message]) => String(message))
    expect(messages).toHaveLength(Object.keys(removed).length)
    for (const [prop, replacement] of Object.entries(removed)) {
      const message = messages.find((text) => text.includes(`${name}: "${prop}" was removed`))
      expect(message, prop).toContain(replacement)
    }
  } finally {
    warn.mockRestore()
  }
})
