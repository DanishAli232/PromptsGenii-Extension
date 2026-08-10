import { Switch } from '@/components/ui/switch'
import type { PromptParams } from '@/lib/prompt-model'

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
              className="w-full rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-[11px] text-fg outline-none backdrop-blur-sm placeholder:text-textcolor transition-colors focus-visible:border-magic-bright focus-visible:bg-white/[0.06]"
            />
          </label>
        ))}
      </div>

      <div className="space-y-2.5 border-t border-white/10 pt-3">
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