import type { ComputedRef, Ref } from 'vue'
import type { PanState } from '../../core/types'

const TRACKPAD_WHEEL_THROTTLE_MS = 200
const MOUSE_WHEEL_THROTTLE_MS = 45

type KeyboardWheelConfig = {
  direction?: Readonly<Ref<'ltr' | 'rtl'>>
  isOpen: Readonly<Ref<boolean>>
  animating: Readonly<Ref<boolean>>
  isZoomedIn: ComputedRef<boolean>
  transitionInProgress: ComputedRef<boolean>
  getCurrentScale: () => number
  getCurrentPan: () => PanState
  setCurrentPanImmediate: (pan: PanState, syncRefs?: boolean) => void
  clampPan: (pan: PanState, zoom?: number) => PanState
  applyWheelZoom: (event: WheelEvent) => void
  toggleZoom: (clientPoint?: { x: number; y: number }) => void
  goToNext: () => void
  goToPrev: () => void
  goToFirst: () => void
  goToLast: () => void
}

function isEditableKeyTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  return (
    target.isContentEditable ||
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement
  )
}

/** The wheel scrolls a caption that is longer than its room, instead of zooming the photo. */
function isScrollableCaption(target: EventTarget | null) {
  const caption = target instanceof Element && target.closest('[data-np-motion="caption"]')
  return !!caption && caption.scrollHeight > caption.clientHeight
}

/** Keyboard and wheel input are stateless with respect to pointer sessions. */
export function createKeyboardWheelHandlers(config: KeyboardWheelConfig) {
  let lastWheelTime = 0

  function onWheel(event: WheelEvent) {
    if (!config.isOpen.value || config.animating.value) return
    // A trackpad pinch arrives as a wheel with Ctrl; unhandled, it would zoom the whole page.
    if (!event.ctrlKey && isScrollableCaption(event.target)) return

    const now = performance.now()
    const isTrackpad = Math.abs(event.deltaY) < 100 && Math.abs(event.deltaX) < 100
    const throttleMs = isTrackpad ? TRACKPAD_WHEEL_THROTTLE_MS : MOUSE_WHEEL_THROTTLE_MS
    if (now - lastWheelTime < throttleMs) {
      event.preventDefault()
      return
    }

    lastWheelTime = now
    event.preventDefault()
    config.applyWheelZoom(event)
  }

  function onKeydown(event: KeyboardEvent) {
    if (!config.isOpen.value) return
    if (event.defaultPrevented || isEditableKeyTarget(event.target)) return

    if (config.animating.value) return
    if (event.key === 'z' || event.key === 'Z') {
      config.toggleZoom()
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      config.goToFirst()
      return
    }
    if (event.key === 'End') {
      event.preventDefault()
      config.goToLast()
      return
    }

    const baseDirection = event.key === 'ArrowRight' ? -1 : event.key === 'ArrowLeft' ? 1 : 0
    const rtl = config.direction?.value === 'rtl'
    const direction = rtl ? -baseDirection : baseDirection
    const vertical = event.key === 'ArrowDown' ? -1 : event.key === 'ArrowUp' ? 1 : 0
    if (!direction && !vertical) return

    if (config.isZoomedIn.value) {
      const pan = config.getCurrentPan()
      config.setCurrentPanImmediate(
        config.clampPan(
          { x: pan.x + direction * 80, y: pan.y + vertical * 80 },
          config.getCurrentScale(),
        ),
      )
      return
    }

    // Up and down only pan; they do not change the photo.
    if (!direction) return
    if (config.transitionInProgress.value) return
    if (direction < 0) config.goToNext()
    else config.goToPrev()
  }

  return { onWheel, onKeydown }
}
