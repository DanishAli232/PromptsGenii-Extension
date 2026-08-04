import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'

/**
 * Replaces v1's three(!) pagination dependencies — react-paginate,
 * react-js-pagination and react-paginate-in-peace — all bundled at once.
 */
export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  if (pageCount <= 1) return null

  // A sliding window of five, clamped to the ends.
  const start = Math.max(0, Math.min(page - 2, pageCount - 5))
  const pages = Array.from(
    { length: Math.min(5, pageCount) },
    (_, i) => start + i,
  ).filter((p) => p >= 0 && p < pageCount)

  const step = (to: number) => () => onChange(Math.max(0, Math.min(pageCount - 1, to)))

  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-1.5 py-8">
      <button
        type="button"
        onClick={step(page - 1)}
        disabled={page === 0}
        aria-label="Previous page"
        className="grid size-9 cursor-pointer place-items-center rounded-lg border border-line text-fg-muted transition-colors hover:text-fg disabled:pointer-events-none disabled:opacity-40 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
      >
        <ChevronLeft size={16} />
      </button>

      {start > 0 && <span className="px-1 text-fg-muted">…</span>}

      {pages.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className={cn(
            'size-9 cursor-pointer rounded-lg border text-[13px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-magic-bright',
            p === page
              ? 'border-magic-bright bg-magic-bright/15 text-magic-bright'
              : 'border-line text-fg-muted hover:text-fg',
          )}
        >
          {p + 1}
        </button>
      ))}

      {start + pages.length < pageCount && <span className="px-1 text-fg-muted">…</span>}

      <button
        type="button"
        onClick={step(page + 1)}
        disabled={page >= pageCount - 1}
        aria-label="Next page"
        className="grid size-9 cursor-pointer place-items-center rounded-lg border border-line text-fg-muted transition-colors hover:text-fg disabled:pointer-events-none disabled:opacity-40 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
      >
        <ChevronRight size={16} />
      </button>
    </nav>
  )
}
