import { useState } from 'react'
import { Bookmark, Check, Copy, Download } from 'lucide-react'
import { splitPrompt, variantUrls, type PromptRecord } from '@/lib/api-types'
import { cn } from '@/lib/utils'

interface PromptCardProps {
  record: PromptRecord
  saved: boolean
  onOpen: () => void
  onToggleSave: () => void
}

/** Save the CDN image, matching v1's "Download Image" action. */
export async function downloadImage(url: string, name: string) {
  try {
    const blob = await (await fetch(url)).blob()
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = `${name.slice(0, 60).replace(/[^\w\s-]/g, '').trim() || 'prompt'}.webp`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(href)
  } catch {
    // Cross-origin download blocked — open it so the user can save manually.
    window.open(url, '_blank', 'noopener')
  }
}

/**
 * A library tile — v1's promptcard: a uniform rounded image that, on hover,
 * reveals the 2×2 variant grid in the top-right corner and the prompt text
 * with Copy Prompt / Download Image beneath.
 */
export function PromptCard({ record, saved, onOpen, onToggleSave }: PromptCardProps) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)

  const url = record.url ?? ''
  const raw = record.content ?? record.text ?? ''
  const { text } = splitPrompt(raw)
  const { thumbs } = variantUrls(url)

  async function copy(e: React.MouseEvent) {
    e.stopPropagation()
    try {
      await navigator.clipboard.writeText(raw)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <article className="group relative aspect-square overflow-hidden rounded-xl bg-tabs1">
      <button
        type="button"
        onClick={onOpen}
        className="block size-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-magic-bright focus-visible:ring-inset"
      >
        {failed || !url ? (
          <span className="grid size-full place-items-center text-[11px] text-fg-muted">
            Image unavailable
          </span>
        ) : (
          <img
            src={url}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="size-full object-cover"
          />
        )}
      </button>

      {/* Variant grid, revealed on hover in the top-right corner. */}
      {thumbs.length > 0 && (
        <div className="pointer-events-none absolute top-0 right-0 grid w-1/2 grid-cols-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
          {thumbs.map((t) => (
            <img key={t} src={t} alt="" loading="lazy" className="aspect-square w-full object-cover" />
          ))}
        </div>
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-2 bg-black/80 px-3 pt-2 pb-3 opacity-0 backdrop-blur-sm transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
        <p className="line-clamp-2 text-[12px] leading-snug text-white">{text}</p>
        <div className="pointer-events-auto mt-2 flex gap-2">
          <button
            type="button"
            onClick={copy}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded bg-white/15 px-2 py-1.5 text-[11px] text-white transition-colors hover:bg-white/25"
          >
            {copied ? <Check size={12} /> : <Copy size={12} />}
            {copied ? 'Copied' : 'Copy Prompt'}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              void downloadImage(url, text)
            }}
            className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded bg-white/15 px-2 py-1.5 text-[11px] text-white transition-colors hover:bg-white/25"
          >
            <Download size={12} />
            Download Image
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onToggleSave()
        }}
        aria-label={saved ? 'Remove from saved' : 'Save prompt'}
        className="absolute top-2 left-2 grid size-7 cursor-pointer place-items-center rounded-md bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
      >
        <Bookmark
          size={14}
          className={cn(saved && 'fill-magic-bright text-magic-bright')}
        />
      </button>
    </article>
  )
}
