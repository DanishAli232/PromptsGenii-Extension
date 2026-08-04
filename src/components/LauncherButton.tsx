import { useState, type CSSProperties } from 'react'
import { ChevronsLeft, ChevronsRight, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Side } from '@/lib/types'

interface LauncherButtonProps {
  open: boolean
  side: Side
  /** Panel width, so the button can step aside instead of sitting on top of it. */
  offset: number
  logoUrl: string
  onClick: () => void
  /** v1 let you dismiss the widget from the page via a small × on hover. */
  onHide: () => void
}

/**
 * The floating launcher, carried over from v1: a 40px near-black disc pinned
 * 100px up from the bottom edge, showing the logo when closed and a double
 * chevron when open. It slides inward by the panel width so it always sits
 * against the panel's outer edge (v1 hard-coded right-[515px] for its fixed
 * 525px panel; here it tracks the configured width).
 */
export function LauncherButton({
  open,
  side,
  offset,
  logoUrl,
  onClick,
  onHide,
}: LauncherButtonProps) {
  const [hovered, setHovered] = useState(false)

  // v1 parked the button 10px inside the panel's outer edge.
  const shift = open ? offset - 10 : 0
  const style: CSSProperties =
    side === 'right'
      ? { right: '20px', transform: `translateX(${-shift}px)` }
      : { left: '20px', transform: `translateX(${shift}px)` }

  const Chevron = side === 'right' ? ChevronsRight : ChevronsLeft

  return (
    <div
      className="fixed bottom-[100px] p-2 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
      style={style}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <div className="relative">
        <button
          type="button"
          onClick={onClick}
          aria-expanded={open}
          aria-label={open ? 'Close PromptsGenii sidebar' : 'Open PromptsGenii sidebar'}
          title={`${open ? 'Close' : 'Open'} PromptsGenii  (Alt+Shift+S)`}
          className={cn(
            'grid size-10 cursor-pointer place-items-center overflow-hidden rounded-full',
            'border border-double border-line bg-primary text-white',
            'shadow-[0_6px_20px_-6px_rgb(0_0_0/0.6)]',
            'transition-[opacity,transform,box-shadow] duration-300',
            'hover:scale-105 active:scale-95',
            'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-primary',
            // v1 kept the closed launcher at 40% until hovered, so it stays
            // out of the way of the page underneath.
            open || hovered ? 'opacity-100' : 'opacity-40',
          )}
        >
          {open ? (
            <Chevron className="size-4" />
          ) : (
            <img src={logoUrl} alt="" className="size-[38px] object-contain" />
          )}
        </button>

        {!open && hovered && (
          <button
            type="button"
            onClick={onHide}
            aria-label="Hide the PromptsGenii button on pages"
            title="Hide this button"
            className={cn(
              'absolute -top-1 -right-1 grid size-[18px] cursor-pointer place-items-center rounded-full',
              'bg-black/30 text-white transition-colors hover:bg-black/60',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
            )}
          >
            <X className="size-3" />
          </button>
        )}
      </div>
    </div>
  )
}
