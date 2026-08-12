import { useEffect, useMemo, useRef, useState } from 'react'
import { CatalogCard } from './CatalogCard'
import { Skeleton } from '@/components/ui/skeleton'
import { cn } from '@/lib/utils'
import { CHECKOUT_URL } from '@/lib/config'
import { FREE_FILTER_LIMIT } from '@/lib/plan'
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
  /** Pro users see every card unlocked; free users are capped at FREE_FILTER_LIMIT per view. */
  paid: boolean
  /** Noun used in the overlay copy, e.g. "filters" or "bookmarks". */
  label?: string
  onToggle: (item: CatalogItem) => void
  onWeightChange: (title: string, weight: string) => void
  onToggleBookmark: (maintitle: string, item: CatalogItem) => void
  onRetry: () => void
}

function openUpgrade() {
  window.open(CHECKOUT_URL, '_blank', 'noopener,noreferrer')
}

/** Single centered "Pro Plan" banner over a blurred grid — only the banner itself is clickable. */
function UnlockOverlay({ label }: { label: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
      <button
        type="button"
        onClick={openUpgrade}
        className="pointer-events-auto flex cursor-pointer flex-col items-center gap-2 rounded-xl px-4 py-3 text-center outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="rounded-[6px] bg-[image:var(--pg-gradient)] px-3 py-1 text-[11px] font-semibold text-white shadow-[0_0_10px_-2px_rgba(120,86,217,0.65)]">
          Pro Plan
        </span>
        <span className="text-[13px] font-medium text-white drop-shadow-md">
          Subscribe to unlock all {label}
        </span>
      </button>
    </div>
  )
}

export function CatalogGrid({
  groups,
  loading,
  error,
  search,
  selected,
  bookmarks,
  emptyLabel,
  paid,
  label = 'filters',
  onToggle,
  onWeightChange,
  onToggleBookmark,
  onRetry,
}: CatalogGridProps) {
  const [activeIdx, setActiveIdx] = useState(0)
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => setActiveIdx(0), [groups])

  // Reset scroll position whenever the page changes
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = 0
  }, [activeIdx])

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

  const tile = (item: CatalogItem, key: string, maintitle: string, index: number) => {
    const dimmed = !paid && index >= FREE_FILTER_LIMIT
    return (
      <div
        key={key}
        className={cn(dimmed && 'pointer-events-none blur-[3px] grayscale brightness-50 select-none')}
      >
        <CatalogCard
          item={item}
          selected={selected.some((f) => f.text === item.title)}
          bookmarked={bookmarks.includes(item.title)}
          weight={weightOf(item.title)}
          onToggle={() => onToggle(item)}
          onWeightChange={(w) => onWeightChange(item.title, w)}
          onToggleBookmark={() => onToggleBookmark(maintitle, item)}
        />
      </div>
    )
  }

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
    if (searchResults.length === 0) {
      return (
        <p className="px-4 py-10 text-center text-[11px] text-fg-muted">
          Nothing matches “{search}”.
        </p>
      )
    }
    const locked = !paid && searchResults.length > FREE_FILTER_LIMIT
    return (
      <div className="relative min-h-0 flex-1">
        <div className="pg-scroll h-full overflow-y-auto">
          <div className="grid grid-cols-4 gap-1.5">
            {searchResults.map(({ item, group }, i) =>
              tile(item, `${group}:${item.title}-${i}`, group, i),
            )}
          </div>
        </div>
        {locked && <UnlockOverlay label={label} />}
      </div>
    )
  }

  if (groups.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-[11px] text-fg-muted">{emptyLabel}</p>
    )
  }

  const active = groups[Math.min(activeIdx, groups.length - 1)]
  const locked = !paid && active.data.length > FREE_FILTER_LIMIT

  return (
    <>
      {groups.length > 1 && (
        <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
          {groups.map((group, idx) => (
            <button
              key={group.title}
              type="button"
              aria-pressed={idx === activeIdx}
              onClick={() => setActiveIdx(idx)}
              className={cn(
                'cursor-pointer rounded-[7px] border px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm transition-all',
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
          className="pg-scroll h-full overflow-y-auto"
        >
          <div className="grid grid-cols-4 gap-1.5">
            {active.data.map((item, i) =>
              tile(item, `${active.title}:${item.title}-${i}`, active.title, i),
            )}
          </div>
        </div>
        {locked && <UnlockOverlay label={label} />}
      </div>
    </>
  )
}