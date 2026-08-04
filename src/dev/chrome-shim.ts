/**
 * Minimal chrome.* stand-in so the content-script UI can be developed in a
 * plain browser tab with hot reload. Dev only — never part of a build.
 */
import { MAGAZINES, PROMPTS } from './fixtures'
import { liveRpc } from './live-rpc'

type Listener = (...args: unknown[]) => void

/**
 * Dev RPC. Firebase-backed calls go to the real project via live-rpc; the
 * prompts-server endpoints stay on fixtures because that API is separate.
 */
async function mockRpc(method: string, params: unknown): Promise<unknown> {
  switch (method) {
    case 'prompts.list':
      return { prompts: PROMPTS, promptscounts: 7 }
    case 'prompts.search': {
      const q = (params as { query: string }).query.toLowerCase()
      return PROMPTS.filter((p) => p.prompt.toLowerCase().includes(q))
    }
    case 'magazines.list':
      return MAGAZINES
    case 'config.get':
      return { serverUrl: 'https://example.invalid' }
    case 'ai.enhance':
      return {
        prompt:
          (params as { prompt: string }).prompt +
          ', ultra detailed, cinematic lighting, 8k',
      }
    case 'ai.imageToPrompt':
      return { prompt: 'a moody portrait lit by a single window, 35mm film grain' }
    default:
      return liveRpc(method, params)
  }
}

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
        const envelope = msg as { __pg?: string; method?: string; params?: unknown }
        if (envelope?.__pg === 'rpc') {
          try {
            return { ok: true, data: await mockRpc(envelope.method!, envelope.params) }
          } catch (err) {
            return { ok: false, error: err instanceof Error ? err.message : 'failed' }
          }
        }
        messageListeners.forEach((l) => l(msg, {}, () => {}))
        return { ok: true }
      },
      openOptionsPage: () => window.open('/dev/options.html', '_blank'),
      getURL: (path: string) => `/${path.replace(/^\//, '')}`,
      getManifest: () => ({ oauth2: { client_id: 'dev.apps.googleusercontent.com' } }),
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
