import { useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ChevronDown, Eye, EyeOff, Trash2 } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { geminiAiSvg, openAISvg, openRouterSvg } from '@/components/icons/providers'
import { asset, ASSETS } from '@/lib/assets'
import {
  PROVIDERS,
  clearProviderKey,
  getAllProviderKeys,
  getDefaultProvider,
  setDefaultProvider,
  setProviderKey,
  type ProviderKey,
} from '@/lib/providers'
import { rpc } from '@/lib/rpc'
import { cn } from '@/lib/utils'
import type { ProviderId } from '@/lib/types'

/** v1's accordion order: OpenAI, OpenRouter, Gemini. */
const ORDER: ProviderId[] = ['OpenAI', 'openRouter', 'GeminiAI']

const LOGOS: Record<ProviderId, ReactNode> = {
  OpenAI: openAISvg,
  openRouter: openRouterSvg,
  GeminiAI: geminiAiSvg,
}

/**
 * API-key setup — v1's setupkey.tsx plus SetupKey/{OpenAI,OpenRouter}: a
 * 462px accordion, one section per provider, each showing the provider logo,
 * a magic-coloured "Default" badge on the active one, and a key + model form
 * when expanded.
 */
export function ApiKeysScreen({
  email,
  onBack,
}: {
  email: string
  onBack: () => void
}) {
  const [open, setOpen] = useState<ProviderId | null>(null)
  const [keys, setKeys] = useState<Partial<Record<ProviderId, ProviderKey>>>({})
  const [defaultId, setDefaultId] = useState<ProviderId>('OpenAI')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void Promise.all([getAllProviderKeys(), getDefaultProvider()]).then(
      ([stored, d]) => {
        setKeys(stored)
        setDefaultId(d)
        setOpen(d)
        setLoading(false)
      },
    )
  }, [])

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center bg-[#383a40]">
        <Spinner size={22} />
      </div>
    )
  }

  return (
    <div className="pg-scroll flex-1 overflow-y-auto bg-primary">
      <div className="mx-auto flex max-w-[462px] flex-col items-center px-4 py-5">
        <button
          type="button"
          onClick={onBack}
          className="mb-4 flex cursor-pointer items-center gap-1.5 self-start text-[11px] text-textcolor transition-colors hover:text-magic outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ArrowLeft size={13} />
          Back
        </button>

        <img
          src={asset(ASSETS.wordmark)}
          alt="PromptsGenii"
          className="mb-3 w-[175px] object-contain"
        />

        <p className="mb-4 text-center text-[13px] leading-4 tracking-[0.4px] text-fg-subtle">
          Add an API key from any provider below. Keys stay in this browser and
          are sent only to the provider you choose.
        </p>

        <div className="w-full overflow-hidden rounded-lg border border-neutral-600">
          {ORDER.map((id, idx) => {
            const meta = PROVIDERS[id]
            const stored = keys[id]
            const expanded = open === id

            return (
              <section
                key={id}
                className={cn('bg-tabs1', idx > 0 && 'border-t border-neutral-600')}
              >
                <h2 className="mb-0">
                  <button
                    type="button"
                    onClick={() => setOpen(expanded ? null : id)}
                    aria-expanded={expanded}
                    className={cn(
                      'flex w-full cursor-pointer items-center gap-2 px-4 py-3 text-left transition-colors',
                      'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                      expanded ? 'text-magic' : 'text-[rgb(219,222,225)]',
                    )}
                  >
                    <span className="grid size-5 shrink-0 place-items-center">
                      {LOGOS[id]}
                    </span>
                    <span className="text-[15px] font-medium">{meta.label}</span>

                    {defaultId === id && (
                      <span className="rounded bg-magic px-1.5 py-0.5 text-[10px] font-medium text-white">
                        Default
                      </span>
                    )}
                    {stored && defaultId !== id && (
                      <span className="rounded bg-texttabs px-1.5 py-0.5 text-[10px] text-fg-subtle">
                        Saved
                      </span>
                    )}

                    <ChevronDown
                      size={18}
                      className={cn(
                        'ml-auto shrink-0 transition-transform',
                        expanded && 'rotate-180',
                      )}
                    />
                  </button>
                </h2>

                {expanded && (
                  <ProviderForm
                    id={id}
                    email={email}
                    existing={stored}
                    isDefault={defaultId === id}
                    onSaved={(key) => {
                      setKeys((k) => ({ ...k, [id]: key }))
                      setDefaultId(id)
                    }}
                    onRemoved={() =>
                      setKeys((k) => {
                        const next = { ...k }
                        delete next[id]
                        return next
                      })
                    }
                  />
                )}
              </section>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function ProviderForm({
  id,
  email,
  existing,
  isDefault,
  onSaved,
  onRemoved,
}: {
  id: ProviderId
  email: string
  existing?: ProviderKey
  isDefault: boolean
  onSaved: (key: ProviderKey) => void
  onRemoved: () => void
}) {
  const meta = PROVIDERS[id]
  const [aikey, setAikey] = useState(existing?.aikey ?? '')
  const [model, setModel] = useState(existing?.model ?? meta.models[0])
  const [reveal, setReveal] = useState(false)
  const [focused, setFocused] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function save() {
    const trimmed = aikey.trim()
    if (!trimmed) return setError('Enter an API key.')
    if (meta.keyPrefix && !trimmed.startsWith(meta.keyPrefix)) {
      return setError(`${meta.label} keys start with “${meta.keyPrefix}”.`)
    }

    setSaving(true)
    setError(null)
    const key: ProviderKey = { aikey: trimmed, email, model }
    await setProviderKey(id, key)
    await setDefaultProvider(id)
    // v1 also stored the choice on the user's Firestore document.
    void rpc('settings.setDefaultKey', { key: id }).catch(() => {})
    setSaving(false)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1600)
    onSaved(key)
  }

  return (
    <div className="border-t border-neutral-700 px-4 pt-3 pb-4">
      <label className="mb-1.5 block text-[13px] font-medium text-[rgb(219,222,225)]">
        API Key
      </label>
      <div
        className={cn(
          'flex h-[40px] items-center rounded bg-texttabs pr-1 outline-0',
          focused && 'border border-solid border-magic',
        )}
      >
        <input
          type={reveal ? 'text' : 'password'}
          value={aikey}
          spellCheck={false}
          autoComplete="off"
          onChange={(e) => setAikey(e.target.value)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="Enter your API Key"
          className="w-full border-0 bg-transparent p-[9px] text-[14px] font-medium text-[rgb(219,222,225)] outline-0 placeholder:text-[rgb(109,111,120)]"
        />
        <button
          type="button"
          onClick={() => setReveal((r) => !r)}
          aria-label={reveal ? 'Hide the key' : 'Show the key'}
          className="grid size-7 shrink-0 cursor-pointer place-items-center rounded text-textcolor transition-colors hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {reveal ? <EyeOff size={15} /> : <Eye size={15} />}
        </button>
      </div>

      <label className="mt-3 mb-1.5 block text-[13px] font-medium text-[rgb(219,222,225)]">
        Model
      </label>
      <select
        value={model}
        onChange={(e) => setModel(e.target.value)}
        className="h-[40px] w-full cursor-pointer rounded border-0 bg-texttabs px-2 text-[14px] font-medium text-[rgb(219,222,225)] outline-0"
      >
        {meta.models.map((m) => (
          <option key={m} value={m} className="bg-texttabs">
            {m}
          </option>
        ))}
      </select>

      {error && <p className="mt-2 text-[12px] text-[#ff0000de]">{error}</p>}

      <div className="mt-3 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="mx-auto flex items-center justify-evenly gap-2 rounded bg-texttabs px-3 py-2 text-center text-[17px] text-[rgb(219,222,225)] transition-all duration-300 outline-0 hover:bg-magic disabled:opacity-60"
        >
          {saving && <Spinner size={15} />}
          {saved ? 'Saved' : 'Save'}
        </button>

        {existing && (
          <button
            type="button"
            onClick={async () => {
              await clearProviderKey(id)
              setAikey('')
              onRemoved()
            }}
            aria-label={`Remove the ${meta.label} key`}
            className="grid size-9 cursor-pointer place-items-center rounded text-textcolor transition-colors hover:bg-texttabs hover:text-danger outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Trash2 size={15} />
          </button>
        )}
      </div>

      <a
        href={meta.keyUrl}
        target="_blank"
        rel="noreferrer noopener"
        className="mt-3 block text-center text-[12px] text-magic transition-colors hover:underline"
      >
        Get a {meta.label} key
      </a>

      {isDefault && existing && (
        <p className="mt-2 text-center text-[11px] text-textcolor">
          Used for Magic and image prompts.
        </p>
      )}
    </div>
  )
}
