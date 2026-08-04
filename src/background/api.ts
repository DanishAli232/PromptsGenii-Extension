import { CONFIG_API, EXTENSION_AUTH, type RemoteConfig } from '@/lib/config'
import type {
  MagazineRecord,
  PromptRecord,
  PromptsPage,
  TagRecord,
} from '@/lib/api-types'

/**
 * prompts-server client. Service-worker only — see rpc.ts for why.
 */

const JSON_HEADERS = {
  'Content-Type': 'application/json',
  'X-Extension-Auth': EXTENSION_AUTH,
}

/** Requests are aborted rather than hanging a page's spinner forever. */
const TIMEOUT_MS = 20_000

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: { ...JSON_HEADERS, ...init?.headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText} — ${url}`)
  return (await res.json()) as T
}

/**
 * The per-install identifier every endpoint is scoped by. v1 generated a
 * `uuid` on install but read `userID` on every request, so before sign-in the
 * calls went out with `undefined` in the path. Here one key is generated
 * lazily and reused.
 */
export async function getUserId(): Promise<string> {
  const { userID } = await chrome.storage.local.get('userID')
  if (typeof userID === 'string' && userID) return userID
  const generated = crypto.randomUUID()
  await chrome.storage.local.set({ userID: generated })
  return generated
}

let configCache: { value: RemoteConfig; at: number } | null = null
const CONFIG_TTL_MS = 10 * 60 * 1000

/**
 * `/os/getConfiguration` 404s on the current deployment. It is still called
 * opportunistically — if it ever returns a `serverUrl` again that takes
 * precedence — but a failure is no longer fatal, which it was in v1: every
 * tags/magazines/prompts call hung off this response, so when the endpoint
 * died the whole library went blank.
 */
export async function getConfig(): Promise<RemoteConfig> {
  if (configCache && Date.now() - configCache.at < CONFIG_TTL_MS) {
    return configCache.value
  }
  try {
    const value = await request<RemoteConfig>(`${CONFIG_API}/os/getConfiguration`)
    configCache = { value, at: Date.now() }
    return value
  } catch {
    const value: RemoteConfig = { serverUrl: CONFIG_API }
    configCache = { value, at: Date.now() }
    return value
  }
}

async function apiBase(): Promise<string> {
  const { serverUrl } = await getConfig()
  return (serverUrl || CONFIG_API).replace(/\/$/, '')
}

/**
 * `page` is 1-based. The server rejects `skip: 0` with
 * `404 {"status":"invalid submission"}`, which is what a 0-based caller hits
 * on its very first request.
 */
export async function listPrompts(page: number, type: string): Promise<PromptsPage> {
  const [base, userId] = await Promise.all([apiBase(), getUserId()])
  return request<PromptsPage>(`${base}/api/prompts-library/records/${userId}`, {
    method: 'POST',
    body: JSON.stringify({ skip: Math.max(1, page), limit: '48', type }),
  })
}

/**
 * The dedicated search route (`/prompts/searchTags/...`) 404s on the current
 * deployment, so search runs against the tag index instead: tags carry their
 * matching prompts inline under `promptIds`.
 */
export async function searchPrompts(query: string): Promise<PromptRecord[]> {
  const needle = query.trim().toLowerCase()
  if (!needle) return []

  const tags = await listTags()
  const seen = new Set<string>()
  const out: PromptRecord[] = []

  for (const tag of tags) {
    const nameHit = tag.tagName?.toLowerCase().includes(needle)
    for (const prompt of tag.promptIds ?? []) {
      const contentHit = prompt.content?.toLowerCase().includes(needle)
      if (!nameHit && !contentHit) continue
      const id = prompt._id ?? prompt.url ?? ''
      if (seen.has(id)) continue
      seen.add(id)
      out.push(prompt)
    }
  }
  return out
}

export async function listTags(): Promise<TagRecord[]> {
  const [base, userId] = await Promise.all([apiBase(), getUserId()])
  return request<TagRecord[]>(`${base}/api/tags/records/${userId}`)
}

export async function listMagazines(): Promise<MagazineRecord[]> {
  const [base, userId] = await Promise.all([apiBase(), getUserId()])
  return request<MagazineRecord[]>(`${base}/api/magazine/records/${userId}`)
}


// ── Notifications & admin actions ─────────────────────────────────────────

/**
 * v1's `changeStatusofUser` / `deleteAuthUser` — the server emails the seat
 * holder when they are added to or removed from a license.
 */
export async function notifyUser(payload: Record<string, unknown>): Promise<void> {
  const [base, userId] = await Promise.all([apiBase(), getUserId()])
  await request(`${base}/api/user/send-email/${userId}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/** v1's `statusEmailToAdmin` — the upgrade request from the Overplan screen. */
export async function notifyAdmin(payload: Record<string, unknown>): Promise<void> {
  const base = await apiBase()
  await request(`${base}/api/user/send-email/admin`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

/** v1's `deleteMagazineImage` — removes one image from a magazine. */
export async function deleteMagazineImage(
  payload: Record<string, unknown>,
): Promise<void> {
  await request(`${CONFIG_API}/magazine/list`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  })
}
