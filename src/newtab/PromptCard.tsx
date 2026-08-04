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
 * A library tile — v1's promptcard. On hover it reveals the four variants in
 * the top-right corner and, along the bottom, the prompt text over Copy Prompt
 * / Download Image. Picking a variant swaps the main image.
 */
export function PromptCard({ record, saved, onOpen, onToggleSave }: PromptCardProps) {
  const [copied, setCopied] = useState(false)
  const [failed, setFailed] = useState(false)

  const url = record.url ?? ''
  const raw = record.content ?? record.text ?? ''
  const { text } = splitPrompt(raw)
  const { thumbs, full } = variantUrls(url)
  const [active, setActive] = useState(url)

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
        aria-label="Open prompt"
        className="block size-full cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-magic-bright focus-visible:ring-inset"
      >
        {failed || !active ? (
          <span className="grid size-full place-items-center text-[11px] text-fg-muted">
            Image unavailable
          </span>
        ) : (
          <img
            src={active}
            alt=""
            loading="lazy"
            onError={() => setFailed(true)}
            className="size-full object-cover"
          />
        )}
      </button>

      {/* Variant picker — clicking one swaps the main image. */}
      {thumbs.length > 0 && (
        <div className="absolute top-0 right-0 grid w-1/2 grid-cols-2 opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100">
          {thumbs.map((t, i) => (
            <button
              key={t}
              type="button"
              onClick={(e) => {
                e.stopPropagation()
                // Swap in the 640px render of this variant, not the 384 cell.
                setActive(full[i] ?? t)
                setFailed(false)
              }}
              aria-label={`Show variant ${i + 1}`}
              aria-pressed={active === (full[i] ?? t)}
              className={cn(
                'aspect-square cursor-pointer outline-none',
                'focus-visible:ring-2 focus-visible:ring-magic-bright focus-visible:ring-inset',
                active === (full[i] ?? t) &&
                  'ring-2 ring-magic-bright ring-inset',
              )}
            >
              <img
                src={t}
                alt=""
                loading="lazy"
                className="size-full object-cover transition-opacity hover:opacity-80"
              />
            </button>
          ))}
        </div>
      )}

      {/*
        Bottom sheet. Text and buttons are separate rows with their own
        spacing — previously they shared a cramped block and the two-line
        prompt collided with the buttons.
      */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 translate-y-1 bg-gradient-to-t from-black via-black/95 to-transparent pt-8 opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
        <p className="line-clamp-2 px-3 text-[12px] leading-[1.45] text-white/95">
          {text}
        </p>

        <div className="pointer-events-auto mt-2.5 grid grid-cols-2 gap-2 px-3 pb-3">
          <button
            type="button"
            onClick={copy}
            className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-white/15 px-2 text-[11px] font-medium text-white transition-colors hover:bg-white/25 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            <span className="truncate">{copied ? 'Copied' : 'Copy Prompt'}</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              void downloadImage(active, text)
            }}
            className="flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-white/15 px-2 text-[11px] font-medium text-white transition-colors hover:bg-white/25 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
          >
            <Download size={13} />
            <span className="truncate">Download Image</span>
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
