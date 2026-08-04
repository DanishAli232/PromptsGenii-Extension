import { useState } from 'react'
import { Bookmark, Check, Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PromptRecord } from '@/lib/api-types'

/**
 * Midjourney CDN URLs encode the variant in the filename. v1 rewrote that
 * segment to pull the four grid thumbnails and a larger hero.
 */
export function variantUrls(url: string): { hero: string; thumbs: string[] } {
  const segment = url.split('/')[4]
  if (!segment) return { hero: url, thumbs: [] }
  return {
    hero: url.replace(segment, '0_0_640_N.webp'),
    thumbs: Array.from({ length: 4 }, (_, i) =>
      url.replace(segment, `0_${i}_384_N.webp`),
    ),
  }
}

interface PromptCardProps {
  record: PromptRecord
  saved: boolean
  onOpen: () => void
  onToggleSave: () => void
}

export function PromptCard({ record, saved, onOpen, onToggleSave }: PromptCardProps) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)

  const raw = record.cloudinaryUrl || record.url || ''
  const src = record.cloudinaryUrl ? raw : variantUrls(raw).hero
  const text = record.prompt ?? ''

  async function copy(e: React.MouseEvent) {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <article className="group mb-3 break-inside-avoid overflow-hidden rounded-xl border border-line bg-tabs1">
      <button
        type="button"
        onClick={onOpen}
        className="relative block w-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-magic-bright focus-visible:ring-inset"
      >
        {failed || !src ? (
          <div className="grid h-48 place-items-center bg-tabs2 text-[11px] text-fg-muted">
            Image unavailable
          </div>
        ) : (
          <img
            src={src}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-full bg-tabs2 object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        )}

        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />

        <span className="pointer-events-none absolute inset-x-0 bottom-0 line-clamp-3 p-3 text-left text-[11px] leading-relaxed text-white opacity-0 transition-opacity group-hover:opacity-100">
          {text}
        </span>
      </button>

      <div className="flex items-center gap-2 px-3 py-2">
        {record.username && (
          <span className="min-w-0 flex-1 truncate text-[11px] text-fg-muted">
            {record.username}
          </span>
        )}
        <div className="flex-1" />
        <button
          type="button"
          onClick={copy}
          aria-label="Copy prompt"
          title="Copy prompt"
          className="grid size-7 cursor-pointer place-items-center rounded-md text-fg-muted transition-colors hover:bg-tabs2 hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
        >
          {copied ? <Check size={14} /> : <Copy size={14} />}
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onToggleSave()
          }}
          aria-label={saved ? 'Remove from saved' : 'Save prompt'}
          title={saved ? 'Remove from saved' : 'Save prompt'}
          className="grid size-7 cursor-pointer place-items-center rounded-md text-fg-muted transition-colors hover:bg-tabs2 hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
        >
          <Bookmark
            size={14}
            className={cn(saved && 'fill-magic-bright text-magic-bright')}
          />
        </button>
      </div>
    </article>
  )
}
