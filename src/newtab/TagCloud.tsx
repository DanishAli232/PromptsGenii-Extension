import { useMemo } from 'react'
import { cn } from '@/lib/utils'
import type { TagRecord } from '@/lib/api-types'

/**
 * The tag cloud above the prompt grid — v1's Components/TagCloud/tags.tsx.
 *
 * v1 pulled in two competing tag-cloud packages (`react-tagcloud` and
 * `@frank-mayer/react-tag-cloud`) and then rendered every tag at a fixed 19px
 * anyway, with the size-by-count line commented out. This sizes by count for
 * real, which is the point of a cloud, and needs no dependency.
 */
export function TagCloud({
  tags,
  active,
  onSelect,
}: {
  tags: TagRecord[]
  active: string
  onSelect: (name: string) => void
}) {
  const sized = useMemo(() => {
    // The API field is `tagName`, and it ships a `count` — no need to
    // measure promptIds, though it is a sane fallback.
    const counted = tags
      .map((t) => ({
        name: t.tagName ?? '',
        count: t.count ?? (Array.isArray(t.promptIds) ? t.promptIds.length : 0),
      }))
      .filter((t) => t.name)

    if (counted.length === 0) return []

    const max = Math.max(...counted.map((t) => t.count), 1)
    const min = Math.min(...counted.map((t) => t.count), 0)
    const span = Math.max(1, max - min)

    return counted.map((t) => ({
      ...t,
      // 13px → 30px, the range v1's commented-out formula aimed at.
      size: 13 + Math.round(((t.count - min) / span) * 17),
      // Weight tracks size so the cloud reads at a glance.
      weight: t.count > min + span * 0.6 ? 600 : 400,
    }))
  }, [tags])

  if (sized.length === 0) return null

  return (
    <div className="mx-auto flex w-[70%] flex-wrap items-center justify-center gap-x-4 gap-y-2 py-6">
      {sized.map((tag) => (
        <button
          key={tag.name}
          type="button"
          onClick={() => onSelect(tag.name)}
          title={`${tag.count} prompt${tag.count === 1 ? '' : 's'}`}
          style={{ fontSize: tag.size, fontWeight: tag.weight }}
          className={cn(
            'cursor-pointer leading-none transition-colors outline-none',
            'focus-visible:ring-2 focus-visible:ring-magic-bright',
            active === tag.name
              ? 'text-magic-bright'
              : 'text-white/85 hover:text-magic-bright',
          )}
        >
          {tag.name}
        </button>
      ))}
    </div>
  )
}
