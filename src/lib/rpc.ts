import type { Side } from './types'
import type {
  MagazineRecord,
  PromptsPage,
  PromptRecord,
  TagRecord,
  TemplateRecord,
} from './api-types'
import type { RemoteConfig } from './config'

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
  'templates.list': { req: void; res: TemplateRecord[] }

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
