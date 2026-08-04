import { EXTENSION_AUTH } from '@/lib/config'
import type { PromptRecord, PromptsPage } from '@/lib/api-types'

/**
 * Dev-harness client for prompts-server, mirroring src/background/api.ts so
 * the library can be exercised against live records.
 *
 * Goes through the Vite proxy (/pgapi -> prompts-server): the API sends no
 * CORS headers, so a direct call from the page fails. The extension itself is
 * unaffected — its requests come from the service worker.
 */
const BASE = '/pgapi'

const HEADERS = {
  'Content-Type': 'application/json',
  'X-Extension-Auth': EXTENSION_AUTH,
}

// Any real user id works; the routes are scoped but not access-controlled.
const UID = 'fIMQzmK9SamOgyWBFTfW'

async function get<T>(path: string): Promise<T> {
  const r = await fetch(`${BASE}${path}`, { headers: HEADERS })
  if (!r.ok) throw new Error(`${r.status} ${path}`)
  return (await r.json()) as T
}

export async function liveApi(method: string, params: unknown): Promise<unknown> {
  switch (method) {
    case 'tags.list':
      return get(`/api/tags/records/${UID}`)

    case 'magazines.list':
      return get(`/api/magazine/records/${UID}`)

    case 'prompts.list': {
      const { page } = params as { page: number }
      const r = await fetch(`${BASE}/api/prompts-library/records/${UID}`, {
        method: 'POST',
        headers: HEADERS,
        // skip is 1-based; 0 returns "invalid submission".
        body: JSON.stringify({ skip: Math.max(1, page), limit: '48', type: 'all' }),
      })
      if (!r.ok) throw new Error(`${r.status} prompts`)
      return (await r.json()) as PromptsPage
    }

    case 'prompts.search': {
      const needle = (params as { query: string }).query.trim().toLowerCase()
      if (!needle) return []
      const tags = await get<
        { tagName?: string; promptIds?: PromptRecord[] }[]
      >(`/api/tags/records/${UID}`)
      const seen = new Set<string>()
      const out: PromptRecord[] = []
      for (const tag of tags) {
        const nameHit = tag.tagName?.toLowerCase().includes(needle)
        for (const p of tag.promptIds ?? []) {
          if (!nameHit && !p.content?.toLowerCase().includes(needle)) continue
          const id = p._id ?? p.url ?? ''
          if (seen.has(id)) continue
          seen.add(id)
          out.push(p)
        }
      }
      return out
    }

    default:
      return null
  }
}
