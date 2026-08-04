import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { MAX_WIDTH, MIN_WIDTH, type Side } from '@/lib/types'

interface SidebarPanelProps {
  open: boolean
  side: Side
  width: number
  onWidthChange: (width: number) => void
  onWidthCommit: (width: number) => void
  children: ReactNode
}

/**
 * The sliding shell: position, size, resize handle and the open/close
 * transition. v1 hard-coded a 525px panel; the width is now draggable and
 * persisted, but defaults to 525 so it opens exactly as before.
 */
export function SidebarPanel({
  open,
  side,
  width,
  onWidthChange,
  onWidthCommit,
  children,
}: SidebarPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  // Move focus into the panel when it opens, and hand it back on close.
  useEffect(() => {
    if (!open) return
    const restore = document.activeElement as HTMLElement | null
    const id = window.setTimeout(() => panelRef.current?.focus(), 60)
    return () => {
      window.clearTimeout(id)
      restore?.focus?.()
    }
  }, [open])

  const dragging = useRef(false)
  function startResize(e: React.PointerEvent<HTMLDivElement>) {
    dragging.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    e.preventDefault()
  }
  function onResizeMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return
    const next = side === 'right' ? window.innerWidth - e.clientX : e.clientX
    onWidthChange(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(next))))
  }
  function endResize(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragging.current) return
    dragging.current = false
    e.currentTarget.releasePointerCapture(e.pointerId)
    onWidthCommit(width)
  }

  const style: CSSProperties = {
    width,
    ...(side === 'right' ? { right: 0 } : { left: 0 }),
    transform: open
      ? 'translateX(0)'
      : `translateX(${side === 'right' ? '100%' : '-100%'})`,
  }

  return (
    <aside
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-label="PromptsGenii"
      aria-hidden={!open}
      inert={!open || undefined}
      style={style}
      className={cn(
        'fixed top-0 bottom-0 flex flex-col overflow-hidden bg-primary text-fg outline-none',
        'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]',
        side === 'right'
          ? 'rounded-l border-l border-double border-line shadow-[-12px_0_36px_-18px_rgb(0_0_0/0.7)]'
          : 'rounded-r border-r border-double border-line shadow-[12px_0_36px_-18px_rgb(0_0_0/0.7)]',
      )}
    >
      <div
        onPointerDown={startResize}
        onPointerMove={onResizeMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        className={cn(
          'absolute top-0 bottom-0 z-30 w-1.5 cursor-ew-resize bg-transparent transition-colors hover:bg-magic/40',
          side === 'right' ? 'left-0' : 'right-0',
        )}
      />

      {children}
    </aside>
  )
}
