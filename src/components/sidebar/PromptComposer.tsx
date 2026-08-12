import { useRef, useState, type ReactNode } from 'react'
import {
  aspectRation,
  copied as copiedSvg,
  copySvg,
  imageSvg,
  magicSvg,
  negativeSvg,
  resetSvg,
  seedSvg,
} from '@/components/icons/v1'
import { Spinner } from '@/components/ui/spinner'
import { useClickOutside } from '@/lib/use-click-outside'
import { cn } from '@/lib/utils'
import type { PromptParams, PromptValues } from '@/lib/prompt-model'

interface PromptComposerProps {
  prompt: string
  values: PromptValues
  enhancing: boolean
  canEnhance: boolean
  onPromptChange: (text: string) => void
  onParamChange: (key: keyof PromptParams, value: string) => void
  onNegativeChange: (text: string) => void
  onAddImage: (url: string) => void
  onEnhance: () => void
  onReset: () => void
  onCopy: () => void
}

function ParamPopover({
  icon,
  label,
  placeholder,
  value,
  active,
  onCommit,
}: {
  icon: ReactNode
  label: string
  placeholder: string
  value: string
  active: boolean
  onCommit: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState(value)
  const ref = useRef<HTMLDivElement>(null)

  useClickOutside(
    ref,
    () => {
      setOpen(false)
      onCommit(draft)
    },
    open,
  )

  const lit = active || open

  return (
    <div ref={ref} className="relative flex h-full items-center">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setDraft(value)
          setOpen((o) => !o)
        }}
        className={cn(
          'flex h-full cursor-pointer items-center gap-0.5 rounded-full px-1 text-[9px] leading-none font-bold whitespace-nowrap transition-all',
          'outline-none focus-visible:ring-2 focus-visible:ring-ring',
          lit
            ? 'text-magic-bright'
            : 'text-textcolor hover:text-[#7856d9]',
        )}
      >
        <span className="grid place-items-center [&_svg]:size-[11px]">
          {icon}
        </span>
        <span>{label}</span>
      </button>

      {open && (
        <div className="absolute bottom-[32px] left-0 z-50">
          <div className="relative">
            <input
              autoFocus
              value={draft}
              placeholder={placeholder}
              aria-label={label}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  onCommit(draft)
                  setOpen(false)
                }
              }}
              className="w-[230px] rounded-xl border border-white/10 bg-[#22232f]/95 p-2 text-[12px] tracking-[0.4px] text-fg outline-none backdrop-blur-xl placeholder:text-textcolor shadow-[0_0_24px_-8px_rgba(120,86,217,0.5)]"
            />
            <span
              aria-hidden
              className="absolute -bottom-[6px] left-[13px] size-[10px] rotate-45 border-r border-b border-white/10 bg-[#22232f]"
            />
          </div>
        </div>
      )}
    </div>
  )
}

function ActionButton({
  icon,
  label,
  onClick,
  disabled,
}: {
  icon: ReactNode
  label: string
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex h-full cursor-pointer items-center gap-0.5 rounded-full px-1 text-[9px] leading-none font-bold whitespace-nowrap transition-all',
        'text-textcolor hover:text-[#7856d9] disabled:pointer-events-none disabled:opacity-40',
        'outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )}
    >
      <span className="grid place-items-center [&_svg]:size-[11px]">
        {icon}
      </span>
      <span>{label}</span>
    </button>
  )
}

export function PromptComposer({
  prompt,
  values,
  enhancing,
  canEnhance,
  onPromptChange,
  onParamChange,
  onNegativeChange,
  onAddImage,
  onEnhance,
  onReset,
  onCopy,
}: PromptComposerProps) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    if (!prompt) return

    try {
      await navigator.clipboard.writeText(prompt)
    } catch {
      const ta = document.createElement('textarea')
      ta.value = prompt
      ta.style.cssText = 'position:fixed;opacity:0;pointer-events:none'
      document.body.appendChild(ta)
      ta.select()
      document.execCommand('copy')
      ta.remove()
    }

    setCopied(true)
    onCopy()
    window.setTimeout(() => setCopied(false), 1400)
  }

  const negative = values.inputs.find((i) => i.idx === 0)?.text ?? ''

  return (
    <div className="bg-primary px-2 pb-2">
      <div className="relative flex w-full flex-col gap-1.5 rounded-[9px] border border-white/10 bg-white/[0.03] p-1.5 backdrop-blur-xl shadow-[0_0_30px_-14px_rgba(120,86,217,0.55)]">
        <textarea
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder="/prompt"
          aria-label="Prompt"
          className="pg-scroll h-[42px] max-h-[42px] w-full resize-none rounded-xl border-0 bg-transparent p-1.5 text-[11px] leading-[15px] tracking-[0.5px] text-fg outline-none placeholder:text-textcolor"
        />

        <div className="relative flex h-[28px] flex-row items-center gap-1.5">
          <div className="flex h-full min-w-0 flex-1 flex-row items-center justify-between rounded-full border border-white/10 bg-white/[0.04] px-1.5">
            <ParamPopover
              icon={imageSvg}
              label="Image"
              placeholder="[https://imgur.com/t/space/p4qFjmC](https://imgur.com/t/space/p4qFjmC)"
              value={values.images[0] ?? ''}
              active={values.images.length > 0}
              onCommit={(v) => v && onAddImage(v)}
            />

            <ParamPopover
              icon={negativeSvg}
              label="Neg"
              placeholder="Negative Text (--no)"
              value={negative}
              active={Boolean(negative)}
              onCommit={onNegativeChange}
            />

            <ParamPopover
              icon={seedSvg}
              label="Seed"
              placeholder="92893123 (--seed)"
              value={values.params.seed}
              active={Boolean(values.params.seed)}
              onCommit={(v) => onParamChange('seed', v)}
            />

            <ParamPopover
              icon={aspectRation}
              label="Ratio"
              placeholder="16:9"
              value={values.params.ar}
              active={Boolean(values.params.ar)}
              onCommit={(v) => onParamChange('ar', v)}
            />

            <ActionButton
              icon={copied ? copiedSvg : copySvg}
              label="Copy"
              onClick={copy}
              disabled={!prompt}
            />

            <ActionButton
              icon={resetSvg}
              label="Reset"
              onClick={onReset}
            />
          </div>

          <button
            type="button"
            onClick={onEnhance}
            disabled={
              enhancing ||
              !canEnhance ||
              !prompt ||
              prompt.length < 7
            }
            title={
              canEnhance
                ? 'Improve this prompt with AI'
                : 'Add an API key in Settings first'
            }
            className={cn(
              'flex h-[28px] w-[58px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[9px]',
              'bg-[image:var(--pg-gradient)] px-2 text-[10.5px] font-medium text-white transition-all',
              'shadow-[0_0_14px_-2px_rgba(120,86,217,0.7)] hover:shadow-[0_0_20px_-2px_rgba(149,86,255,0.85)]',
              'disabled:pointer-events-none disabled:opacity-40',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-primary',
            )}
          >
            {enhancing ? (
              <Spinner size={14} />
            ) : (
              <>
                <span className="grid place-items-center [&_svg]:size-[14px]">
                  {magicSvg}
                </span>
                Magic
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  )
}