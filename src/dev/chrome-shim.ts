/**
 * Minimal chrome.* stand-in so the content-script UI can be developed in a
 * plain browser tab with hot reload. Dev only — never part of a build.
 */
type Listener = (...args: unknown[]) => void

function makeArea(
  area: 'sync' | 'local',
  fire: (changes: object, area: string) => void,
) {
  const prefix = `pg-dev:${area}:`
  const read = (key: string) => {
    const raw = localStorage.getItem(prefix + key)
    return raw ? JSON.parse(raw) : undefined
  }
  return {
    async get(keys: string | string[]) {
      const list = Array.isArray(keys) ? keys : [keys]
      const out: Record<string, unknown> = {}
      for (const k of list) {
        const v = read(k)
        if (v !== undefined) out[k] = v
      }
      return out
    },
    async set(items: Record<string, unknown>) {
      const changes: Record<string, { oldValue: unknown; newValue: unknown }> = {}
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: read(k), newValue: v }
        localStorage.setItem(prefix + k, JSON.stringify(v))
      }
      fire(changes, area)
    },
  }
}

export function installChromeShim() {
  if ('chrome' in window && (window as { chrome?: { storage?: unknown } }).chrome?.storage)
    return

  const storageListeners = new Set<Listener>()
  const messageListeners = new Set<Listener>()
  const fire = (changes: object, area: string) =>
    storageListeners.forEach((l) => l(changes, area))

  const shim = {
    storage: {
      sync: makeArea('sync', fire),
      local: makeArea('local', fire),
      onChanged: {
        addListener: (l: Listener) => storageListeners.add(l),
        removeListener: (l: Listener) => storageListeners.delete(l),
      },
    },
    runtime: {
      onMessage: {
        addListener: (l: Listener) => messageListeners.add(l),
        removeListener: (l: Listener) => messageListeners.delete(l),
      },
      sendMessage: async (msg: unknown) => {
        messageListeners.forEach((l) => l(msg, {}, () => {}))
        return { ok: true }
      },
      openOptionsPage: () => window.open('/options/index.html', '_blank'),
    },
  }

  Object.defineProperty(window, 'chrome', { value: shim, configurable: true })

  // Stand-in for the Alt+Shift+S command, which the browser can't route here.
  window.addEventListener('keydown', (e) => {
    if (e.altKey && e.shiftKey && e.code === 'KeyS') {
      e.preventDefault()
      messageListeners.forEach((l) => l({ type: 'TOGGLE_SIDEBAR' }, {}, () => {}))
    }
  })
}
