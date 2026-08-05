import { useCallback, useEffect, useState } from 'react'
import { LauncherButton } from '@/components/LauncherButton'
import { SidebarPanel } from '@/components/SidebarPanel'
import { Sidebar } from '@/components/sidebar/Sidebar'
import { CustomAIBox } from '@/components/sidebar/CustomAIBox'
import { SnapshotSelector } from '@/components/Snapshotselector'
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

export function App() {
  const [settings, setLocalSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)
  const [draftWidth, setDraftWidth] = useState<number | null>(null)
  const [customBox, setCustomBox] = useState<
    { image?: string; autoRun: boolean } | undefined
  >()
  /** Full-tab capture awaiting drag-to-select, set by the Snapshot menu item. */
  const [snapshotImage, setSnapshotImage] = useState<string | undefined>()
  /** A prompt handed back from the Custom box, forwarded into the composer. */
  const [injectedPrompt, setInjectedPrompt] = useState<string | undefined>()
  /** Bumped to ask the sidebar to show the API-key screen. */
  const [openApiKeys, setOpenApiKeys] = useState(0)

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
        case 'START_SNAPSHOT':
          // Show the drag-to-select overlay over the full-tab capture the
          // background already took. Nothing opens yet — that happens once
          // the user finishes dragging (see onSnapshotSelect below).
          setSnapshotImage(msg.fullImage)
          break
        case 'OPEN_TAB':
          if (msg.custom || msg.upload) {
            // "Custom" / "Upload an image" open the ask-about-an-image panel.
            setCustomBox({
              image: msg.upload ? undefined : msg.imageUrl,
              autoRun: false,
            })
          } else if (msg.imageUrl) {
            // "Get prompt from image" describes it straight away.
            setCustomBox({ image: msg.imageUrl, autoRun: Boolean(msg.generate) })
          }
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

  // ── Keep the panel inside the viewport ──────────────────────────────────
  // A width saved on a wide monitor must not spill off a narrow one, which is
  // what made the panel look broken on smaller screens.
  const [viewport, setViewport] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setViewport(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  if (!ready) return null

  // Leave a sliver of page visible so the panel never covers the whole tab.
  const roomy = Math.max(280, viewport - 40)
  const width = Math.min(
    MAX_WIDTH,
    roomy,
    Math.max(Math.min(MIN_WIDTH, roomy), draftWidth ?? settings.width),
  )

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
          onSideChange={(side) => void setSettings({ side })}
          onToggleFab={() => void setSettings({ fabVisible: !settings.fabVisible })}
          injectedPrompt={injectedPrompt}
          openApiKeysSignal={openApiKeys}
        />
      </SidebarPanel>

      {/*
        Rendered as a sibling of the panel, never inside it. The panel carries a
        `transform`, which makes it the containing block for position: fixed
        descendants — a dialog nested inside would centre itself on the 480px
        panel rather than the page.
      */}
      {customBox && (
        <CustomAIBox
          initialImage={customBox.image}
          autoRun={customBox.autoRun}
          onClose={() => setCustomBox(undefined)}
          onUsePrompt={(text) => setInjectedPrompt(text)}
          onOpenApiKeys={() => {
            setCustomBox(undefined)
            setOpenApiKeys((n) => n + 1)
          }}
        />
      )}

      {snapshotImage && (
        <SnapshotSelector
          fullImage={snapshotImage}
          onSelect={(cropped) => {
            setSnapshotImage(undefined)
            // Same entry point as "Get prompt from image" — the crop just
            // stands in for a clicked <img>'s src.
            setCustomBox({ image: cropped, autoRun: true })
            toggle(true)
          }}
          onCancel={() => setSnapshotImage(undefined)}
        />
      )}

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