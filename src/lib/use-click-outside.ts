import { useEffect, type RefObject } from 'react'

/**
 * Replaces v1's `react-detect-click-outside` (last published 2021).
 *
 * The important difference is `event.composedPath()`: inside a shadow root a
 * click's `target` is retargeted to the host, so the usual
 * `ref.current.contains(e.target)` test reports "outside" for every click and
 * menus close the instant you touch them. composedPath() sees through the
 * boundary.
 */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  handler: () => void,
  enabled = true,
): void {
  useEffect(() => {
    if (!enabled) return

    const onPointerDown = (event: Event) => {
      const el = ref.current
      if (!el) return
      if (event.composedPath().includes(el)) return
      handler()
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') handler()
    }

    // Events bubble out of the shadow root, so a document-level capture
    // listener still sees them.
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown, true)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown, true)
    }
  }, [ref, handler, enabled])
}
