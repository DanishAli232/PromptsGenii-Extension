import type { ProviderId } from './types'

export interface ProviderKey {
  aikey: string
  /** v1 scoped a stored key to the account that entered it. */
  email: string
  model: string
}

export interface ProviderMeta {
  id: ProviderId
  label: string
  keyUrl: string
  keyPrefix?: string
  models: string[]
}

/**
 * Model lists refreshed from v1's hard-coded values, which had drifted badly:
 * it still defaulted to gpt-3.5-turbo and offered gemini-1.5-flash.
 */
export const PROVIDERS: Record<ProviderId, ProviderMeta> = {
  OpenAI: {
    id: 'OpenAI',
    label: 'OpenAI',
    keyUrl: 'https://platform.openai.com/api-keys',
    keyPrefix: 'sk-',
    models: ['gpt-4o', 'gpt-4o-mini', 'gpt-4.1', 'gpt-4.1-mini'],
  },
  GeminiAI: {
    id: 'GeminiAI',
    label: 'Google Gemini',
    keyUrl: 'https://aistudio.google.com/app/apikey',
    models: ['gemini-2.0-flash-001', 'gemini-1.5-pro', 'gemini-1.5-flash'],
  },
  openRouter: {
    id: 'openRouter',
    label: 'OpenRouter',
    keyUrl: 'https://openrouter.ai/keys',
    keyPrefix: 'sk-or-',
    models: [
      'openai/gpt-4o',
      'google/gemini-1.5-pro',
      'anthropic/claude-3.5-sonnet',
      'meta-llama/llama-3.1-70b-instruct',
    ],
  },
}

export const PROVIDER_IDS = Object.keys(PROVIDERS) as ProviderId[]

/** Compact labels, as v1 showed them in the image box's provider picker. */
export const PROVIDER_SHORT: Record<ProviderId, string> = {
  OpenAI: 'OpenAI',
  openRouter: 'openRouter',
  GeminiAI: 'Gemini',
}

/**
 * v1 stored each provider's key as a JSON *string* under its own
 * chrome.storage.local key and re-parsed it at a dozen call sites, each
 * wrapped in `JSON?.parse(...)` — an optional chain on the global `JSON`,
 * which is never nullish, so it never guarded anything. Parsing happens once,
 * here, and actually handles malformed data.
 */
export async function getProviderKey(id: ProviderId): Promise<ProviderKey | null> {
  const raw = await chrome.storage.local.get(id)
  const value = raw[id]
  if (typeof value !== 'string' || !value) return null
  try {
    const parsed = JSON.parse(value) as Partial<ProviderKey>
    if (!parsed.aikey) return null
    return {
      aikey: parsed.aikey,
      email: parsed.email ?? '',
      model: parsed.model || PROVIDERS[id].models[0],
    }
  } catch {
    return null
  }
}

export async function setProviderKey(
  id: ProviderId,
  key: ProviderKey,
): Promise<void> {
  await chrome.storage.local.set({ [id]: JSON.stringify(key) })
}

export async function clearProviderKey(id: ProviderId): Promise<void> {
  await chrome.storage.local.remove(id)
}

export async function getAllProviderKeys(): Promise<
  Partial<Record<ProviderId, ProviderKey>>
> {
  const entries = await Promise.all(
    PROVIDER_IDS.map(async (id) => [id, await getProviderKey(id)] as const),
  )
  return Object.fromEntries(entries.filter(([, v]) => v)) as Partial<
    Record<ProviderId, ProviderKey>
  >
}

/** Which provider the AI actions use. Mirrors v1's `defaultKey`. */
export async function getDefaultProvider(): Promise<ProviderId> {
  const { defaultKey } = await chrome.storage.local.get('defaultKey')
  return PROVIDER_IDS.includes(defaultKey as ProviderId)
    ? (defaultKey as ProviderId)
    : 'OpenAI'
}

export async function setDefaultProvider(id: ProviderId): Promise<void> {
  await chrome.storage.local.set({ defaultKey: id })
}
