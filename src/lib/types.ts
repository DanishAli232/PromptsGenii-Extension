export type Side = 'right' | 'left'

/** Which AI provider the prompt tools call. Names match the v1 storage keys. */
export type ProviderId = 'OpenAI' | 'GeminiAI' | 'openRouter'

export interface Settings {
  /** Show the floating launcher on pages. v1 called this `promptGeniiIcon`. */
  fabVisible: boolean
  /** Which edge the launcher + panel dock to. v1 called this `position`. */
  side: Side
  /** Panel width in px. v1 was a fixed 525. */
  width: number
  /** Hosts (e.g. "mail.google.com") where the extension stays dormant. */
  blocklist: string[]
}

/** v1's panel was max-w-[525px]; 540 is the ceiling it can be dragged to. */
export const DEFAULT_WIDTH = 525
export const MIN_WIDTH = 380
export const MAX_WIDTH = 540

export const DEFAULT_SETTINGS: Settings = {
  fabVisible: true,
  side: 'right',
  width: DEFAULT_WIDTH,
  blocklist: [],
}

/** Popup / background → content script. */
export type TabMessage =
  | { type: 'TOGGLE_SIDEBAR' }
  | { type: 'SET_SIDEBAR'; open: boolean }
  | {
      type: 'OPEN_TAB'
      tab: string
      /** Image the context menu was invoked on. */
      imageUrl?: string
      /** Start generating a prompt from that image immediately. */
      generate?: boolean
      /** Open straight into the upload panel. */
      upload?: boolean
      /** Open the ask-about-an-image panel. */
      custom?: boolean
    }
  | {
      type: 'START_SNAPSHOT'
      /** Full-tab capture from captureVisibleTab, awaiting drag-to-select. */
      fullImage: string
    }
  | { type: 'PING' }

export const STORAGE_KEYS = {
  settings: 'settings',
  open: 'sidebarOpen',
} as const