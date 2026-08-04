import { DEFAULT_SETTINGS, STORAGE_KEYS, type Settings } from './types'

/** Read settings, merged over the defaults so new keys never come back undefined. */
export async function getSettings(): Promise<Settings> {
  const raw = await chrome.storage.sync.get(STORAGE_KEYS.settings)
  return { ...DEFAULT_SETTINGS, ...(raw[STORAGE_KEYS.settings] ?? {}) }
}

export async function setSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch }
  await chrome.storage.sync.set({ [STORAGE_KEYS.settings]: next })
  return next
}

/** The sidebar's open/closed state persists across navigations. */
export async function getOpenState(): Promise<boolean> {
  const raw = await chrome.storage.local.get(STORAGE_KEYS.open)
  return Boolean(raw[STORAGE_KEYS.open])
}

export async function setOpenState(open: boolean): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.open]: open })
}

/** Subscribe to settings changes from any surface (options page, other tabs). */
export function onSettingsChanged(cb: (s: Settings) => void): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area === 'sync' && changes[STORAGE_KEYS.settings]) {
      cb({ ...DEFAULT_SETTINGS, ...(changes[STORAGE_KEYS.settings].newValue ?? {}) })
    }
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}

export function onOpenStateChanged(cb: (open: boolean) => void): () => void {
  const listener = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area === 'local' && changes[STORAGE_KEYS.open]) {
      cb(Boolean(changes[STORAGE_KEYS.open].newValue))
    }
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
