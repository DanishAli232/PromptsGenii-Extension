import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronDown, Clock, Copy, Upload, X } from 'lucide-react'
import { geminiAiSvg, openAISvg, openRouterSvg } from '@/components/icons/providers'
import { ErrorMessage } from './ErrorMessage'
import { Menu, MenuItem } from '@/components/ui/menu'
import { rpc } from '@/lib/rpc'
import {
  PROVIDERS,
  PROVIDER_SHORT,
  getAllProviderKeys,
  getDefaultProvider,
  setDefaultProvider,
} from '@/lib/providers'
import { cn } from '@/lib/utils'
import type { ProviderId } from '@/lib/types'
import type { HistoryEntry } from '@/lib/api-types'

const LOGOS: Record<ProviderId, React.ReactNode> = {
  OpenAI: openAISvg,
  openRouter: openRouterSvg,
  GeminiAI: geminiAiSvg,
}

interface CustomAIBoxProps {
  /** Set when opened from the context menu on an image. */
  initialImage?: string
  /** Ask straight away, without waiting for a question. */
  autoRun?: boolean
  onClose: () => void
  onUsePrompt: (prompt: string) => void
  /** Lets the error card send the user to the API-key screen. */
  onOpenApiKeys?: () => void
}

/**
 * Ask a question about an image — v1's CustomAIBox, reached from the
 * PromptsGenii context menu ("Custom" / "Get prompt from image" / "Upload an
 * image"). A 654px panel with a provider picker, a question field, a history
 * button and a drop zone that accepts click, drag-drop and paste.
 */
