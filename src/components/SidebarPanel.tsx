import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import {
  Check,
  Copy,
  CornerDownLeft,
  PanelLeft,
  PanelRight,
  Search,
  Settings,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { SEED_PROMPTS } from '@/lib/prompts'
import { asset, ASSETS } from '@/lib/assets'
import { cn } from '@/lib/utils'
import { rpc } from '@/lib/rpc'
import { MAX_WIDTH, MIN_WIDTH, type Side } from '@/lib/types'

interface SidebarPanelProps {
  open: boolean
  side: Side
  width: number
  onWidthChange: (width: number) => void
  onWidthCommit: (width: number) => void
  onSideChange: (side: Side) => void
  onClose: () => void
  /** Write text into whatever the user had focused on the page before opening. */
  onInsert: (text: string) => boolean
}

export function SidebarPanel({
  open,
  side,
  width,
  onWidthChange,
  onWidthCommit,
  onSideChange,
  onClose,
  onInsert,
}: SidebarPanelProps) {
  const panelRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [insertedId, setInsertedId] = useState<string | null>(null)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return SEED_PROMPTS
    return SEED_PROMPTS.filter((p) =>
      `${p.title} ${p.tag} ${p.body}`.toLowerCase().includes(q),
    )
  }, [query])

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

  async function copy(id: string, body: string) {
    try {
      await navigator.clipboard.writeText(body)
    } catch {
      // Clipboard can be blocked by the page's permissions policy — fall back.
      const ta = document.createElement('textarea')
      ta.value = body
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }
    setCopiedId(id)
    window.setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 1400)
  }

  function insert(id: string, body: string) {
    if (!onInsert(body)) return
    setInsertedId(id)
    window.setTimeout(() => setInsertedId((c) => (c === id ? null : c)), 1400)
  }

  // ── Drag-to-resize ──────────────────────────────────────────────────────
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

  const DockIcon = side === 'right' ? PanelLeft : PanelRight

  return (
    <aside
      ref={panelRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="false"
      aria-label="PromptsGenii sidebar"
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
      {/* Resize handle, on the edge facing the page. */}
      <div
        onPointerDown={startResize}
        onPointerMove={onResizeMove}
        onPointerUp={endResize}
        onPointerCancel={endResize}
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        className={cn(
          'absolute top-0 bottom-0 z-10 w-1.5 cursor-ew-resize bg-transparent transition-colors hover:bg-magic/40',
          side === 'right' ? 'left-0' : 'right-0',
        )}
      />

      <header className="flex items-center gap-2 border-b border-line px-4 py-3">
        <img
          src={asset(ASSETS.wordmark)}
          alt="PromptsGenii"
          className="h-7 w-auto shrink-0 object-contain object-left"
        />
        <div className="flex-1" />
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={`Dock to the ${side === 'right' ? 'left' : 'right'}`}
          title={`Dock to the ${side === 'right' ? 'left' : 'right'}`}
          onClick={() => onSideChange(side === 'right' ? 'left' : 'right')}
        >
          <DockIcon />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Open settings"
          title="Settings"
          onClick={() => void rpc('ui.openOptions')}
        >
          <Settings />
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Close sidebar"
          title="Close  (Esc)"
          onClick={onClose}
        >
          <X />
        </Button>
      </header>

      <div className="relative px-4 py-3">
        <Search className="pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-1/2 text-fg-muted" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search prompts…"
          aria-label="Search prompts"
          className="pl-9"
        />
      </div>

      <div className="pg-scroll flex-1 space-y-2 overflow-y-auto px-4 pb-4">
        {results.length === 0 && (
          <p className="px-1 py-8 text-center text-xs text-fg-muted">
            Nothing matches “{query}”.
          </p>
        )}

        {results.map((p) => (
          <article
            key={p.id}
            className="group rounded-lg border border-line bg-tabs1 p-3 transition-colors hover:border-magic/50"
          >
            <div className="mb-1 flex items-center gap-2">
              <h3 className="min-w-0 flex-1 truncate text-sm font-medium">{p.title}</h3>
              <span className="shrink-0 rounded-full bg-texttabs px-2 py-0.5 text-[10px] font-medium text-fg-subtle">
                {p.tag}
              </span>
            </div>
            <p className="line-clamp-3 text-xs leading-relaxed text-fg-muted">
              {p.body}
            </p>
            <div className="mt-2.5 flex gap-2">
              <Button size="sm" onClick={() => insert(p.id, p.body)}>
                {insertedId === p.id ? <Check /> : <CornerDownLeft />}
                {insertedId === p.id ? 'Inserted' : 'Insert'}
              </Button>
              <Button size="sm" variant="outline" onClick={() => copy(p.id, p.body)}>
                {copiedId === p.id ? <Check /> : <Copy />}
                {copiedId === p.id ? 'Copied' : 'Copy'}
              </Button>
            </div>
          </article>
        ))}
      </div>

      <footer className="border-t border-line px-4 py-2.5 text-[11px] text-fg-muted">
        <kbd className="rounded border border-line bg-search px-1.5 py-0.5">Alt</kbd>
        {' + '}
        <kbd className="rounded border border-line bg-search px-1.5 py-0.5">Shift</kbd>
        {' + '}
        <kbd className="rounded border border-line bg-search px-1.5 py-0.5">S</kbd>{' '}
        toggles this panel ·{' '}
        <kbd className="rounded border border-line bg-search px-1.5 py-0.5">Esc</kbd>{' '}
        closes
      </footer>
    </aside>
  )
}
