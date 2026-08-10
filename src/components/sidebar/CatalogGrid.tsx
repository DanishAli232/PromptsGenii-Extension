import { useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { CatalogCard } from './CatalogCard'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import type { CatalogGroup, CatalogItem } from '@/lib/catalog-types'
import type { PromptFilter } from '@/lib/prompt-model'

interface CatalogGridProps {
  groups: CatalogGroup[]
  loading: boolean
  error: string | null
  search: string
  selected: PromptFilter[]
  bookmarks: string[]
  emptyLabel: string
  onToggle: (item: CatalogItem) => void
  onWeightChange: (title: string, weight: string) => void
  onToggleBookmark: (maintitle: string, item: CatalogItem) => void
  onRetry: () => void
}

/**
 * Builds a compact page list with ellipses, e.g. for 14 pages on page 1:
 * [1, 2, 3, '…', 14]. Always keeps first, last, and a window around current.
 */
function pageWindow(total: number, current: number): (number | '…')[] {
  const pages = new Set([0, total - 1, current - 1, current, current + 1])
  const sorted = [...pages].filter((p) => p >= 0 && p < total).sort((a, b) => a - b)
  const out: (number | '…')[] = []
  sorted.forEach((p, i) => {
    if (i > 0 && p - (sorted[i - 1] as number) > 1) out.push('…')
    out.push(p)
  })
  return out
}

export function CatalogGrid({
  groups,
  loading,
  error,
  search,
  selected,
  bookmarks,
  emptyLabel,
  onToggle,
  onWeightChange,
  onToggleBookmark,
  onRetry,
}: CatalogGridProps) {
  const [activeIdx, setActiveIdx] = useState(0)
  const [nearBottom, setNearBottom] = useState(false)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => setActiveIdx(0), [groups])

  // Reset scroll position and re-check bottom-proximity whenever the page
  // changes, since a short category shouldn't leave a stale "near bottom".
  useEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.scrollTop = 0
    checkBottom(el)
  }, [activeIdx])

  function checkBottom(el: HTMLDivElement) {
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight
    setNearBottom(distance < 48)
  }

  const query = search.trim().toLowerCase()

  const searchResults = useMemo(() => {
    if (!query) return null
    return groups.flatMap((g) =>
      g.data
        .filter((item) => item.title?.toLowerCase().includes(query))
        .map((item) => ({ item, group: g.title })),
    )
  }, [groups, query])

  const weightOf = (title: string) =>
    selected.find((f) => f.text === title)?.weight ?? ''

  const tile = (item: CatalogItem, key: string, maintitle: string) => (
    <CatalogCard
      key={key}
      item={item}
      selected={selected.some((f) => f.text === item.title)}
      bookmarked={bookmarks.includes(item.title)}
      weight={weightOf(item.title)}
      onToggle={() => onToggle(item)}
      onWeightChange={(w) => onWeightChange(item.title, w)}
      onToggleBookmark={() => onToggleBookmark(maintitle, item)}
    />
  )

  if (loading) {
    return (
      <>
        <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
          {[74, 46, 58, 52, 96, 54].map((w, i) => (
            <Skeleton
              key={i}
              className="h-[26px] rounded-full bg-white/5"
              style={{ width: w }}
            />
          ))}
        </div>
        <div className="grid min-h-0 flex-1 grid-cols-3 gap-1.5 overflow-hidden">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton
              key={i}
              className="aspect-square w-full rounded-xl bg-white/5"
              style={{ animationDelay: `${(i % 3) * 90}ms` }}
            />
          ))}
        </div>
      </>
    )
  }

  if (error) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-[11px] text-fg-muted">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[12px] font-medium text-fg backdrop-blur-sm transition-colors hover:bg-white/10 outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Try again
        </button>
      </div>
    )
  }

  if (searchResults) {
    return searchResults.length === 0 ? (
      <p className="px-4 py-10 text-center text-[11px] text-fg-muted">
        Nothing matches “{search}”.
      </p>
    ) : (
      <div className="pg-scroll-hidden min-h-0 flex-1 overflow-y-auto">
        <div className="grid grid-cols-4 gap-1.5">
          {searchResults.map(({ item, group }, i) =>
            tile(item, `${group}:${item.title}-${i}`, group),
          )}
        </div>
      </div>
    )
  }

  if (groups.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-[11px] text-fg-muted">{emptyLabel}</p>
    )
  }

  const active = groups[Math.min(activeIdx, groups.length - 1)]
  const pages = pageWindow(groups.length, activeIdx)

  return (
    <>
      {/* Tag row — one tag per group, jumps straight to that group's page.
          Restored alongside the pagination pill rather than replacing it:
          tags give direct access to a known category, the pill is for
          browsing sequentially. */}
      {groups.length > 1 && (
        <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
          {groups.map((group, idx) => (
            <button
              key={group.title}
              type="button"
              aria-pressed={idx === activeIdx}
              onClick={() => setActiveIdx(idx)}
              className={cn(
                'cursor-pointer rounded-[10px] border px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm transition-all',
                'outline-none focus-visible:ring-2 focus-visible:ring-ring',
                idx === activeIdx
                  ? 'border-transparent bg-[image:var(--pg-gradient)] text-white shadow-[0_0_10px_-2px_rgba(120,86,217,0.65)]'
                  : 'border-white/10 bg-white/[0.04] text-fg-subtle hover:bg-white/10 hover:text-fg',
              )}
            >
              {group.title}
            </button>
          ))}
        </div>
      )}

      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={(e) => checkBottom(e.currentTarget)}
          className="pg-scroll-hidden h-full overflow-y-auto pb-11"
        >
          <div className="grid grid-cols-4 gap-1.5">
            {active.data.map((item, i) =>
              tile(item, `${active.title}:${item.title}-${i}`, active.title),
            )}
          </div>
        </div>

        {/* {groups.length > 1 && (
          <div
            className={cn(
              'pointer-events-none absolute inset-x-0 bottom-1.5 flex justify-center transition-all duration-300',
              nearBottom
                ? 'translate-y-0 opacity-100'
                : 'pointer-events-none translate-y-1.5 opacity-0',
            )}
          >
            <div
              className={cn(
                'flex items-center gap-0.5 rounded-full border border-white/10 bg-[#1a1b24]/90 p-[2px]',
                'shadow-[0_8px_24px_-6px_rgba(0,0,0,0.6),0_0_16px_-4px_rgba(120,86,217,0.4)] backdrop-blur-xl',
                nearBottom && 'pointer-events-auto',
              )}
            >
              <button
                type="button"
                aria-label="Previous category"
                disabled={activeIdx === 0}
                onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                className="grid size-6 cursor-pointer place-items-center rounded-full text-textcolor transition-colors hover:bg-white/10 hover:text-fg disabled:pointer-events-none disabled:opacity-30 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronLeft size={13} />
              </button>

              {pages.map((p, i) =>
                p === '…' ? (
                  <span
                    key={`ellipsis-${i}`}
                    className="grid size-6 place-items-center text-[11px] text-textcolor"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={groups[p].title}
                    type="button"
                    title={groups[p].title}
                    aria-current={p === activeIdx}
                    onClick={() => setActiveIdx(p)}
                    className={cn(
                      'grid size-6 shrink-0 cursor-pointer place-items-center rounded-full text-[11px] font-medium transition-all',
                      'outline-none focus-visible:ring-2 focus-visible:ring-ring',
                      p === activeIdx
                        ? 'bg-[image:var(--pg-gradient)] text-white shadow-[0_0_10px_-2px_rgba(120,86,217,0.7)]'
                        : 'text-textcolor hover:bg-white/10 hover:text-fg',
                    )}
                  >
                    {p + 1}
                  </button>
                ),
              )}

              <button
                type="button"
                aria-label="Next category"
                disabled={activeIdx === groups.length - 1}
                onClick={() => setActiveIdx((i) => Math.min(groups.length - 1, i + 1))}
                className="grid size-6 cursor-pointer place-items-center rounded-full text-textcolor transition-colors hover:bg-white/10 hover:text-fg disabled:pointer-events-none disabled:opacity-30 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )} */}
      </div>
    </>
  )
}