import { useState } from 'react'
import { LayoutGrid, PanelRight, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { Segmented } from '@/components/ui/segmented'
import { useSettings } from '@/lib/use-settings'
import { rpc } from '@/lib/rpc'
import type { Side } from '@/lib/types'

export function Popup() {
  const { settings, update, loaded } = useSettings()
  const [error, setError] = useState<string | null>(null)

  async function toggleSidebar() {
    const { delivered } = await rpc('ui.toggleActiveTab')
    if (delivered) window.close()
    else setError('This page does not allow extensions to run.')
  }

  if (!loaded) return <div className="h-52 w-[300px]" />

  return (
    <div className="w-[300px] p-4">
      <img
        src="/brand/wordmark.png"
        alt="PromptsGenii"
        className="mb-4 h-8 w-auto object-contain object-left"
      />

      <Button variant="gradient" className="w-full" onClick={toggleSidebar}>
        <PanelRight />
        Toggle sidebar
      </Button>

      {error && <p className="mt-2 text-[11px] leading-snug text-danger">{error}</p>}

      <Button
        variant="secondary"
        className="mt-2 w-full"
        onClick={() => void rpc('ui.openLibrary')}
      >
        <LayoutGrid />
        Prompt library
      </Button>

      <div className="mt-4 space-y-3 border-t border-line pt-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-medium">Floating button</div>
            <div className="text-[11px] text-fg-muted">Show the launcher on pages</div>
          </div>
          <Switch
            checked={settings.fabVisible}
            onCheckedChange={(v) => update({ fabVisible: v })}
            aria-label="Show the floating button"
          />
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="text-xs font-medium">Dock to</div>
          <Segmented<Side>
            aria-label="Sidebar side"
            value={settings.side}
            onChange={(side) => update({ side })}
            options={[
              { value: 'left', label: 'Left' },
              { value: 'right', label: 'Right' },
            ]}
          />
        </div>
      </div>

      <Button
        variant="ghost"
        size="sm"
        className="mt-3 w-full"
        onClick={() => chrome.runtime.openOptionsPage()}
      >
        <Settings />
        All settings
      </Button>

      <p className="mt-3 text-center text-[11px] text-fg-muted">
        <kbd className="rounded border border-line bg-search px-1.5 py-0.5">Alt</kbd>
        {' + '}
        <kbd className="rounded border border-line bg-search px-1.5 py-0.5">Shift</kbd>
        {' + '}
        <kbd className="rounded border border-line bg-search px-1.5 py-0.5">S</kbd>
      </p>
    </div>
  )
}
