import { useCallback, useEffect, useRef, useState } from 'react'

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

interface SnapshotSelectorProps {
  /** Full-tab screenshot from captureVisibleTab, sized in device pixels. */
  fullImage: string
  onSelect: (croppedDataUrl: string) => void
  onCancel: () => void
}

/**
 * Full-screen drag-to-select overlay shown right after a Snapshot capture.
 * The background dims; the user drags a box over just the region they want,
 * and on mouse-up we crop the already-captured full-tab image to that
 * rectangle and hand back the crop as a new data URL.
 *
 * captureVisibleTab's PNG is sized in device pixels (it accounts for
 * devicePixelRatio/zoom), while mouse events report CSS pixels — so the
 * crop rect is scaled before it's applied, or selections would drift on any
 * screen that isn't at 100% zoom / 1x DPI.
 */
export function SnapshotSelector({
  fullImage,
  onSelect,
  onCancel,
}: SnapshotSelectorProps) {
  const [start, setStart] = useState<{ x: number; y: number } | null>(null)
  const [rect, setRect] = useState<Rect | null>(null)
  const busyRef = useRef(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onCancel])

  const onMouseDown = useCallback((e: React.MouseEvent) => {
    setStart({ x: e.clientX, y: e.clientY })
    setRect({ x: e.clientX, y: e.clientY, width: 0, height: 0 })
  }, [])

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!start) return
      const x = Math.min(start.x, e.clientX)
      const y = Math.min(start.y, e.clientY)
      const width = Math.abs(e.clientX - start.x)
      const height = Math.abs(e.clientY - start.y)
      setRect({ x, y, width, height })
    },
    [start],
  )

  const onMouseUp = useCallback(async () => {
    if (busyRef.current) return
    // A near-zero drag (a stray click, not a real selection) cancels rather
    // than sending a useless 1px sliver to the AI.
    if (!rect || rect.width < 4 || rect.height < 4) {
      setStart(null)
      setRect(null)
      return
    }
    busyRef.current = true

    const img = new Image()
    img.src = fullImage
    await img.decode()

    const scaleX = img.naturalWidth / window.innerWidth
    const scaleY = img.naturalHeight / window.innerHeight

    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(rect.width * scaleX))
    canvas.height = Math.max(1, Math.round(rect.height * scaleY))
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      onCancel()
      return
    }

    ctx.drawImage(
      img,
      rect.x * scaleX,
      rect.y * scaleY,
      rect.width * scaleX,
      rect.height * scaleY,
      0,
      0,
      canvas.width,
      canvas.height,
    )

    onSelect(canvas.toDataURL('image/png'))
  }, [rect, fullImage, onSelect, onCancel])

  return (
    <div
      className="fixed inset-0 z-[70] cursor-crosshair select-none"
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={() => void onMouseUp()}
    >
      {/* Dimmed backdrop is the captured screenshot itself, darkened — this
          is what the user is actually selecting from, and it's immune to
          the live page having changed (hover states, animations, etc.)
          between capture and this overlay mounting. */}
      <img
        src={fullImage}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover brightness-[0.45]"
      />

      {rect && (
        <>
          {/* The selection box: a clipped, undimmed copy of the same image,
              so only the chosen region reads at full brightness. */}
          <div
            className="absolute overflow-hidden border-2 border-magic"
            style={{
              left: rect.x,
              top: rect.y,
              width: rect.width,
              height: rect.height,
            }}
          >
            <img
              src={fullImage}
              alt=""
              className="pointer-events-none absolute h-screen w-screen max-w-none object-cover"
              style={{ left: -rect.x, top: -rect.y }}
            />
          </div>

          <span
            className="pointer-events-none absolute rounded bg-black/80 px-1.5 py-0.5 text-[11px] text-white"
            style={{ left: rect.x, top: Math.max(0, rect.y - 22) }}
          >
            {Math.round(rect.width)} × {Math.round(rect.height)}
          </span>
        </>
      )}

      <p className="pointer-events-none absolute top-4 left-1/2 -translate-x-1/2 rounded-md bg-black/80 px-3 py-1.5 text-[13px] text-white">
        Drag to select an area · Esc to cancel
      </p>
    </div>
  )
}