export function CustomAIBox({
  initialImage,
  autoRun,
  onClose,
  onUsePrompt,
  onOpenApiKeys,
}: CustomAIBoxProps) {
  const [provider, setProvider] = useState<ProviderId>('OpenAI')
  const [available, setAvailable] = useState<ProviderId[]>([])
  const [image, setImage] = useState<string | undefined>(initialImage)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [showHistory, setShowHistory] = useState(false)
  const [dragging, setDragging] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void Promise.all([getAllProviderKeys(), getDefaultProvider()]).then(
      ([keys, d]) => {
        const ids = Object.keys(keys) as ProviderId[]
        setAvailable(ids)
        setProvider(ids.includes(d) ? d : (ids[0] ?? d))
      },
    )
  }, [])

  useEffect(() => {
    void rpc('history.list')
      .then(setHistory)
      .catch(() => setHistory([]))
  }, [])

  const readFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setError('That file is not an image.')
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      setError('That image is too large (limit 8MB).')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setImage(String(reader.result))
      setError(null)
    }
    reader.readAsDataURL(file)
  }, [])

  // v1 accepted click, drag-drop and paste. Paste is bound to the panel so it
  // never steals the host page's clipboard events.
  const panelRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = panelRef.current
    if (!el) return
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.items ?? [])]
        .find((i) => i.type.startsWith('image/'))
        ?.getAsFile()
      if (file) {
        e.preventDefault()
        readFile(file)
      }
    }
    el.addEventListener('paste', onPaste)
    return () => el.removeEventListener('paste', onPaste)
  }, [readFile])

  const ask = useCallback(async () => {
    if (!image) return setError('Add an image first.')
    setBusy(true)
    setError(null)
    setAnswer('')
    try {
      // The picker sets the default provider, which is what the worker reads.
      await setDefaultProvider(provider)
      const { prompt } = await rpc('ai.imageToPrompt', {
        imageUrl: image,
        question: question.trim() || undefined,
      })
      setAnswer(prompt)
      const entry: HistoryEntry = {
        question: question.trim(),
        image,
        prompt,
        time: new Date().toISOString(),
      }
      setHistory((h) => [entry, ...h])
      void rpc('history.add', { entry }).catch(() => {})
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That request failed.')
    } finally {
      setBusy(false)
    }
  }, [image, question, provider])

  // The context menu's "Get prompt" entry runs immediately.
  const fired = useRef(false)
  useEffect(() => {
    if (autoRun && initialImage && !fired.current) {
      fired.current = true
      void ask()
    }
  }, [autoRun, initialImage, ask])

  async function copy() {
    await navigator.clipboard.writeText(answer).catch(() => {})
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1400)
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Ask about an image"
        onClick={(e) => e.stopPropagation()}
        className="flex h-[87vh] w-full max-w-[654px] flex-col overflow-hidden rounded-xl border border-line bg-primary outline-none"
      >
        {/* ── Header: provider picker, question, history ──────────────── */}
        <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <Menu
            align="left"
            trigger={({ toggle }) => (
              <button
                type="button"
                onClick={toggle}
                className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-md px-1.5 py-1 text-[14px] text-fg transition-colors hover:bg-tabs2 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="grid size-[18px] place-items-center">
                  {LOGOS[provider]}
                </span>
                {PROVIDER_SHORT[provider]}
                <ChevronDown size={14} className="text-fg-muted" />
              </button>
            )}
          >
            {({ close }) => (
              <>
                {(available.length ? available : (Object.keys(PROVIDERS) as ProviderId[])).map(
                  (id) => (
                    <MenuItem
                      key={id}
                      icon={LOGOS[id]}
                      onClick={() => {
                        setProvider(id)
                        void setDefaultProvider(id)
                        close()
                      }}
                    >
                      {PROVIDER_SHORT[id]}
                    </MenuItem>
                  ),
                )}
              </>
            )}
          </Menu>

          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !busy) void ask()
            }}
            placeholder="Specify the details you want to know about the image."
            aria-label="Your question about the image"
            className="h-12 min-w-0 flex-1 border-0 bg-transparent text-[15px] text-fg outline-none placeholder:text-[rgb(109,111,120)]"
          />

          <button
            type="button"
            onClick={() => setShowHistory((s) => !s)}
            aria-label="Recent results"
            title="Recent results"
            className={cn(
              'grid size-9 shrink-0 cursor-pointer place-items-center rounded-md transition-colors',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              showHistory ? 'bg-tabs2 text-fg' : 'text-fg-muted hover:text-fg',
            )}
          >
            <Clock size={17} />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-md text-fg-muted transition-colors hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X size={17} />
          </button>
        </div>

        {/* ── Body ────────────────────────────────────────────────────── */}
        <div className="pg-scroll flex flex-1 flex-col justify-center overflow-y-auto p-5">
          {showHistory ? (
            <div className="space-y-2">
              {history.length === 0 && (
                <p className="py-16 text-center text-[13px] text-fg-muted">
                  Nothing here yet.
                </p>
              )}
              {history.map((h, i) => (
                <button
                  key={`${h.time}-${i}`}
                  type="button"
                  onClick={() => {
                    if (h.image) setImage(h.image)
                    setQuestion(h.question ?? '')
                    setAnswer(h.prompt)
                    setShowHistory(false)
                  }}
                  className="flex w-full cursor-pointer gap-3 rounded-lg border border-line bg-tabs1 p-2.5 text-left transition-colors hover:border-magic/50"
                >
                  {h.image && (
                    <img
                      src={h.image}
                      alt=""
                      className="size-14 shrink-0 rounded object-cover"
                    />
                  )}
                  <span className="line-clamp-3 text-[12px] leading-relaxed text-fg-subtle">
                    {h.prompt}
                  </span>
                </button>
              ))}
            </div>
          ) : image ? (
            <div className="flex h-full flex-col items-center justify-center gap-5">
              {error && !busy ? (
                <ErrorMessage message={error} onOpenApiKeys={onOpenApiKeys} />
              ) : (
                <div className="relative max-h-[46vh] overflow-hidden rounded-xl">
                  <img
                    src={image}
                    alt=""
                    className="max-h-[46vh] rounded-xl object-contain"
                  />
                  {busy && <span aria-hidden className="pg-scanner" />}
                </div>
              )}

              {answer && !error && (
                <div className="w-full rounded-lg border border-line bg-tabs1 p-4">
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap text-fg-subtle">
                    {answer}
                  </p>
                  <div className="mt-3 flex gap-2">
                    <button
                      type="button"
                      onClick={copy}
                      className="flex cursor-pointer items-center gap-1.5 rounded-md bg-tabs2 px-3 py-1.5 text-[12px] transition-colors hover:bg-texttabs"
                    >
                      {copied ? <Check size={13} /> : <Copy size={13} />}
                      {copied ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onUsePrompt(answer)
                        onClose()
                      }}
                      className="cursor-pointer rounded-md bg-magic px-3 py-1.5 text-[12px] font-medium text-white transition-colors hover:bg-magic/85"
                    >
                      Use as prompt
                    </button>
                  </div>
                </div>
              )}

              {/* v1 offered a single Reset here; asking is Enter in the field. */}
              {!busy && (
                <button
                  type="button"
                  onClick={() => {
                    setImage(undefined)
                    setAnswer('')
                    setError(null)
                    setQuestion('')
                  }}
                  className="cursor-pointer rounded-full border border-white/10 bg-[rgb(30,31,46)] px-7 py-2 text-[13px] font-medium text-fg transition-colors hover:border-magic/50 hover:bg-[rgb(40,41,66)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Reset
                </button>
              )}
            </div>
          ) : (
            <label
              onDragOver={(e) => {
                e.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault()
                setDragging(false)
                const file = e.dataTransfer.files[0]
                if (file) readFile(file)
              }}
              className={cn(
                'mx-auto flex min-h-[200px] w-[80%] cursor-pointer flex-col items-center justify-center rounded-xl border transition-colors',
                dragging
                  ? 'border-magic bg-magic/10'
                  : 'border-[#ffffff2b] bg-tabs1/40 hover:border-magic/60',
              )}
            >
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) readFile(file)
                }}
              />
              <span className="mb-3.5 rounded-lg border border-[#ffffff59] px-3 py-2.5 text-[rgb(151,143,143)]">
                <Upload size={22} />
              </span>
              <p className="text-[17px] tracking-[0.5px] text-[rgb(151,143,143)]">
                <span className="pr-1.5 font-bold text-[rgb(191,180,180)]">
                  Click to upload
                </span>
                or drag, drop and paste
              </p>
            </label>
          )}

          {!image && error && (
            <div className="mt-4 flex justify-center">
              <ErrorMessage message={error} onOpenApiKeys={onOpenApiKeys} />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}