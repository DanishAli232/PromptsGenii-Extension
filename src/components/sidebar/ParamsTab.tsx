import { Switch } from '@/components/ui/switch'
import type { PromptParams } from '@/lib/prompt-model'

/** The Midjourney flags v1 exposed, with the hints it showed. */
const TEXT_PARAMS: { key: keyof PromptParams; label: string; placeholder: string }[] = [
  { key: 'v', label: 'Version (--v)', placeholder: '6' },
  { key: 'ar', label: 'Aspect ratio (--ar)', placeholder: '16:9' },
  { key: 'chaos', label: 'Chaos (--chaos)', placeholder: '0–100' },
  { key: 'iw', label: 'Image weight (--iw)', placeholder: '0.5–2' },
  { key: 's', label: 'Stylize (--s)', placeholder: '0–1000' },
  { key: 'seed', label: 'Seed (--seed)', placeholder: '92893123' },
  { key: 'q', label: 'Quality (--q)', placeholder: '0.25 / 0.5 / 1' },
  { key: 'stop', label: 'Stop (--stop)', placeholder: '10–100' },
]

const FLAG_PARAMS: { key: keyof PromptParams; label: string }[] = [
  { key: 'tile', label: 'Tile (--tile)' },
  { key: 'niji', label: 'Niji (--niji)' },
  { key: 'upbeta', label: 'Upbeta (--upbeta)' },
  { key: 'uplight', label: 'Uplight (--uplight)' },
]

export function ParamsTab({
  params,
  onChange,
}: {
  params: PromptParams
  onChange: (key: keyof PromptParams, value: string | boolean) => void
}) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        {TEXT_PARAMS.map(({ key, label, placeholder }) => (
          <label key={key} className="block">
            <span className="mb-1 block text-[10px] font-medium text-fg-muted">
              {label}
            </span>
            <input
              value={String(params[key] ?? '')}
              placeholder={placeholder}
              onChange={(e) => onChange(key, e.target.value)}
              className="w-full rounded-md border border-line bg-search px-2 py-1.5 text-[11px] text-fg outline-none placeholder:text-[rgb(109,111,120)] focus-visible:border-magic"
            />
          </label>
        ))}
      </div>

      <div className="space-y-2 border-t border-line pt-3">
        {FLAG_PARAMS.map(({ key, label }) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <span className="text-[11px] text-fg-subtle">{label}</span>
            <Switch
              checked={Boolean(params[key])}
              onCheckedChange={(v) => onChange(key, v)}
              aria-label={label}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
