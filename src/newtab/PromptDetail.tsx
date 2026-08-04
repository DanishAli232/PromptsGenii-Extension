import { useEffect, useState } from 'react'
import { Check, Copy, Download, X } from 'lucide-react'
import { downloadImage } from './PromptCard'
import { splitPrompt, variantUrls, type PromptRecord } from '@/lib/api-types'
import { cn } from '@/lib/utils'

/**
 * Prompt detail — v1's promptDetail: the image on the left, and on the right
 * the username, a generator badge, the prompt text, the four variants and the
 * `--flag` parameters as chips, over Copy Prompt / Download Image.
 */
export function PromptDetail({
  record,
  onClose,
}: {
  record: PromptRecord
  onClose: () => void
}) {
  const [copied, setCopied] = useState(false)

  const url = record.url ?? ''
  const raw = record.content ?? record.text ?? ''
  const { text, flags } = splitPrompt(raw)
  const { thumbs, full } = variantUrls(url)
  const [active, setActive] = useState(url)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  async function copy() {
    try {
      await navigator.clipboard.writeText(raw)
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
      className="fixed inset-0 z-50 flex items-center justify-center gap-0 bg-black/80 p-8 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-6xl overflow-hidden rounded-2xl"
      >
        <div className="hidden flex-1 items-center justify-center md:flex">
          <img
            src={active}
            alt=""
            className="max-h-[85vh] w-auto rounded-xl object-contain"
          />
        </div>

        <aside className="pg-scroll flex w-full max-w-[600px] flex-col overflow-y-auto rounded-2xl bg-[#0c0d12] p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 className="text-[22px] leading-tight font-semibold">
              {record.username || 'Unknown'}
            </h2>
            <div className="flex items-center gap-2">
              {record.type && (
                <span className="rounded bg-tabs2 px-2.5 py-1 text-[12px] text-fg-subtle capitalize">
                  {record.type}
                </span>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="grid size-8 cursor-pointer place-items-center rounded-md text-fg-muted transition-colors hover:bg-tabs1 hover:text-fg"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <p className="mt-3 text-[14px] leading-relaxed text-fg-subtle">{text}</p>

          {thumbs.length > 0 && (
            <div className="mt-4 flex gap-2">
              {thumbs.map((t, i) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setActive(full[i] ?? t)}
                  className={cn(
                    'size-[58px] overflow-hidden rounded-lg border transition-colors outline-none',
                    'focus-visible:ring-2 focus-visible:ring-magic-bright',
                    active === (full[i] ?? t)
                      ? 'border-magic-bright'
                      : 'border-transparent hover:border-line',
                  )}
                >
                  <img src={t} alt="" loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}

          {flags.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {flags.map((flag) => (
                <span
                  key={flag}
                  className="rounded bg-tabs2 px-2.5 py-1 font-mono text-[12px] text-fg-subtle"
                >
                  {flag}
                </span>
              ))}
            </div>
          )}

          <div className="mt-auto flex gap-3 pt-8">
            <button
              type="button"
              onClick={copy}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-tabs1 py-3 text-[14px] transition-colors hover:bg-tabs2 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
            >
              {copied ? <Check size={15} /> : <Copy size={15} />}
              {copied ? 'Copied' : 'Copy Prompt'}
            </button>
            <button
              type="button"
              onClick={() => void downloadImage(active, text)}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg bg-tabs1 py-3 text-[14px] transition-colors hover:bg-tabs2 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
            >
              <Download size={15} />
              Download Image
            </button>
          </div>
        </aside>
      </div>
    </div>
  )
}
