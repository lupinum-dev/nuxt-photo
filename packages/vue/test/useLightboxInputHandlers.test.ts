// @vitest-environment jsdom

import { computed, ref } from 'vue'
import { describe, expect, it, vi } from 'vite-plus/test'
import { useLightboxInputHandlers } from '../src/lightbox/input/pointer'
import { createPhotoSet } from '@test-fixtures/photos'

function createGestureConfig(zoomedIn = false, zoomAllowed = true, onPhoto = true) {
  const isZoomedIn = ref(zoomedIn)
  let currentScale = zoomedIn ? 2 : 1
  const currentPan = ref({ x: 0, y: 0 })
  const mediaArea = document.createElement('div')
  mediaArea.setPointerCapture = vi.fn()
  mediaArea.releasePointerCapture = vi.fn()
  const setPanzoomImmediate = vi.fn((scale: number, pan: { x: number; y: number }) => {
    currentScale = scale
    currentPan.value = pan
  })
  const setCurrentPanImmediate = vi.fn((pan: { x: number; y: number }) => {
    currentPan.value = pan
  })

  const config = {
    direction: ref<'ltr' | 'rtl'>('ltr'),
    isOpen: ref(true),
    animating: ref(false),
    isZoomedIn: computed(() => isZoomedIn.value),
    zoomAllowed: computed(() => zoomAllowed),
    mediaAreaRef: ref(mediaArea),
    currentPhoto: computed(() => createPhotoSet()[0]!),
    areaMetrics: ref({ left: 0, top: 0, width: 1200, height: 800 }),
    uiVisible: ref(true),
    panState: currentPan,
    zoomState: ref({ fit: 1, secondary: 2, max: 3, current: currentScale }),
    setCloseDragY: vi.fn(),
    transitionInProgress: computed(() => false),

    getCurrentScale: () => currentScale,
    getCurrentPan: () => currentPan.value,
    setCurrentPanImmediate,
    settleCurrentTransform: vi.fn(),
    setPanzoomImmediate,
    startPanzoomSpring: vi.fn(),
    clampPan: vi.fn((pan: { x: number; y: number }) => pan),
    clampPanWithResistance: vi.fn((pan: { x: number; y: number }) => pan),
    applyWheelZoom: vi.fn(),
    toggleZoom: vi.fn(),
    getPanBounds: vi.fn(() => ({ minX: -220, maxX: 220, minY: -120, maxY: 120 })),
    getFrameOffset: vi.fn(() => ({ x: 0, y: 0 })),
    isPointOnPhoto: vi.fn(() => onPhoto),

    goToNext: vi.fn(),
    goToPrev: vi.fn(),
    goTo: vi.fn(),
    selectedSnap: vi.fn(() => 0),
    catchSlide: vi.fn(() => false),
    beginSlide: vi.fn(),
    dragSlide: vi.fn(),
    releaseSlide: vi.fn(),
    goToFirst: vi.fn(),
    goToLast: vi.fn(),

    handleCloseGesture: vi.fn(() => Promise.resolve()),
    close: vi.fn(() => Promise.resolve()),
  }

  const input = {
    state: {
      isOpen: config.isOpen,
      direction: config.direction,
      animating: config.animating,
      isZoomedIn: config.isZoomedIn,
      zoomAllowed: config.zoomAllowed,
      mediaAreaRef: config.mediaAreaRef,
      currentPhoto: config.currentPhoto,
      areaMetrics: config.areaMetrics,
      uiVisible: config.uiVisible,
      panState: config.panState,
      zoomState: config.zoomState,
      transitionInProgress: config.transitionInProgress,
    },
    panzoom: {
      getCurrentScale: config.getCurrentScale,
      getCurrentPan: config.getCurrentPan,
      setCurrentPanImmediate: config.setCurrentPanImmediate,
      settleCurrentTransform: config.settleCurrentTransform,
      setPanzoomImmediate: config.setPanzoomImmediate,
      startPanzoomSpring: config.startPanzoomSpring,
      clampPan: config.clampPan,
      clampPanWithResistance: config.clampPanWithResistance,
      applyWheelZoom: config.applyWheelZoom,
      toggleZoom: config.toggleZoom,
      getPanBounds: config.getPanBounds,
      getFrameOffset: config.getFrameOffset,
      isPointOnPhoto: config.isPointOnPhoto,
    },
    navigation: {
      goToNext: config.goToNext,
      goToPrev: config.goToPrev,
      goTo: config.goTo,
      selectedSnap: config.selectedSnap,
      catchSlide: config.catchSlide,
      beginSlide: config.beginSlide,
      dragSlide: config.dragSlide,
      releaseSlide: config.releaseSlide,
      goToFirst: config.goToFirst,
      goToLast: config.goToLast,
    },
    lifecycle: {
      setCloseDragY: config.setCloseDragY,
      handleCloseGesture: config.handleCloseGesture,
      close: config.close,
      reportAsyncError: (_operation: string, task: Promise<unknown>) => void task,
    },
  }

  return {
    config: Object.assign(config, input),
    input,
    setPanzoomImmediate,
    setCurrentPanImmediate,
  }
}

