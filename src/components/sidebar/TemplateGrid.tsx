import { useEffect, useMemo, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { BookmarkFlag } from './BookmarkFlag'
import { cn } from '@/lib/utils'
import type { CatalogItem, TemplateGroup } from '@/lib/catalog-types'

interface TemplateGridProps {
  groups: TemplateGroup[]
  loading: boolean
  error: string | null
  search: string
  selectedTemplate: string
  bookmarks: string[]
  onSelect: (item: CatalogItem, maintitle: string) => void
  onToggleBookmark: (maintitle: string, item: CatalogItem) => void
  onRetry: () => void
}

/**
 * Template titles carry the whole prompt, Midjourney flags and all. v1 stripped
 * the flags before inserting: item.title.replace(/--[\w\s,:;.-]+/g, "")
 */
export function stripFlags(title: string): string {
  return title.replace(/--[\w\s,:;.-]+/g, '').replace(/,\s*$/, '').trim()
}

/**
 * v1's Templates tab: main-category chips, a second row of sub-category chips,
 * then a two-column masonry of full-width images at their natural height.
 * Filters use a flat 4-column grid instead — the two tabs never shared a
 * layout, which is what made them look wrong when built from one component.
 */
export function TemplateGrid({
  groups,
  loading,
  error,
  search,
  selectedTemplate,
  bookmarks,
  onSelect,
  onToggleBookmark,
  onRetry,
}: TemplateGridProps) {
  const [mainIdx, setMainIdx] = useState(0)
  const [subIdx, setSubIdx] = useState(0)

  useEffect(() => {
    setMainIdx(0)
    setSubIdx(0)
  }, [groups])

  useEffect(() => setSubIdx(0), [mainIdx])

  const query = search.trim().toLowerCase()

  const searchResults = useMemo(() => {
    if (!query) return null
    return groups.flatMap((g) =>
      g.subgroups.flatMap((sub) =>
        sub.data
          .filter((item) => item.title?.toLowerCase().includes(query))
          .map((item) => ({ item, group: g.title })),
      ),
    )
  }, [groups, query])

  const card = (item: CatalogItem, key: string, maintitle: string) => {
    const active = selectedTemplate === stripFlags(item.title)
    return (
      <div key={key} className="relative mb-1 break-inside-avoid">
        <button
          type="button"
          onClick={() => onSelect(item, maintitle)}
          title={item.title}
          aria-pressed={active}
          className={cn(
            'block w-full cursor-pointer overflow-hidden rounded outline-none',
            'focus-visible:ring-2 focus-visible:ring-ring',
            active && 'ring-2 ring-magic',
          )}
        >
          {/* min-height reserves space before the image loads; without it 100+
              cards collapse to zero height and their bookmark flags stack into
              a solid line. */}
          <img
            src={item.image}
            alt=""
            loading="lazy"
            draggable={false}
            className="min-h-[90px] w-full bg-[#383a40]"
          />
        </button>

        <button
          type="button"
          onClick={() => onToggleBookmark(maintitle, item)}
          aria-label={
            bookmarks.includes(item.title)
              ? `Remove bookmark`
              : `Bookmark this template`
          }
          className="absolute top-1.5 right-1.5 cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <BookmarkFlag active={bookmarks.includes(item.title)} />
        </button>
      </div>
    )
  }

  if (loading) {
    return (
      <>
        <div className="mb-1.5 flex shrink-0 flex-wrap gap-1">
          {[74, 46, 58, 52, 96, 54].map((w, i) => (
            <Skeleton key={i} className="h-[26px] rounded" style={{ width: w }} />
          ))}
        </div>
        <div className="mb-2 flex shrink-0 flex-wrap gap-1">
          {[54, 68, 60, 78].map((w, i) => (
            <Skeleton key={i} className="h-[23px] rounded" style={{ width: w }} />
          ))}
        </div>
        <div className="columns-2 gap-1">
          {[150, 210, 180, 240, 165, 195].map((h, i) => (
            <Skeleton
              key={i}
              className="mb-1 w-full rounded"
              style={{ height: h, animationDelay: `${(i % 2) * 120}ms` }}
            />
          ))}
        </div>
      </>
    )
  }

  if (error) {
    return (
      <div className="flex h-40 flex-col items-center justify-center gap-2 px-6 text-center">
        <p className="text-[11px] text-fg-muted">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="cursor-pointer rounded bg-tabs2 px-3 py-1 text-[12px] font-medium text-fg transition-colors hover:bg-[rgb(56,58,102)]"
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
      <div className="pg-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="columns-2 gap-1">
          {searchResults.map(({ item, group }, i) =>
            card(item, `${group}:${i}`, group),
          )}
        </div>
      </div>
    )
  }

  if (groups.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-[11px] text-fg-muted">
        No templates available yet.
      </p>
    )
  }

  const main = groups[Math.min(mainIdx, groups.length - 1)]
  const sub = main.subgroups[Math.min(subIdx, main.subgroups.length - 1)]

  return (
    <>
      {/* Main categories — tabs2 pills, active rgb(56,58,102) */}
      <div className="mb-1.5 flex shrink-0 flex-wrap gap-1">
        {groups.map((group, idx) => (
          <button
            key={group.title}
            type="button"
            aria-pressed={idx === mainIdx}
            onClick={() => setMainIdx(idx)}
            className={cn(
              'cursor-pointer rounded px-2 py-1 text-[12px] font-medium transition-colors',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              idx === mainIdx
                ? 'bg-[rgb(56,58,102)] text-fg'
                : 'bg-tabs2 text-fg-subtle hover:bg-[rgb(56,58,102)]',
            )}
          >
            {group.title}
          </button>
        ))}
      </div>

      {/* Sub-categories — text only, #BFBFBF, active #565cd5 */}
      <div className="mb-2 flex shrink-0 flex-wrap gap-x-1 gap-y-0.5">
        {main.subgroups.map((s, idx) => (
          <button
            key={s.subtitle}
            type="button"
            aria-pressed={idx === subIdx}
            onClick={() => setSubIdx(idx)}
            className={cn(
              'flex h-[23px] cursor-pointer items-center justify-center rounded px-2 py-1',
              'text-[10px] font-medium tracking-[1px] transition-colors',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              idx === subIdx
                ? 'text-[#565cd5]'
                : 'text-[#BFBFBF] hover:text-[#565cd5]',
            )}
          >
            {s.subtitle}
          </button>
        ))}
      </div>

      <div className="pg-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="columns-2 gap-1">
          {sub.data.map((item, i) =>
            card(item, `${main.title}:${sub.subtitle}:${i}`, main.title),
          )}
        </div>
      </div>
    </>
  )
}
