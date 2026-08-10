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
  const [snapshotImage, setSnapshotImage] = useState<string | undefined>()
  const [injectedPrompt, setInjectedPrompt] = useState<string | undefined>()
  const [openApiKeys, setOpenApiKeys] = useState(0)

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

  console.log('[PG][App] message listener effect mounted')

  useEffect(() => {
    const listener = (msg: TabMessage, _s: unknown, respond: (r: unknown) => void) => {
      console.log('[PG][App] message received:', msg.type)
      switch (msg.type) {
        case 'TOGGLE_SIDEBAR':
          toggle()
          break
        case 'SET_SIDEBAR':
          toggle(msg.open)
          break
        case 'START_SNAPSHOT':
          console.log('[PG][App] START_SNAPSHOT, fullImage length =', msg.fullImage?.length)
          setSnapshotImage(msg.fullImage)
          break
        case 'OPEN_TAB':
          if (msg.custom || msg.upload) {
            setCustomBox({
              image: msg.upload ? undefined : msg.imageUrl,
              autoRun: false,
            })
          } else if (msg.imageUrl) {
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

  // ── Listen for Google image hover button clicks ─────────────────────────
  useEffect(() => {
    const handler = (e: Event) => {
      const { imageUrl, generate } = (e as CustomEvent).detail
      if (imageUrl) {
        setCustomBox({ image: imageUrl, autoRun: Boolean(generate) })
        toggle(true)
      }
    }
    window.addEventListener('promptsgenii:open-image', handler)
    return () => window.removeEventListener('promptsgenii:open-image', handler)
  }, [toggle])

  const [viewport, setViewport] = useState(() => window.innerWidth)
  useEffect(() => {
    const onResize = () => setViewport(window.innerWidth)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  if (!ready) return null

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