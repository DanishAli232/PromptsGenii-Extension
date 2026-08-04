import { CONFIG_API, EXTENSION_AUTH, type RemoteConfig } from '@/lib/config'
import type {
  MagazineRecord,
  PromptRecord,
  PromptsPage,
  TagRecord,
  TemplatesResponse,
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
 * `/os/getConfiguration` hands back the service map; the /api/* routes hang
 * off its `serverUrl`, so it is fetched once and cached.
 */
export async function getConfig(): Promise<RemoteConfig> {
  if (configCache && Date.now() - configCache.at < CONFIG_TTL_MS) {
    return configCache.value
  }
  const value = await request<RemoteConfig>(`${CONFIG_API}/os/getConfiguration`)
  configCache = { value, at: Date.now() }
  return value
}

async function apiBase(): Promise<string> {
  const { serverUrl } = await getConfig()
  if (!serverUrl) throw new Error('remote config did not include serverUrl')
  return serverUrl.replace(/\/$/, '')
}

export async function listPrompts(page: number, type: string): Promise<PromptsPage> {
  const [base, userId] = await Promise.all([apiBase(), getUserId()])
  return request<PromptsPage>(`${base}/api/prompts-library/records/${userId}`, {
    method: 'POST',
    body: JSON.stringify({ skip: page, limit: '48', type }),
  })
}

export async function searchPrompts(query: string): Promise<PromptRecord[]> {
  const userId = await getUserId()
  return request<PromptRecord[]>(
    `${CONFIG_API}/prompts/searchTags/${encodeURIComponent(query)}/${userId}`,
  )
}

export async function listTags(): Promise<TagRecord[]> {
  const [base, userId] = await Promise.all([apiBase(), getUserId()])
  return request<TagRecord[]>(`${base}/api/tags/records/${userId}`)
}

export async function listMagazines(): Promise<MagazineRecord[]> {
  const [base, userId] = await Promise.all([apiBase(), getUserId()])
  return request<MagazineRecord[]>(`${base}/api/magazine/records/${userId}`)
}

export async function listTemplates() {
  const userId = await getUserId()
  const data = await request<TemplatesResponse>(`${CONFIG_API}/templates/${userId}`)
  return data.templates ?? []
}
