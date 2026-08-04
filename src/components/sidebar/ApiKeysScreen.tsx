import { useEffect, useState } from 'react'
import { ArrowLeft, Check, ExternalLink, Eye, EyeOff, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  PROVIDER_IDS,
  PROVIDERS,
  clearProviderKey,
  getAllProviderKeys,
  getDefaultProvider,
  setDefaultProvider,
  setProviderKey,
  type ProviderKey,
} from '@/lib/providers'
import { cn } from '@/lib/utils'
import type { ProviderId } from '@/lib/types'

/**
 * API-key setup — v1's `setupkey.tsx` plus the three SetupKey/* components,
 * which were near-duplicates of each other.
 */
export function ApiKeysScreen({
  email,
  onBack,
}: {
  email: string
  onBack: () => void
}) {
  const [active, setActive] = useState<ProviderId>('OpenAI')
  const [keys, setKeys] = useState<Partial<Record<ProviderId, ProviderKey>>>({})
  const [defaultId, setDefaultId] = useState<ProviderId>('OpenAI')
  const [draft, setDraft] = useState('')
  const [model, setModel] = useState('')
  const [reveal, setReveal] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    void Promise.all([getAllProviderKeys(), getDefaultProvider()]).then(
      ([stored, d]) => {
        setKeys(stored)
        setDefaultId(d)
        setActive(d)
        setLoading(false)
      },
    )
  }, [])

  // Re-seed the form whenever the selected provider changes.
  useEffect(() => {
    const existing = keys[active]
    setDraft(existing?.aikey ?? '')
    setModel(existing?.model ?? PROVIDERS[active].models[0])
    setReveal(false)
    setError(null)
  }, [active, keys])

  const meta = PROVIDERS[active]

  async function save() {
    const trimmed = draft.trim()
    if (!trimmed) {
      setError('Enter an API key.')
      return
    }
    if (meta.keyPrefix && !trimmed.startsWith(meta.keyPrefix)) {
      setError(`${meta.label} keys start with “${meta.keyPrefix}”.`)
      return
    }

    setSaving(true)
    setError(null)
    const key: ProviderKey = { aikey: trimmed, email, model }
    await setProviderKey(active, key)
    await setDefaultProvider(active)
    setKeys((k) => ({ ...k, [active]: key }))
    setDefaultId(active)
    setSaving(false)
    setSaved(true)
    window.setTimeout(() => setSaved(false), 1600)
  }

  async function remove() {
    await clearProviderKey(active)
    setKeys((k) => {
      const next = { ...k }
      delete next[active]
      return next
    })
    setDraft('')
  }

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Spinner size={20} />
      </div>
    )
  }

  return (
    <div className="pg-scroll flex-1 overflow-y-auto px-3 py-3">
      <button
        type="button"
        onClick={onBack}
        className="mb-3 flex cursor-pointer items-center gap-1.5 text-[11px] text-fg-muted transition-colors hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeft size={13} />
        Back
      </button>

      <h2 className="text-sm font-semibold">API keys</h2>
      <p className="mt-1 mb-3 text-[11px] leading-relaxed text-fg-muted">
        Keys are stored locally in this browser and sent only to the provider you
        pick. They are never uploaded to PromptsGenii.
      </p>

      <div className="mb-3 flex gap-1">
        {PROVIDER_IDS.map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => setActive(id)}
            className={cn(
              'flex-1 cursor-pointer rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors',
              'outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active === id
                ? 'bg-[rgb(56,58,102)] text-fg'
                : 'bg-tabs1 text-textcolor hover:text-fg',
            )}
          >
            {PROVIDERS[id].label}
            {keys[id] && <span className="ml-1 text-[#22c55e]">•</span>}
          </button>
        ))}
      </div>

      <label className="mb-1 block text-[10px] font-medium text-fg-muted">
        {meta.label} API key
      </label>
      <div className="relative">
        <input
          type={reveal ? 'text' : 'password'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={meta.keyPrefix ? `${meta.keyPrefix}…` : 'Your API key'}
          spellCheck={false}
          autoComplete="off"
          className="w-full rounded-md border border-line bg-search py-2 pr-9 pl-2.5 text-[11px] text-fg outline-none placeholder:text-[rgb(109,111,120)] focus-visible:border-magic"
        />
        <button
          type="button"
          onClick={() => setReveal((r) => !r)}
          aria-label={reveal ? 'Hide the key' : 'Show the key'}
          className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded text-fg-muted transition-colors hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {reveal ? <EyeOff size={13} /> : <Eye size={13} />}
        </button>
      </div>

      <label className="mt-3 mb-1 block text-[10px] font-medium text-fg-muted">
        Model
      </label>
      <select
        value={model}
        onChange={(e) => setModel(e.target.value)}
        className="w-full cursor-pointer rounded-md border border-line bg-search px-2 py-2 text-[11px] text-fg outline-none focus-visible:border-magic"
      >
        {meta.models.map((m) => (
          <option key={m} value={m} className="bg-search text-fg">
            {m}
          </option>
        ))}
      </select>

      {error && <p className="mt-2 text-[11px] text-danger">{error}</p>}

      <div className="mt-3 flex items-center gap-2">
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? <Spinner size={13} /> : saved ? <Check /> : null}
          {saved ? 'Saved' : 'Save key'}
        </Button>
        {keys[active] && (
          <Button size="sm" variant="ghost" onClick={remove}>
            <Trash2 />
            Remove
          </Button>
        )}
      </div>

      <a
        href={meta.keyUrl}
        target="_blank"
        rel="noreferrer noopener"
        className="mt-4 flex items-center gap-1.5 text-[11px] text-magic transition-colors hover:underline"
      >
        Get a {meta.label} key
        <ExternalLink size={11} />
      </a>

      {keys[defaultId] && (
        <p className="mt-4 border-t border-line pt-3 text-[11px] text-fg-muted">
          Using <span className="text-fg">{PROVIDERS[defaultId].label}</span> for AI
          actions.
        </p>
      )}
    </div>
  )
}
