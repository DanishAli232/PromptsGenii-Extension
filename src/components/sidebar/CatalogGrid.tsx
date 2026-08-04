import { useEffect, useMemo, useState } from 'react'
import { CatalogCard } from './CatalogCard'
import { Spinner } from '@/components/ui/spinner'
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
  /** The owning category is needed to place the bookmark in the right group. */
  onToggleBookmark: (maintitle: string, item: CatalogItem) => void
  onRetry: () => void
}

/**
 * v1's Filters / Templates layout: a row of category chips, then a 4-column
 * grid of 115px tiles for the selected category. Searching spans every
 * category, as it did in v1.
 */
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

  // Reset the selection when the underlying set changes.
  useEffect(() => setActiveIdx(0), [groups])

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
      <div className="flex h-40 items-center justify-center gap-2 text-fg-muted">
        <Spinner size={18} />
        <span className="text-[11px]">Loading…</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-2 px-6 text-center">
        <p className="text-[11px] text-fg-muted">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded bg-tabs2 px-3 py-1 text-[12px] font-medium text-fg transition-colors hover:bg-[rgb(56,58,102)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
      <div className="grid grid-cols-4 gap-1">
        {searchResults.map(({ item, group }, i) =>
          tile(item, `${group}:${item.title}-${i}`, group),
        )}
      </div>
    )
  }

  if (groups.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-[11px] text-fg-muted">{emptyLabel}</p>
    )
  }

  const active = groups[Math.min(activeIdx, groups.length - 1)]

  return (
    <>
      {/* Category chips — v1's tw-bg-tabs2 pills, active rgb(56,58,102) */}
      <div className="pg-scroll mb-1.5 flex max-h-[74px] flex-wrap gap-1 overflow-y-auto">
        {groups.map((group, idx) => (
          <button
            key={group.title}
            type="button"
            aria-pressed={idx === activeIdx}
            onClick={() => setActiveIdx(idx)}
            className={cn(
              'cursor-pointer rounded px-2 py-1 text-[12px] font-medium transition-colors',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              idx === activeIdx
                ? 'bg-[rgb(56,58,102)] text-fg'
                : 'bg-tabs2 text-fg-subtle hover:bg-[rgb(56,58,102)]',
            )}
          >
            {group.title}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-4 gap-1">
        {active.data.map((item, i) =>
          tile(item, `${active.title}:${item.title}-${i}`, active.title),
        )}
      </div>
    </>
  )
}
