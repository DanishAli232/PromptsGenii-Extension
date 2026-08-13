import { FIREBASE_CONFIG } from '@/lib/config'
import type { CatalogGroup, CatalogItem, TemplateGroup } from '@/lib/catalog-types'
import { getMaxUsers } from '@/lib/plan'

/**
 * Dev-harness RPC backed by the REAL Firebase project.
 *
 * Mirrors what the service worker does, so the UI can be exercised against
 * live data in a plain browser tab. Credentials are whatever you type into
 * the sign-in form — nothing is hard-coded, and the session lives only in
 * memory for the page's lifetime.
 */

const BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents`
const IDENTITY = 'https://identitytoolkit.googleapis.com/v1'

type Fs = Record<string, unknown>

const decode = (v: any): unknown => {
  if (!v) return undefined
  if ('nullValue' in v) return null
  if ('booleanValue' in v) return v.booleanValue
  if ('integerValue' in v) return Number(v.integerValue)
  if ('doubleValue' in v) return v.doubleValue
  if ('stringValue' in v) return v.stringValue
  if ('timestampValue' in v) return v.timestampValue
  if ('arrayValue' in v) return (v.arrayValue.values ?? []).map(decode)
  if ('mapValue' in v) return fields(v.mapValue.fields)
  return undefined
}

const fields = (f: any): Fs =>
  Object.fromEntries(Object.entries(f ?? {}).map(([k, v]) => [k, decode(v)]))

const encode = (v: unknown): any => {
  if (v === null || v === undefined) return { nullValue: null }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (typeof v === 'number')
    return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v }
  if (typeof v === 'string') return { stringValue: v }
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } }
  return {
    mapValue: {
      fields: Object.fromEntries(
        Object.entries(v as object).map(([k, x]) => [k, encode(x)]),
      ),
    },
  }
}

let token: string | null = null
let userDocId = ''
let email = ''

const auth = (): Record<string, string> =>
  token ? { Authorization: `Bearer ${token}` } : {}

async function get(path: string) {
  const r = await fetch(`${BASE}/${path}`, { headers: auth() })
  if (!r.ok) return null
  return fields((await r.json()).fields)
}

async function patch(path: string, data: Fs) {
  const mask = Object.keys(data)
    .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
    .join('&')
  await fetch(`${BASE}/${path}?${mask}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...auth() },
    body: JSON.stringify({
      fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)])),
    }),
  })
}

async function listAll(collection: string): Promise<Fs[]> {
  const out: Fs[] = []
  let pageToken: string | undefined
  do {
    const p = new URLSearchParams({ pageSize: '300' })
    if (pageToken) p.set('pageToken', pageToken)
    const j = await (await fetch(`${BASE}/${collection}?${p}`, { headers: auth() })).json()
    for (const d of j.documents ?? []) out.push(fields(d.fields))
    pageToken = j.nextPageToken
  } while (pageToken)
  return out
}

function toGroups(docs: Fs[]): CatalogGroup[] {
  const groups: CatalogGroup[] = []
  for (const raw of docs) {
    const g = raw.data as { title?: string; subtitle?: string; data?: unknown[] }
    if (!g?.title || !Array.isArray(g.data)) continue
    const items = g.data.filter(
      (i): i is CatalogItem =>
        typeof i === 'object' && i !== null && typeof (i as CatalogItem).title === 'string',
    )
    if (items.length) groups.push({ title: g.title, subtitle: g.subtitle, data: items })
  }
  return groups
}

function toTemplateGroups(docs: Fs[]): TemplateGroup[] {
  const byTitle = new Map<string, TemplateGroup>()
  for (const g of toGroups(docs)) {
    const entry = byTitle.get(g.title) ?? { title: g.title, subgroups: [] }
    entry.subgroups.push({ subtitle: g.subtitle?.trim() || g.title, data: g.data })
    byTitle.set(g.title, entry)
  }
  return [...byTitle.values()].sort((a, b) => a.title.localeCompare(b.title))
}

