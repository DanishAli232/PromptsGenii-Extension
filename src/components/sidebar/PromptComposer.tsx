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
  onInsert: () => void
}

/**
 * One `.panelDiv` in v1's action row: icon + label, both flipping to #7856d9
 * when the popover is open or the value is set.
 */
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
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => {
          setDraft(value)
          setOpen((o) => !o)
        }}
        className={cn(
          'flex cursor-pointer items-center gap-1 text-[11px] transition-colors',
          'outline-none focus-visible:ring-2 focus-visible:ring-ring',
          lit ? 'text-magic' : 'text-textcolor hover:text-magic',
        )}
      >
        <span className="mt-px grid place-items-center">{icon}</span>
        <span className="w-max">{label}</span>
      </button>

      {open && (
        <div className="absolute bottom-[30px] left-0 z-50">
          <div className="relative">
            {/* v1's .textareainputdiv */}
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
              className="w-[300px] rounded-[5px] border border-[#7856d980] bg-[#2b2d3b] p-1.5 text-[12px] tracking-[0.5px] text-[#ffffff9c] outline-none"
            />
            {/* v1's .textareatabdiv — the little rotated pointer */}
            <span
              aria-hidden
              className="absolute -bottom-[6px] left-[11px] size-[10px] rotate-45 border-r border-b border-[#7856d980] bg-[#2b2d3b]"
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
        'flex cursor-pointer items-center gap-0.5 text-[11px] text-textcolor transition-colors',
        'hover:text-magic disabled:pointer-events-none disabled:opacity-40',
        'outline-none focus-visible:ring-2 focus-visible:ring-ring',
      )}
    >
      <span className="relative top-px grid place-items-center">{icon}</span>
      <span className="w-max">{label}</span>
    </button>
  )
}

/**
 * The pinned composer — v1's textarea plus TextAreaTabs: a texttabs pill
 * holding Image / Negative / Seed / Aspect Ratio / Copy / Reset, and the
 * 65×27 Magic button beside it.
 */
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
  onInsert,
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
    window.setTimeout(() => setCopied(false), 1400)
  }

  const negative = values.inputs.find((i) => i.idx === 0)?.text ?? ''

  return (
    <div className="bg-primary px-2 pt-2 pb-2">
      <div className="relative flex w-full flex-col rounded-[10px] border border-white/[0.06] bg-textarea">
        <textarea
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          placeholder="/prompt"
          aria-label="Prompt"
          className="pg-scroll h-[70px] max-h-[70px] w-full resize-none rounded-[14px] border-0 bg-transparent p-[5px] text-[11px] leading-[15px] tracking-[1px] text-[rgb(151,143,143)] outline-none placeholder:text-[rgb(109,111,120)]"
        />

        <div className="relative mb-1.5 flex flex-row items-center gap-[5px]">
          {/* v1: 83% wide texttabs pill, 7px from the left edge */}
          {/* min-w-0 + overflow lets the row shrink on a narrow panel rather
              than pushing the Magic button off the edge. */}
          <div className="pg-scroll ml-[7px] flex min-w-0 flex-1 flex-row items-center overflow-x-auto rounded-[6px] border border-white/[0.06] bg-texttabs py-1 pr-[5px] pl-[9px]">
            <div className="flex shrink-0 flex-row items-center gap-[9px]">
              <ParamPopover
                icon={imageSvg}
                label="Image"
                placeholder="https://imgur.com/t/space/p4qFjmC"
                value={values.images[0] ?? ''}
                active={values.images.length > 0}
                onCommit={(v) => v && onAddImage(v)}
              />
              <ParamPopover
                icon={negativeSvg}
                label="Negative Text"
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
                label="Aspect Ratio"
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
          </div>

          <button
            type="button"
            onClick={onEnhance}
            disabled={enhancing || !canEnhance || !prompt || prompt.length < 7}
            title={
              canEnhance
                ? 'Improve this prompt with AI'
                : 'Add an API key in Settings first'
            }
            className={cn(
              'flex h-[27px] w-[65px] shrink-0 cursor-pointer items-center justify-center gap-1 rounded-[6px]',
              'bg-[rgb(120,86,217)] px-[7px] py-[5px] text-[12px] text-white transition-colors',
              'hover:bg-[#7856d9b0] disabled:pointer-events-none disabled:opacity-40',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-primary',
            )}
          >
            {enhancing ? (
              <Spinner size={16} />
            ) : (
              <>
                {magicSvg}
                Magic
              </>
            )}
          </button>
        </div>
      </div>

      {/* Not in v1 — v1 had no way to push the prompt into the page at all. */}
      <button
        type="button"
        onClick={onInsert}
        disabled={!prompt}
        className="mt-1.5 ml-[7px] cursor-pointer text-[11px] text-textcolor transition-colors hover:text-magic disabled:pointer-events-none disabled:opacity-40 outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        Insert into page
      </button>
    </div>
  )
}
