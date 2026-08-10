import { Check, Copy, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { HistoryEntry } from '@/lib/api-types'

interface HistoryTabProps {
  history: HistoryEntry[]
  onApply: (prompt: string) => void
  onRemove: (index: number) => void
  onClear: () => void
}

export function HistoryTab({ history, onApply, onRemove, onClear }: HistoryTabProps) {
  const [copied, setCopied] = useState<number | null>(null)

  async function copy(index: number, text: string) {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      /* clipboard blocked by the page — the Apply action still works */
    }
    setCopied(index)
    window.setTimeout(() => setCopied((c) => (c === index ? null : c)), 1400)
  }

  if (history.length === 0) {
    return (
      <p className="px-4 py-10 text-center text-xs text-fg-muted">
        Prompts you build show up here.
      </p>
    )
  }

  return (
    <div className="space-y-2">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={onClear}
          className="cursor-pointer text-[11px] text-fg-muted transition-colors hover:text-danger outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Clear all
        </button>
      </div>

      {history.map((entry, i) => (
        <article
          key={`${entry.time ?? ''}-${i}`}
          className="rounded-2xl border border-white/10 bg-white/[0.04] p-2.5 backdrop-blur-sm transition-colors hover:bg-white/[0.06]"
        >
          {entry.image && (
            <img
              src={entry.image}
              alt=""
              loading="lazy"
              className="mb-2 h-24 w-full rounded-xl object-cover"
            />
          )}
          <p className="line-clamp-4 text-[11px] leading-relaxed text-fg-subtle">
            {entry.prompt}
          </p>
          <div className="mt-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => onApply(entry.prompt)}
              className="cursor-pointer rounded-full bg-[image:var(--pg-gradient)] px-3 py-1 text-[11px] font-medium text-white shadow-[0_0_10px_-3px_rgba(120,86,217,0.7)] transition-shadow hover:shadow-[0_0_16px_-2px_rgba(149,86,255,0.85)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              Use
            </button>
            <button
              type="button"
              onClick={() => copy(i, entry.prompt)}
              aria-label="Copy prompt"
              className="grid size-6 cursor-pointer place-items-center rounded-full text-fg-muted transition-colors hover:bg-white/10 hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {copied === i ? <Check size={13} /> : <Copy size={13} />}
            </button>
            <div className="flex-1" />
            <button
              type="button"
              onClick={() => onRemove(i)}
              aria-label="Remove from history"
              className="grid size-6 cursor-pointer place-items-center rounded-full text-fg-muted transition-colors hover:bg-white/10 hover:text-danger outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Trash2 size={13} />
            </button>
          </div>
        </article>
      ))}
    </div>
  )
}