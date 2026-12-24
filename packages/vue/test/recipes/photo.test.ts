// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'
import { createApp, defineComponent, h, reactive } from 'vue'
import { makePhoto } from '@test-fixtures/photos'
import Photo from '../../src/components/Photo.vue'
import type { PhotoItem } from '../../src/core/types'
import { flushUi, installBrowserStubs, mountComponent } from '../support/runtime'

describe('Photo', () => {
  beforeEach(installBrowserStubs)
  afterEach(() => {
    vi.unstubAllGlobals()
    document.body.innerHTML = ''
  })

  it('renders thumb semantics and is inert by default', async () => {
    const mounted = await mountComponent(Photo, {
      props: { photo: makePhoto({ id: 'plain' }) },
    })
    const figure = mounted.container.querySelector('figure')
    const image = mounted.container.querySelector('img')
    expect(figure?.getAttribute('role')).toBeNull()
    expect(image?.getAttribute('loading')).toBe('lazy')
    mounted.unmount()
  })

  it.each([
    [true, 'eager', 'high'],
    [false, 'lazy', null],
  ] as const)('applies priority %s', async (priority, expectedLoading, expectedPriority) => {
    const mounted = await mountComponent(Photo, {
      props: { photo: makePhoto(), priority },
    })
    const image = mounted.container.querySelector('img')!
    expect(image.getAttribute('loading')).toBe(expectedLoading)
    expect(image.getAttribute('fetchpriority')).toBe(expectedPriority)
    mounted.unmount()
  })

  it.each([
    [true, undefined, '100vw'],
    [false, undefined, 'auto, 480px'],
    [true, '(min-width: 768px) 720px, 100vw', '(min-width: 768px) 720px, 100vw'],
  ] as const)(
    'keeps priority %s sizes %s stable after measuring the width',
    async (priority, sizes, expected) => {
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() =>
        DOMRect.fromRect({ width: 480, height: 320 }),
      )
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(private readonly callback: ResizeObserverCallback) {}
          observe() {
            this.callback(
              [{ contentRect: { width: 480 } } as ResizeObserverEntry],
              this as unknown as ResizeObserver,
            )
          }
          disconnect() {}
        },
      )
      const mounted = await mountComponent(Photo, {
        props: { photo: makePhoto(), priority, sizes },
      })
      await flushUi()
      expect(mounted.container.querySelector('img')!.getAttribute('sizes')).toBe(expected)
      mounted.unmount()
    },
  )

  it('merges consumer attrs and listeners with interactive trigger behavior', async () => {
    const onClick = vi.fn()
    const mounted = await mountComponent(Photo, {
      props: {
        photo: makePhoto({ id: 'interactive' }),
        lightbox: { transition: 'none' as const },
        id: 'reviewed-photo',
        class: 'consumer-photo',
        'data-test-id': 'photo-root',
        'aria-label': 'Open the reviewed photo',
        onClick,
      },
    })
    const figure = mounted.container.querySelector('figure') as HTMLElement

    expect(figure.id).toBe('reviewed-photo')
    expect(figure.classList).toContain('np-photo')
    expect(figure.classList).toContain('consumer-photo')
    expect(figure.getAttribute('data-test-id')).toBe('photo-root')
    expect(figure.hasAttribute('aria-label')).toBe(false)
    expect(figure.querySelector('button')!.getAttribute('aria-label')).toBe(
      'Open the reviewed photo',
    )

    figure.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushUi()

    expect(onClick).toHaveBeenCalledOnce()
    expect(document.body.querySelector('dialog')).not.toBeNull()
    mounted.unmount()
  })

  it('opens from a real button beside the caption and returns focus to it', async () => {
    const mounted = await mountComponent(Photo, {
      props: {
        photo: makePhoto({ id: 'captioned', alt: 'A lake', caption: 'The lake at dawn' }),
        lightbox: { transition: 'none' as const },
      },
    })
    const figure = mounted.container.querySelector('figure')!
    // A figure with a caption may not take the button role.
    expect(figure.getAttribute('role')).toBeNull()
    expect(figure.hasAttribute('tabindex')).toBe(false)
    expect(figure.querySelector('figcaption')!.textContent!.trim()).toBe('The lake at dawn')

    const button = figure.querySelector('button')!
    expect(button.type).toBe('button')
    expect(button.getAttribute('aria-label')).toBe('A lake')
    button.click()
    await flushUi()
    const dialog = document.body.querySelector('dialog')!
    expect(dialog).not.toBeNull()

    dialog.dispatchEvent(new Event('cancel', { cancelable: true }))
    await flushUi(12)
    expect(document.body.querySelector('dialog')).toBeNull()
    expect(document.activeElement).toBe(button)
    mounted.unmount()
  })

  // Wrong behaviour caught: the listener stays on the figure, where `focus` and `blur` of the button never arrive.
  it('gives focus listeners with modifiers to the button', async () => {
    const calls: string[] = []
    const mounted = await mountComponent(Photo, {
      props: {
        photo: makePhoto({ id: 'focus', alt: 'A lake' }),
        lightbox: { transition: 'none' as const },
        onFocusOnce: () => calls.push('focus'),
        onBlurOnce: () => calls.push('blur'),
      },
    })
    const button = mounted.container.querySelector('button')!
    for (const type of ['focus', 'blur', 'focus', 'blur'])
      button.dispatchEvent(new FocusEvent(type))
    expect(calls).toEqual(['focus', 'blur'])
    mounted.unmount()
  })

  it('keeps setup-time lightbox capability stable and warns on changes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const photo = makePhoto({ id: 'static-photo' })
    const { createApp, defineComponent, h, ref } = await import('vue')
    const lightbox = ref(false)
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(
      defineComponent(() => () => h(Photo, { photo, lightbox: lightbox.value })),
    )
    app.mount(host)
    lightbox.value = true
    await flushUi()
    expect(host.querySelector('figure')?.getAttribute('role')).toBeNull()
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('setup-time'))
    app.unmount()
  })

  it('rejects malformed standalone photo data before rendering', async () => {
    await expect(
      mountComponent(Photo, {
        props: {
          photo: { id: 1, src: '/bad.jpg', width: 10, height: 10 },
        },
      }),
    ).rejects.toThrow(/field "id" must be a non-empty string/)
  })

  it('revalidates in-place mutations through the canonical normalizer', async () => {
    const photo = reactive({ ...makePhoto({ id: 'reactive-photo' }) })
    const errorHandler = vi.fn()
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(defineComponent(() => () => h(Photo, { photo })))
    app.config.errorHandler = errorHandler
    app.mount(host)

    photo.width = 0
    await flushUi()

    expect(errorHandler).toHaveBeenCalledWith(
      expect.objectContaining({ message: expect.stringContaining('width') }),
      expect.anything(),
      expect.any(String),
    )
    app.unmount()
    host.remove()
  })

  it('routes built-in activation failures through Vue error handling', async () => {
    const { createApp, defineComponent, h } = await import('vue')
    const errorHandler = vi.fn()
    const photo = makePhoto({ id: 'failing-open' })
    const host = document.createElement('div')
    document.body.appendChild(host)
    const app = createApp(
      defineComponent(
        () => () =>
          h(Photo, {
            photo,
            lightbox: { transition: 'none' as const },
            provider: {
              url: (src: string) => src,
              srcset: (_photo: PhotoItem, context: 'thumb' | 'slide') => {
                if (context === 'slide') throw new Error('slide provider failed')
                return undefined
              },
            },
          }),
      ),
    )
    app.config.errorHandler = errorHandler
    app.mount(host)

    host.querySelector('figure')?.dispatchEvent(new MouseEvent('click'))
    await flushUi()

    expect(errorHandler).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'slide provider failed' }),
      expect.anything(),
      expect.stringContaining('render function'),
    )
    app.unmount()
    host.remove()
  })
})
