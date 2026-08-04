import { useEffect, useState, type ReactNode } from 'react'
import { Keyboard, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label, Textarea } from '@/components/ui/input'
import { Segmented } from '@/components/ui/segmented'
import { Switch } from '@/components/ui/switch'
import { SignInSetup } from './SignInSetup'
import { useSettings } from '@/lib/use-settings'
import { setSettings } from '@/lib/storage'
import {
  DEFAULT_SETTINGS,
  MAX_WIDTH,
  MIN_WIDTH,
  type Side,
} from '@/lib/types'

function Row({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: ReactNode
}) {
  return (
    <div className="flex items-center justify-between gap-6 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        {hint && <div className="text-xs text-fg-muted">{hint}</div>}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  )
}

export function Options() {
  const { settings, update, loaded } = useSettings()

  const [blocklistText, setBlocklistText] = useState('')
  useEffect(() => {
    if (loaded) setBlocklistText(settings.blocklist.join('\n'))
    // Only seed the textarea once, so typing is never clobbered by a sync echo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded])

  if (!loaded) return null

  function commitBlocklist(text: string) {
    update({
      blocklist: text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    })
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <header className="mb-8">
        <img
          src="/brand/wordmark.png"
          alt="PromptsGenii"
          className="h-9 w-auto object-contain object-left"
        />
        <p className="mt-2 text-xs text-fg-muted">Settings</p>
      </header>

      <SignInSetup />

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Appearance</CardTitle>
          <CardDescription>How the launcher and panel look on pages.</CardDescription>
        </CardHeader>
        <CardContent className="divide-y divide-line">
          <Row title="Floating button" hint="Show the launcher in the page corner">
            <Switch
              checked={settings.fabVisible}
              onCheckedChange={(v) => update({ fabVisible: v })}
              aria-label="Show the floating button"
            />
          </Row>

          <Row title="Dock to" hint="Which edge the panel slides in from">
            <Segmented<Side>
              aria-label="Sidebar side"
              value={settings.side}
              onChange={(side) => update({ side })}
              options={[
                { value: 'left', label: 'Left' },
                { value: 'right', label: 'Right' },
              ]}
            />
          </Row>


          <Row title="Panel width" hint="Also adjustable by dragging the panel edge">
            <div className="flex items-center gap-3">
              <input
                type="range"
                min={MIN_WIDTH}
                max={MAX_WIDTH}
                step={10}
                value={settings.width}
                onChange={(e) => update({ width: Number(e.target.value) })}
                aria-label="Panel width"
                className="w-40 accent-[var(--pg-magic)]"
              />
              <span className="w-12 text-right text-xs tabular-nums text-fg-muted">
                {settings.width}px
              </span>
            </div>
          </Row>
        </CardContent>
      </Card>

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Sites</CardTitle>
          <CardDescription>
            One hostname per line. The extension stays completely dormant on these —
            nothing is injected at all.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Label htmlFor="blocklist">Blocked hosts</Label>
          <Textarea
            id="blocklist"
            className="mt-1.5 font-mono text-xs"
            rows={5}
            placeholder={'mail.google.com\nfigma.com'}
            value={blocklistText}
            onChange={(e) => setBlocklistText(e.target.value)}
            onBlur={(e) => commitBlocklist(e.target.value)}
          />
          <p className="mt-1.5 text-xs text-fg-muted">
            Saved when you click away. Reload affected tabs to apply.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Shortcut</CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-between gap-6">
          <p className="text-sm">
            <kbd className="rounded border border-line bg-search px-1.5 py-0.5 text-xs">
              Alt
            </kbd>{' '}
            +{' '}
            <kbd className="rounded border border-line bg-search px-1.5 py-0.5 text-xs">
              Shift
            </kbd>{' '}
            +{' '}
            <kbd className="rounded border border-line bg-search px-1.5 py-0.5 text-xs">
              S
            </kbd>{' '}
            toggles the sidebar.
          </p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => chrome.tabs.create({ url: 'chrome://extensions/shortcuts' })}
          >
            <Keyboard />
            Change
          </Button>
        </CardContent>
      </Card>

      <div className="mt-6 flex justify-end">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            void setSettings(DEFAULT_SETTINGS)
            setBlocklistText('')
          }}
        >
          <RotateCcw />
          Reset to defaults
        </Button>
      </div>
    </main>
  )
}
