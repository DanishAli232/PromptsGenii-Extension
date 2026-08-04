import { useCallback, useEffect, useState } from 'react'
import { getSettings, onSettingsChanged, setSettings } from './storage'
import { DEFAULT_SETTINGS, type Settings } from './types'

/** Settings hook for the options page, live across all surfaces. */
export function useSettings() {
  const [settings, setLocal] = useState<Settings>(DEFAULT_SETTINGS)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    let alive = true
    void getSettings().then((s) => {
      if (!alive) return
      setLocal(s)
      setLoaded(true)
    })
    const off = onSettingsChanged(setLocal)
    return () => {
      alive = false
      off()
    }
  }, [])

  const update = useCallback((patch: Partial<Settings>) => {
    setLocal((prev) => ({ ...prev, ...patch })) // optimistic
    void setSettings(patch)
  }, [])

  return { settings, update, loaded }
}
