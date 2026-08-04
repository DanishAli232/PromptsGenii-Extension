import { useCallback, useEffect, useRef, useState } from 'react'
import { LauncherButton } from '@/components/LauncherButton'
import { SidebarPanel } from '@/components/SidebarPanel'
import { Sidebar } from '@/components/sidebar/Sidebar'
import {
  getOpenState,
  getSettings,
  onOpenStateChanged,
  onSettingsChanged,
  setOpenState,
  setSettings,
} from '@/lib/storage'
import { asset, ASSETS } from '@/lib/assets'
import {
  DEFAULT_SETTINGS,
  MAX_WIDTH,
  MIN_WIDTH,
  type Settings,
  type TabMessage,
} from '@/lib/types'
import { insertIntoPage, trackPageFocus } from './page-insert'

export function App({ host }: { host: HTMLElement }) {
  const [settings, setLocalSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [draftWidth, setDraftWidth] = useState<number | null>(null)
  const [pendingImage, setPendingImage] = useState<string | undefined>()

  // ── Boot: hydrate from storage before painting anything ──────────────────
  useEffect(() => {
    let alive = true
    void Promise.all([getSettings(), getOpenState()]).then(([s, o]) => {
      if (!alive) return
      setLocalSettings(s)
      setOpen(o)
      setReady(true)
    })
    return () => {
      alive = false
    }
  }, [])

  // ── Stay in sync with the options page, the popup and other tabs ─────────
  useEffect(() => {
    const offSettings = onSettingsChanged(setLocalSettings)
    const offOpen = onOpenStateChanged(setOpen)
    return () => {
      offSettings()
      offOpen()
    }
  }, [])

  const toggle = useCallback((next?: boolean) => {
    setOpen((prev) => {
      const value = next ?? !prev
      void setOpenState(value)
      return value
    })
  }, [])

  // ── Commands from the toolbar popup, shortcut and context menus ──────────
  useEffect(() => {
    const listener = (msg: TabMessage, _s: unknown, respond: (r: unknown) => void) => {
      switch (msg.type) {
        case 'TOGGLE_SIDEBAR':
          toggle()
          break
        case 'SET_SIDEBAR':
          toggle(msg.open)
          break
        case 'OPEN_TAB':
          if (msg.imageUrl) setPendingImage(msg.imageUrl)
          toggle(true)
          break
        case 'PING':
          break
      }
      respond({ ok: true })
      return false
    }
    chrome.runtime.onMessage.addListener(listener)
    return () => chrome.runtime.onMessage.removeListener(listener)
  }, [toggle])

  // ── Esc closes. Capture phase, so pages that swallow keydown still lose ──
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        toggle(false)
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, toggle])

  // ── Remember what the user was typing in, for the Insert action ──────────
  const lastFocused = useRef<HTMLElement | null>(null)
  useEffect(() => trackPageFocus(host, lastFocused), [host])

  if (!ready) return null

  const width = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, draftWidth ?? settings.width))

  return (
    <>
      <SidebarPanel
        open={open}
        side={settings.side}
        width={width}
        onWidthChange={setDraftWidth}
        onWidthCommit={(w) => {
          setDraftWidth(null)
          void setSettings({ width: w })
        }}
      >
        <Sidebar
          settings={{ ...settings, width }}
          pendingImage={pendingImage}
          onSideChange={(side) => void setSettings({ side })}
          onToggleFab={() => void setSettings({ fabVisible: !settings.fabVisible })}
          onInsert={(text) => insertIntoPage(lastFocused.current, text)}
        />
      </SidebarPanel>

      {settings.fabVisible && (
        <LauncherButton
          open={open}
          side={settings.side}
          offset={width}
          logoUrl={asset(ASSETS.icon48)}
          onClick={() => toggle()}
          onHide={() => void setSettings({ fabVisible: false })}
        />
      )}
    </>
  )
}
