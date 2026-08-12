import { useEffect, useMemo, useState } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { BookmarkFlag } from './BookmarkFlag'
import { cn } from '@/lib/utils'
import { CHECKOUT_URL } from '@/lib/config'
import { FREE_TEMPLATE_LIMIT } from '@/lib/plan'
import type { CatalogItem, TemplateGroup } from '@/lib/catalog-types'

interface TemplateGridProps {
  groups: TemplateGroup[]
  loading: boolean
  error: string | null
  search: string
  selectedTemplate: string
  bookmarks: string[]
  /** Pro users see every card unlocked; free users are capped at FREE_TEMPLATE_LIMIT per view. */
  paid: boolean
  onSelect: (item: CatalogItem, maintitle: string) => void
  onToggleBookmark: (maintitle: string, item: CatalogItem) => void
  onRetry: () => void
}

export function stripFlags(title: string): string {
  return title.replace(/--[\w\s,:;.-]+/g, '').replace(/,\s*$/, '').trim()
}

function openUpgrade() {
  window.open(CHECKOUT_URL, '_blank', 'noopener,noreferrer')
}

/** Single centered "Pro Plan" banner over a blurred grid — only the banner itself is clickable. */
function UnlockOverlay() {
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
          Subscribe to unlock all templates
        </span>
      </button>
    </div>
  )
}

/**
 * Redesigned as a fixed 3-column grid of square, glassy cards (was a
 * 2-column masonry). Same data, same selection/bookmark behavior — only the
 * layout and card chrome changed.
 *
 * Free-plan users see the first FREE_TEMPLATE_LIMIT cards in whichever
 * subgroup/search view they're looking at sharp as normal; the rest render
 * blurred behind a single centered "Subscribe to unlock all templates"
 * banner — only the banner itself is clickable, the blurred cards underneath
 * are inert.
 */
export function TemplateGrid({
  groups,
  loading,
  error,
  search,
  selectedTemplate,
  bookmarks,
  paid,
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

  const card = (item: CatalogItem, key: string, maintitle: string, index: number) => {
    const active = selectedTemplate === stripFlags(item.title)
    const dimmed = !paid && index >= FREE_TEMPLATE_LIMIT

    return (
      <div
        key={key}
        className={cn(
          'relative',
          dimmed && 'pointer-events-none blur-[3px] grayscale brightness-50 select-none',
        )}
      >
        <button
          type="button"
          onClick={() => onSelect(item, maintitle)}
          title={item.title}
          aria-pressed={active}
          className={cn(
            'group block aspect-square w-full cursor-pointer overflow-hidden rounded-xl border outline-none',
            'focus-visible:ring-2 focus-visible:ring-ring',
            active
              ? 'border-transparent ring-2 ring-magic-bright shadow-[0_0_16px_-2px_rgba(149,86,255,0.7)]'
              : 'border-white/10 hover:border-white/25',
          )}
        >
          <img
            src={item.image}
            alt=""
            loading="lazy"
            draggable={false}
            className="h-full w-full bg-[#383a40] object-cover transition-transform duration-300 group-hover:scale-110"
          />
          <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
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
        <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
          {[74, 46, 58, 52, 96, 54].map((w, i) => (
            <Skeleton
              key={i}
              className="h-[26px] rounded-full bg-white/5"
              style={{ width: w }}
            />
          ))}
        </div>
        <div className="mb-2.5 flex shrink-0 flex-wrap gap-1.5">
          {[54, 68, 60, 78].map((w, i) => (
            <Skeleton
              key={i}
              className="h-[22px] rounded-full bg-white/5"
              style={{ width: w }}
            />
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {Array.from({ length: 9 }, (_, i) => (
            <Skeleton
              key={i}
              className="aspect-square w-full rounded-xl bg-white/5"
              style={{ animationDelay: `${(i % 3) * 100}ms` }}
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
          className="cursor-pointer rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-[12px] font-medium text-fg backdrop-blur-sm transition-colors hover:bg-white/10"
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
    const locked = !paid && searchResults.length > FREE_TEMPLATE_LIMIT
    return (
      <div className="relative min-h-0 flex-1">
        <div className="pg-scroll h-full overflow-y-auto">
          <div className="grid grid-cols-3 gap-1.5">
            {searchResults.map(({ item, group }, i) =>
              card(item, `${group}:${i}`, group, i),
            )}
          </div>
        </div>
        {locked && <UnlockOverlay />}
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
  const locked = !paid && sub.data.length > FREE_TEMPLATE_LIMIT

  return (
    <>
      <div className="mb-2 flex shrink-0 flex-wrap gap-1.5">
        {groups.map((group, idx) => (
          <button
            key={group.title}
            type="button"
            aria-pressed={idx === mainIdx}
            onClick={() => setMainIdx(idx)}
            className={cn(
              'cursor-pointer rounded-[7px] border px-2.5 py-1 text-[11px] font-medium backdrop-blur-sm transition-all',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              idx === mainIdx
                ? 'border-transparent bg-[image:var(--pg-gradient)] text-white shadow-[0_0_10px_-2px_rgba(120,86,217,0.65)]'
                : 'border-white/10 bg-white/[0.04] text-fg-subtle hover:bg-white/10 hover:text-fg',
            )}
          >
            {group.title}
          </button>
        ))}
      </div>

      <div className="mb-2.5 flex shrink-0 flex-wrap gap-1.5">
        {main.subgroups.map((s, idx) => (
          <button
            key={s.subtitle}
            type="button"
            aria-pressed={idx === subIdx}
            onClick={() => setSubIdx(idx)}
            className={cn(
              'flex h-[22px] cursor-pointer items-center justify-center rounded-[7px] px-2.5',
              'text-[10px] font-medium tracking-[0.5px] transition-colors',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              idx === subIdx
                ? 'bg-white/10 text-magic-bright'
                : 'text-textcolor hover:bg-white/5 hover:text-fg',
            )}
          >
            {s.subtitle}
          </button>
        ))}
      </div>

      <div className="relative min-h-0 flex-1">
        <div className="pg-scroll h-full overflow-y-auto">
          <div className="grid grid-cols-3 gap-1.5">
            {sub.data.map((item, i) =>
              card(item, `${main.title}:${sub.subtitle}:${i}`, main.title, i),
            )}
          </div>
        </div>
        {locked && <UnlockOverlay />}
      </div>
    </>
  )
}