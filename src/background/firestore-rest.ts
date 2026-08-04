import { FIREBASE_CONFIG } from '@/lib/config'

/**
 * A minimal Firestore REST client.
 *
 * Replaces `firebase/firestore/lite`. The SDK cannot be handed a raw ID token
 * — it wants the Auth SDK's internal token provider, which does not run in an
 * MV3 service worker. Talking to the REST API directly sidesteps that, keeps
 * every call self-contained (so the worker can be recycled between them), and
 * removes ~160KB from the worker bundle.
 */

const BASE = `https://firestore.googleapis.com/v1/projects/${FIREBASE_CONFIG.projectId}/databases/(default)/documents`

/** Firestore's typed-value wire format. */
export type FsValue =
  | { nullValue: null }
  | { booleanValue: boolean }
  | { integerValue: string }
  | { doubleValue: number }
  | { stringValue: string }
  | { timestampValue: string }
  | { arrayValue: { values?: FsValue[] } }
  | { mapValue: { fields?: Record<string, FsValue> } }

export interface FsDocument {
  name: string
  fields?: Record<string, FsValue>
}

/** Firestore value → plain JS. */
export function decode(value: FsValue | undefined): unknown {
  if (!value) return undefined
  if ('nullValue' in value) return null
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return value.doubleValue
  if ('stringValue' in value) return value.stringValue
  if ('timestampValue' in value) return value.timestampValue
  if ('arrayValue' in value) return (value.arrayValue.values ?? []).map(decode)
  if ('mapValue' in value) return decodeFields(value.mapValue.fields)
  return undefined
}

export function decodeFields(
  fields: Record<string, FsValue> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(fields ?? {})) {
    out[key] = decode(value)
  }
  return out
}

/** Plain JS → Firestore value. */
export function encode(value: unknown): FsValue {
  if (value === null || value === undefined) return { nullValue: null }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') {
    return Number.isInteger(value)
      ? { integerValue: String(value) }
      : { doubleValue: value }
  }
  if (typeof value === 'string') return { stringValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(encode) } }
  if (typeof value === 'object') {
    return { mapValue: { fields: encodeFields(value as Record<string, unknown>) } }
  }
  return { nullValue: null }
}

export function encodeFields(
  data: Record<string, unknown>,
): Record<string, FsValue> {
  const out: Record<string, FsValue> = {}
  for (const [key, value] of Object.entries(data)) out[key] = encode(value)
  return out
}

/** The caller supplies the current ID token, or null for an anonymous read. */
export type TokenSource = () => Promise<string | null>

async function call<T>(
  path: string,
  token: string | null,
  init?: RequestInit,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
    signal: AbortSignal.timeout(20_000),
  })

  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as {
      error?: { message?: string }
    } | null
    throw new Error(body?.error?.message ?? `Firestore ${res.status}`)
  }
  return (await res.json()) as T
}

/** Read one document. Returns null on 404 rather than throwing. */
export async function getDocument(
  path: string,
  token: string | null,
): Promise<{ id: string; data: Record<string, unknown> } | null> {
  try {
    const doc = await call<FsDocument>(`/${path}`, token)
    return { id: doc.name.split('/').pop()!, data: decodeFields(doc.fields) }
  } catch (err) {
    if (err instanceof Error && /not found/i.test(err.message)) return null
    throw err
  }
}

/** List a whole collection, following pagination. */
export async function listCollection(
  collection: string,
  token: string | null,
): Promise<{ id: string; data: Record<string, unknown> }[]> {
  const out: { id: string; data: Record<string, unknown> }[] = []
  let pageToken: string | undefined

  do {
    const query = new URLSearchParams({ pageSize: '300' })
    if (pageToken) query.set('pageToken', pageToken)
    const page = await call<{ documents?: FsDocument[]; nextPageToken?: string }>(
      `/${collection}?${query}`,
      token,
    )
    for (const doc of page.documents ?? []) {
      out.push({ id: doc.name.split('/').pop()!, data: decodeFields(doc.fields) })
    }
    pageToken = page.nextPageToken
  } while (pageToken)

  return out
}

/**
 * Single-field equality query — this is how v1 located a user, and it has to
 * stay that way: the `users` document id is a random Firestore id, not the
 * auth UID, so a direct get by UID always 404s.
 */
export async function queryByField(
  collection: string,
  field: string,
  value: string,
  token: string | null,
  limit = 1,
): Promise<{ id: string; data: Record<string, unknown> }[]> {
  const rows = await call<{ document?: FsDocument }[]>(':runQuery', token, {
    method: 'POST',
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId: collection }],
        where: {
          fieldFilter: {
            field: { fieldPath: field },
            op: 'EQUAL',
            value: { stringValue: value },
          },
        },
        limit,
      },
    }),
  })

  return rows
    .filter((r) => r.document)
    .map((r) => ({
      id: r.document!.name.split('/').pop()!,
      data: decodeFields(r.document!.fields),
    }))
}

/**
 * Patch specific fields. `updateMask` matters — without it Firestore replaces
 * the entire document, which would silently drop every field not sent.
 */
export async function patchDocument(
  path: string,
  fields: Record<string, unknown>,
  token: string | null,
): Promise<void> {
  const mask = Object.keys(fields)
    .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
    .join('&')

  await call(`/${path}?${mask}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ fields: encodeFields(fields) }),
  })
}
