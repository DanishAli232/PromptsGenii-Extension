import { useEffect, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { variantUrls } from './PromptCard'
import type { PromptRecord } from '@/lib/api-types'

/**
 * Prompt detail — v1's promptDetail.tsx, as a dialog rather than a route so
 * closing it returns you to your place in the grid.
 */
export function PromptDetail({
  record,
  onClose,
}: {
  record: PromptRecord
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)
  const raw = record.cloudinaryUrl || record.url || ''
  const { hero, thumbs } = variantUrls(raw)
  const [active, setActive] = useState(record.cloudinaryUrl ? raw : hero)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function copy() {
    try {
      await navigator.clipboard.writeText(record.prompt ?? '')
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1400)
    } catch {
      /* clipboard unavailable */
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Prompt detail"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-6 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="pg-scroll max-h-full w-full max-w-4xl overflow-y-auto rounded-2xl border border-line bg-primary"
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="text-sm font-semibold">Prompt</h2>
          <Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close">
            <X />
          </Button>
        </div>

        <div className="grid gap-5 p-5 md:grid-cols-2">
          <div>
            <img
              src={active}
              alt=""
              className="w-full rounded-xl bg-tabs2 object-contain"
            />
            {!record.cloudinaryUrl && thumbs.length > 0 && (
              <div className="mt-2 grid grid-cols-4 gap-2">
                {thumbs.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setActive(t)}
                    className="overflow-hidden rounded-md border border-line transition-colors hover:border-magic-bright outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
                  >
                    <img src={t} alt="" loading="lazy" className="aspect-square w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col">
            <p className="pg-scroll max-h-64 overflow-y-auto rounded-lg border border-line bg-search p-3 text-[13px] leading-relaxed text-fg-subtle">
              {record.prompt}
            </p>

            {Array.isArray(record.tags) && record.tags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {record.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-texttabs px-2.5 py-1 text-[11px] text-fg-subtle"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 flex gap-2">
              <Button variant="gradient" onClick={copy}>
                {copied ? <Check /> : <Copy />}
                {copied ? 'Copied' : 'Copy prompt'}
              </Button>
            </div>

            {record.username && (
              <p className="mt-4 text-[11px] text-fg-muted">by {record.username}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
