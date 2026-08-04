import type { Side } from './types'
import type {
  MagazineRecord,
  PromptsPage,
  PromptRecord,
  TagRecord,
} from './api-types'
import type { RemoteConfig } from './config'
import type {
  CatalogGroup,
  CatalogItem,
  LicenseState,
  TemplateGroup,
} from './catalog-types'
import type { Account } from './session'
import type { AuthSetup } from '../background/auth'
import type { BookmarkGroup } from '../background/firestore'
import type { HistoryEntry } from './api-types'

/**
 * Typed request/response over chrome.runtime.sendMessage.
 *
 * Every network call lives in the service worker and is reached through here.
 * That is the substantive change from v1, which called `fetch` and the
 * Firestore SDK directly from the content script — both of which run in the
 * *page's* security context, so a site with a strict connect-src CSP, or one
 * that simply refuses the CORS preflight, broke the extension. The service
 * worker has none of those constraints.
 *
 * It also replaces v1's fire-and-forget pattern (sendMessage out, wait for an
 * unrelated `chrome.tabs.sendMessage` to come back with a matching `action`
 * string) with ordinary awaitable promises.
 */
export interface RpcMap {
  'config.get': { req: void; res: RemoteConfig }

  'prompts.list': { req: { page: number; type: string }; res: PromptsPage }
  'prompts.search': { req: { query: string }; res: PromptRecord[] }
  'tags.list': { req: void; res: TagRecord[] }
  'magazines.list': { req: void; res: MagazineRecord[] }

  /** Firestore-backed grids for the sidebar. */
  'catalog.filters': { req: void; res: CatalogGroup[] }
  'catalog.templates': { req: void; res: TemplateGroup[] }

  /** AI actions, executed with the user's own provider key. */
  'ai.enhance': { req: { prompt: string }; res: { prompt: string } }
  'ai.imageToPrompt': {
    req: { imageUrl: string; question?: string }
    res: { prompt: string }
  }

  /** Auth + entitlements. Email/password is the primary flow, as in v1. */
  'auth.state': { req: void; res: Account & { googleConfigured: boolean } }
  'auth.setup': { req: void; res: AuthSetup }
  'auth.signIn': { req: { email: string; password: string }; res: Account }
  'auth.signUp': { req: { email: string; password: string }; res: Account }
  'auth.signInWithGoogle': { req: void; res: Account }
  'auth.resetPassword': { req: { email: string }; res: null }
  'auth.signOut': { req: void; res: null }

  /** Prompt history — the user document's `History` array. */
  'history.list': { req: void; res: HistoryEntry[] }
  'history.add': { req: { entry: HistoryEntry }; res: HistoryEntry[] }
  'history.clear': { req: void; res: null }

  /** Bookmarks — the user document's `bookmarks` array, grouped by category. */
  'bookmarks.list': { req: void; res: BookmarkGroup[] }
  'bookmarks.toggle': {
    req: {
      maintitle: string
      item: CatalogItem
      type: 'filters' | 'templates'
    }
    res: BookmarkGroup[]
  }

  'settings.setDefaultKey': { req: { key: string }; res: null }

  /** Server-sent notifications, ported from v1's background.js. */
  'notify.user': { req: Record<string, unknown>; res: null }
  'notify.admin': { req: Record<string, unknown>; res: null }
  'magazine.deleteImage': { req: Record<string, unknown>; res: null }

  /** v1's `reloadPage` — the popup reloads the active tab after a change. */
  'ui.reloadActiveTab': { req: void; res: null }

  /** License seats, for the admin screen. */
  'license.state': { req: void; res: LicenseState }
  'license.addSeat': { req: { email: string; licenseKey: string }; res: LicenseState }
  'license.removeSeat': { req: { email: string }; res: LicenseState }
  'license.setSeatActive': {
    req: { email: string; activate: boolean }
    res: LicenseState
  }

  'ui.openOptions': { req: void; res: null }
  'ui.openLibrary': { req: { license?: boolean } | void; res: null }
  'ui.toggleActiveTab': { req: void; res: { delivered: boolean } }
  'ui.setSide': { req: { side: Side }; res: null }
}

export type RpcMethod = keyof RpcMap

export interface RpcRequest<K extends RpcMethod = RpcMethod> {
  __pg: 'rpc'
  method: K
  params: RpcMap[K]['req']
}

export type RpcResponse<K extends RpcMethod = RpcMethod> =
  | { ok: true; data: RpcMap[K]['res'] }
  | { ok: false; error: string }

export function isRpcRequest(value: unknown): value is RpcRequest {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { __pg?: unknown }).__pg === 'rpc'
  )
}

export class RpcError extends Error {
  constructor(
    public readonly method: RpcMethod,
    message: string,
  ) {
    super(`${method}: ${message}`)
    this.name = 'RpcError'
  }
}

/** Call a service-worker handler. Rejects with RpcError on failure. */
export async function rpc<K extends RpcMethod>(
  method: K,
  ...[params]: RpcMap[K]['req'] extends void ? [] : [RpcMap[K]['req']]
): Promise<RpcMap[K]['res']> {
  const request: RpcRequest<K> = {
    __pg: 'rpc',
    method,
    params: params as RpcMap[K]['req'],
  }

  let response: RpcResponse<K> | undefined
  try {
    response = (await chrome.runtime.sendMessage(request)) as RpcResponse<K>
  } catch (err) {
    // The worker was asleep and failed to wake, or the extension reloaded.
    throw new RpcError(method, err instanceof Error ? err.message : 'unreachable')
  }

  if (!response) throw new RpcError(method, 'no response from service worker')
  if (!response.ok) throw new RpcError(method, response.error)
  return response.data
}