async function signIn(e: string, password: string) {
  const r = await fetch(
    `${IDENTITY}/accounts:signInWithPassword?key=${FIREBASE_CONFIG.apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: e.trim(), password, returnSecureToken: true }),
    },
  )
  const data = await r.json()
  if (!r.ok) throw new Error(data?.error?.message ?? 'sign-in failed')

  token = data.idToken
  email = data.email

  const q = await (
    await fetch(`${BASE}:runQuery`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth() },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'users' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'email' },
              op: 'EQUAL',
              value: { stringValue: email },
            },
          },
          limit: 1,
        },
      }),
    })
  ).json()
  userDocId = q.find((x: any) => x.document)?.document?.name.split('/').pop() ?? ''
}

async function account() {
  if (!token) return { session: null, paid: false, licensed: false, admin: false, name: '' }
  const doc = (await get(`users/${userDocId}`)) ?? {}
  return {
    session: {
      uid: 'dev',
      userDocId,
      email,
      displayName: '',
      photoUrl: '',
      idToken: token,
      refreshToken: '',
      expiresAt: Date.now() + 3_600_000,
    },
    paid: Boolean(doc.plan),
    licensed: false,
    admin: Boolean(doc.adminLogin),
    name: (doc.userInfo as any)?.name ?? '',
  }
}

export async function liveRpc(method: string, params: any): Promise<unknown> {
  switch (method) {
    case 'auth.state':
      return { ...(await account()), googleConfigured: true }
    case 'auth.signIn':
      await signIn(params.email, params.password)
      return account()
    case 'auth.signOut':
      token = null
      userDocId = ''
      return null
    case 'auth.setup':
      return { method: 'web', extensionId: 'dev', redirectUri: 'https://dev.chromiumapp.org/' }

    case 'catalog.filters':
      return toGroups(await listAll('filters')).sort((a, b) =>
        a.title.localeCompare(b.title),
      )
    case 'catalog.templates':
      return toTemplateGroups(await listAll('templates'))

    case 'history.list': {
      const doc = (await get(`users/${userDocId}`)) ?? {}
      return [...((doc.History as unknown[]) ?? [])].reverse()
    }
    case 'history.add': {
      const doc = (await get(`users/${userDocId}`)) ?? {}
      const next = [...((doc.History as unknown[]) ?? []), params.entry]
      await patch(`users/${userDocId}`, { History: next })
      return [...next].reverse()
    }
    case 'history.clear':
      await patch(`users/${userDocId}`, { History: [] })
      return null

    case 'bookmarks.list': {
      const doc = (await get(`users/${userDocId}`)) ?? {}
      return (doc.bookmarks as unknown[]) ?? []
    }
    case 'bookmarks.toggle': {
      const doc = (await get(`users/${userDocId}`)) ?? {}
      const groups = ((doc.bookmarks as any[]) ?? []).slice()
      const idx = groups.findIndex((g) => g.maintitle === params.maintitle)
      let next
      if (idx === -1) {
        next = [...groups, { maintitle: params.maintitle, data: [{ ...params.item, type: params.type }] }]
      } else {
        const exists = groups[idx].data.some((d: any) => d.title === params.item.title)
        const data = exists
          ? groups[idx].data.filter((d: any) => d.title !== params.item.title)
          : [...groups[idx].data, { ...params.item, type: params.type }]
        next = data.length
          ? groups.map((g, i) => (i === idx ? { ...g, data } : g))
          : groups.filter((_, i) => i !== idx)
      }
      await patch(`users/${userDocId}`, { bookmarks: next })
      return next
    }

    case 'license.state': {
      const doc = (await get(`users/${userDocId}`)) ?? {}
      const rawPlans = (doc.plans as any[]) ?? []
      return {
        plans: rawPlans
          .filter((p) => p?.type && !String(p.type).trim().toUpperCase().startsWith('T1'))
          .map((p) => ({ ...p, maxUsers: getMaxUsers(p) })),
        seats: (doc.loginIds as any[]) ?? [],
      }
    }

    case 'settings.setDefaultKey':
      return null
    case 'notify.user':
    case 'notify.admin':
    case 'magazine.deleteImage':
      // No-ops in dev: these hit prompts-server, not Firebase.
      return null
    case 'license.setSeatActive':
    case 'license.addSeat':
    case 'license.removeSeat': {
      const doc = (await get(`users/${userDocId}`)) ?? {}
      const rawPlans = (doc.plans as any[]) ?? []
      return {
        plans: rawPlans
          .filter((p) => p?.type && !String(p.type).trim().toUpperCase().startsWith('T1'))
          .map((p) => ({ ...p, maxUsers: getMaxUsers(p) })),
        seats: (doc.loginIds as any[]) ?? [],
      }
    }

    case 'ui.toggleActiveTab':
      return { delivered: true }
    default:
      return null
  }
}
