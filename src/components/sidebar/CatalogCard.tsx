import { useState } from 'react'
import { BookmarkFlag } from './BookmarkFlag'
import { cn } from '@/lib/utils'
import type { CatalogItem } from '@/lib/catalog-types'

interface CatalogCardProps {
  item: CatalogItem
  selected: boolean
  bookmarked: boolean
  weight: string
  onToggle: () => void
  onWeightChange: (weight: string) => void
  onToggleBookmark: () => void
}

/**
 * A 115px image tile — v1's FilterCard. Selecting it adds the title to the
 * prompt; the weight box (v1 revealed it on hover) appends Midjourney's
 * `::n` multiplier.
 *
 * This component has no knowledge of plan/lock state — CatalogGrid handles
 * dimming/disabling locked cards by wrapping them from the outside, so this
 * stays a plain, reusable tile.
 */
export function CatalogCard({
  item,
  selected,
  bookmarked,
  weight,
  onToggle,
  onWeightChange,
  onToggleBookmark,
}: CatalogCardProps) {
  const [editingWeight, setEditingWeight] = useState(false)
  const [draft, setDraft] = useState(weight)

  function commit() {
    setEditingWeight(false)
    onWeightChange(draft)
  }

  return (
    <div className="group relative h-[115px] overflow-hidden rounded-[13px]">
      <img
        src={item.image}
        alt=""
        loading="lazy"
        draggable={false}
        className="size-full bg-[#383a6661] object-cover"
      />

      {/* Selection / hover scrim */}
      <button
        type="button"
        onClick={onToggle}
        title={item.title}
        aria-pressed={selected}
        className={cn(
          'absolute inset-0 cursor-pointer transition-colors outline-none',
          'focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
          selected ? 'bg-black/45 ring-2 ring-magic ring-inset' : 'hover:bg-black/40',
        )}
      >
        <span className="sr-only">{item.title}</span>
      </button>

      <button
        type="button"
        onClick={onToggleBookmark}
        aria-label={bookmarked ? `Remove ${item.title} bookmark` : `Bookmark ${item.title}`}
        title={bookmarked ? 'Remove bookmark' : 'Bookmark'}
        className="absolute top-[3px] right-[3px] z-20 grid size-5 cursor-pointer place-items-center rounded outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <BookmarkFlag active={bookmarked} size={18} />
      </button>

      {selected && (
        <div className="absolute top-1 left-1 z-20">
          {editingWeight ? (
            <input
              autoFocus
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit()
                if (e.key === 'Escape') setEditingWeight(false)
              }}
              placeholder="Weight"
              aria-label={`Weight for ${item.title}`}
              className="w-[74px] rounded-md border border-magic bg-black/80 px-1.5 py-1 text-[11px] text-fg outline-none placeholder:text-[rgb(109,111,120)]"
            />
          ) : (
            <button
              type="button"
              onClick={() => {
                setDraft(weight)
                setEditingWeight(true)
              }}
              title="Set weight"
              className="cursor-pointer rounded-md bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white transition-colors hover:bg-black/80 outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {weight ? `::${weight}` : 'weight'}
            </button>
          )}
        </div>
      )}
    </div>
  )
}