describe('useLightboxInputHandlers', () => {
  it('navigates with arrow keys when not zoomed in', () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))

    expect(config.goToNext).toHaveBeenCalledTimes(1)
    expect(config.goToPrev).toHaveBeenCalledTimes(1)
    expect(config.setPanzoomImmediate).not.toHaveBeenCalled()
  })

  it('mirrors arrow-key navigation with the resolved gallery direction', () => {
    const { config } = createGestureConfig(false)
    config.direction.value = 'rtl'
    const gestures = useLightboxInputHandlers(config)

    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))

    expect(config.goToPrev).toHaveBeenCalledTimes(1)
    expect(config.goToNext).toHaveBeenCalledTimes(1)
  })

  it('jumps to the first and last slide with Home and End', () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'Home' }))
    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'End' }))

    expect(config.goToFirst).toHaveBeenCalledTimes(1)
    expect(config.goToLast).toHaveBeenCalledTimes(1)
  })

  it('pans with arrow keys instead of navigating when zoomed in', () => {
    const { config, setCurrentPanImmediate } = createGestureConfig(true)
    const gestures = useLightboxInputHandlers(config)

    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowRight' }))
    gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }))

    expect(config.goToNext).not.toHaveBeenCalled()
    expect(config.goToPrev).not.toHaveBeenCalled()
    expect(setCurrentPanImmediate).toHaveBeenNthCalledWith(1, { x: -80, y: 0 })
    expect(setCurrentPanImmediate).toHaveBeenNthCalledWith(2, { x: 0, y: 0 })
  })

  it.each(['ltr', 'rtl'] as const)('pans up and down only while zoomed in (%s)', (direction) => {
    const zoomed = createGestureConfig(true)
    zoomed.config.direction.value = direction
    const fit = createGestureConfig(false)
    for (const { config } of [zoomed, fit]) {
      const gestures = useLightboxInputHandlers(config)
      gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }))
      gestures.onKeydown(new KeyboardEvent('keydown', { key: 'ArrowUp' }))
      expect(config.goToNext).not.toHaveBeenCalled()
      expect(config.goToPrev).not.toHaveBeenCalled()
    }

    expect(zoomed.setCurrentPanImmediate.mock.calls).toEqual([[{ x: 0, y: -80 }], [{ x: 0, y: 0 }]])
    expect(fit.setCurrentPanImmediate).not.toHaveBeenCalled()
  })

  it('ignores keydown events that were already handled', () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)
    const event = new KeyboardEvent('keydown', {
      key: 'Escape',
      cancelable: true,
    })
    event.preventDefault()

    gestures.onKeydown(event)

    expect(config.close).not.toHaveBeenCalled()
  })

  it('lets the wheel scroll a caption longer than its room, and zooms for a pinch and elsewhere', () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)
    const media = document.createElement('div')
    media.innerHTML = '<div data-np-motion="caption"><p>Long text</p></div><img>'
    media.addEventListener('wheel', gestures.onWheel)
    const caption = media.querySelector('[data-np-motion]')!
    Object.defineProperty(caption, 'clientHeight', { value: 104 })
    Object.defineProperty(caption, 'scrollHeight', { value: 240 })
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000)
    const wheel = (target: Element, ctrlKey = false) => {
      const event = new WheelEvent('wheel', {
        deltaY: 120,
        ctrlKey,
        bubbles: true,
        cancelable: true,
      })
      target.dispatchEvent(event)
      return event.defaultPrevented
    }

    expect(wheel(caption.querySelector('p')!)).toBe(false)
    expect(config.applyWheelZoom).not.toHaveBeenCalled()
    expect(wheel(media.querySelector('img')!)).toBe(true)
    expect(config.applyWheelZoom).toHaveBeenCalledOnce()
    now.mockReturnValue(2000)
    expect(wheel(caption, true)).toBe(true)
    expect(config.applyWheelZoom).toHaveBeenCalledTimes(2)
    now.mockRestore()
  })

  it('ignores global shortcuts from editable content', () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)
    const input = document.createElement('input')
    input.addEventListener('keydown', gestures.onKeydown)

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', bubbles: true }))

    expect(config.goToNext).not.toHaveBeenCalled()
    expect(config.toggleZoom).not.toHaveBeenCalled()
  })

  it.each([
    // pointer, on the photo, zoomed in → what a single click or tap does
    { pointerType: 'mouse', onPhoto: false, zoomed: false, expected: 'close' },
    { pointerType: 'mouse', onPhoto: true, zoomed: false, expected: 'zoom' },
    { pointerType: 'mouse', onPhoto: true, zoomed: true, expected: 'zoom' },
    { pointerType: 'touch', onPhoto: false, zoomed: false, expected: 'close' },
    { pointerType: 'touch', onPhoto: true, zoomed: false, expected: 'controls' },
    { pointerType: 'touch', onPhoto: false, zoomed: true, expected: 'controls' },
    // A caption sits in the slide, beside the photo: reading or selecting it closes nothing.
    { pointerType: 'mouse', onPhoto: false, zoomed: false, onCaption: true, expected: 'nothing' },
    { pointerType: 'touch', onPhoto: false, zoomed: false, onCaption: true, expected: 'nothing' },
  ])(
    'routes a $pointerType click (on photo: $onPhoto, zoomed: $zoomed) to $expected',
    async ({ pointerType, onPhoto, zoomed, onCaption, expected }) => {
      vi.useFakeTimers()
      const { config } = createGestureConfig(zoomed, true, onPhoto)
      const gestures = useLightboxInputHandlers(config)
      const init = { pointerId: 7, pointerType, button: 0, clientX: 300, clientY: 200 }
      const caption = document.createElement('div')
      caption.dataset.npMotion = 'caption'
      const text = caption.appendChild(document.createElement('h2'))
      const up = new PointerEvent('pointerup', init)
      if (onCaption) Object.defineProperty(up, 'target', { value: text })

      gestures.onMediaPointerDown(new PointerEvent('pointerdown', init))
      await gestures.onMediaPointerUp(up)
      vi.advanceTimersByTime(400)
      vi.useRealTimers()

      expect(config.close).toHaveBeenCalledTimes(expected === 'close' ? 1 : 0)
      expect(config.toggleZoom).toHaveBeenCalledTimes(expected === 'zoom' ? 1 : 0)
      expect(config.uiVisible.value).toBe(expected !== 'controls')
    },
  )

  it('supports mixed pointer types across consecutive gesture sessions', async () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 10,
        clientY: 10,
      }),
    )
    gestures.onMediaPointerMove(
      new PointerEvent('pointermove', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 10,
        clientY: 90,
      }),
    )
    await gestures.onMediaPointerUp(
      new PointerEvent('pointerup', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 10,
        clientY: 120,
      }),
    )

    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 2,
        pointerType: 'mouse',
        button: 0,
        clientX: 20,
        clientY: 20,
      }),
    )
    gestures.onMediaPointerMove(
      new PointerEvent('pointermove', {
        pointerId: 2,
        pointerType: 'mouse',
        clientX: 120,
        clientY: 20,
      }),
    )
    await gestures.onMediaPointerUp(
      new PointerEvent('pointerup', {
        pointerId: 2,
        pointerType: 'mouse',
        button: 0,
        clientX: 180,
        clientY: 20,
      }),
    )

    expect(config.handleCloseGesture).toHaveBeenCalledTimes(1)
    expect(config.goToNext).not.toHaveBeenCalled()
  })

  it('draws a swipe from where it locked and decides on the whole movement', async () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)
    const touch = { pointerId: 3, pointerType: 'touch', clientY: 200 }

    gestures.onMediaPointerDown(new PointerEvent('pointerdown', { ...touch, clientX: 400 }))
    gestures.onMediaPointerMove(new PointerEvent('pointermove', { ...touch, clientX: 340 }))
    gestures.onMediaPointerMove(new PointerEvent('pointermove', { ...touch, clientX: 250 }))
    await gestures.onMediaPointerUp(new PointerEvent('pointerup', { ...touch, clientX: 250 }))

    expect(config.beginSlide).toHaveBeenCalledTimes(1)
    // The move to 340 locks the direction; the photo moves only by what follows it.
    expect(config.dragSlide.mock.calls).toEqual([[0], [-90]])
    expect(config.releaseSlide).toHaveBeenCalledWith(-150, expect.any(Number), 'touch', -60)
    expect(config.close).not.toHaveBeenCalled()
  })

  it('pinch-zooms with two active touch pointers', async () => {
    const { config, setPanzoomImmediate } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 100,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 200,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerMove(
      new PointerEvent('pointermove', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 300,
        clientY: 100,
      }),
    )

    expect(gestures.gesturePhase.value).toBe('pinch')
    expect(setPanzoomImmediate).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }),
      false,
    )
    expect(config.goTo).toHaveBeenCalledWith(0, true)

    await gestures.onMediaPointerUp(
      new PointerEvent('pointerup', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 300,
        clientY: 100,
      }),
    )

    expect(config.startPanzoomSpring).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }),
      { tension: 190, friction: 20 },
    )
    expect(config.mediaAreaRef.value?.releasePointerCapture).toHaveBeenCalledWith(1)
    expect(config.mediaAreaRef.value?.releasePointerCapture).toHaveBeenCalledWith(2)
    expect(gestures.gesturePhase.value).toBe('idle')
  })

  it('keeps a pinch alive when one pointer leaves a three-pointer gesture', async () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 100,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 200,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 3,
        pointerType: 'touch',
        clientX: 300,
        clientY: 100,
      }),
    )

    await gestures.onMediaPointerUp(
      new PointerEvent('pointerup', {
        pointerId: 3,
        pointerType: 'touch',
        clientX: 300,
        clientY: 100,
      }),
    )

    expect(gestures.gesturePhase.value).toBe('pinch')
    expect(config.startPanzoomSpring).not.toHaveBeenCalled()
    expect(config.mediaAreaRef.value?.releasePointerCapture).toHaveBeenCalledWith(3)

    gestures.onMediaPointerMove(
      new PointerEvent('pointermove', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 260,
        clientY: 100,
      }),
    )

    expect(config.setPanzoomImmediate).toHaveBeenCalled()
  })

  it('settles and releases pointer capture when pinch is cancelled', () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 100,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 200,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerMove(
      new PointerEvent('pointermove', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 260,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerCancel(
      new PointerEvent('pointercancel', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 260,
        clientY: 100,
      }),
    )

    expect(gestures.gesturePhase.value).toBe('idle')
    expect(config.startPanzoomSpring).toHaveBeenCalledWith(
      expect.any(Number),
      expect.objectContaining({ x: expect.any(Number), y: expect.any(Number) }),
      { tension: 190, friction: 20 },
    )
    expect(config.mediaAreaRef.value?.releasePointerCapture).toHaveBeenCalledWith(1)
    expect(config.mediaAreaRef.value?.releasePointerCapture).toHaveBeenCalledWith(2)
  })

  it('totally resets an active pinch when its owner is disposed', () => {
    const { config } = createGestureConfig(false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 11,
        pointerType: 'touch',
        clientX: 100,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 12,
        pointerType: 'touch',
        clientX: 200,
        clientY: 100,
      }),
    )
    expect(gestures.gesturePhase.value).toBe('pinch')

    gestures.disposeGestureState()

    expect(gestures.gesturePhase.value).toBe('idle')
    expect(config.mediaAreaRef.value?.releasePointerCapture).toHaveBeenCalledWith(11)
    expect(config.mediaAreaRef.value?.releasePointerCapture).toHaveBeenCalledWith(12)
  })

  it('ignores multi-touch when pinch zoom is disabled', async () => {
    const { config } = createGestureConfig(false, false)
    const gestures = useLightboxInputHandlers(config)

    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 1,
        pointerType: 'touch',
        clientX: 100,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerDown(
      new PointerEvent('pointerdown', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 200,
        clientY: 100,
      }),
    )
    gestures.onMediaPointerMove(
      new PointerEvent('pointermove', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 240,
        clientY: 100,
      }),
    )
    await gestures.onMediaPointerUp(
      new PointerEvent('pointerup', {
        pointerId: 2,
        pointerType: 'touch',
        clientX: 240,
        clientY: 100,
      }),
    )

    expect(gestures.gesturePhase.value).toBe('idle')
    expect(config.setPanzoomImmediate).not.toHaveBeenCalled()
    expect(config.goToNext).not.toHaveBeenCalled()
    expect(config.goToPrev).not.toHaveBeenCalled()
    expect(config.handleCloseGesture).not.toHaveBeenCalled()
  })
})
