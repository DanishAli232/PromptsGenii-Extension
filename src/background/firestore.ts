import type {
  CatalogGroup,
  CatalogItem,
  LicenseSeat,
  LicenseState,
  TemplateGroup,
} from '@/lib/catalog-types'
import type { HistoryEntry } from '@/lib/api-types'
import { getMaxUsers } from '@/lib/plan'
import { authToken } from './auth'
import {
  getDocument,
  listCollection,
  patchDocument,
  queryByField,
} from './firestore-rest'

/**
 * Firestore access, service-worker only.
 *
 * These shapes were read off the live promptcreator360 project rather than
 * inferred from v1's (entirely `any`-typed) code:
 *
 *   filters/{Category}   → data: { title, data: [{ title, image }] }
 *   templates/{Name}     → data: { title, subtitle, data: [{ title, image }] }
 *   users/{randomId}     → email, plan, defaultKey, adminLogin, userInfo,
 *                          History[], bookmarks[{ maintitle, data[] }], uuids[]
 *
 * Two details that are easy to get wrong: the user document id is a random
 * Firestore id (NOT the auth UID), and history lives under `History` with a
 * capital H.
 */

// ── Catalogue ─────────────────────────────────────────────────────────────

function toGroup(raw: Record<string, unknown>): CatalogGroup | null {
  const group = raw.data as
    | { title?: string; subtitle?: string; data?: unknown[] }
    | undefined
  if (!group?.title || !Array.isArray(group.data)) return null

  const items = group.data.filter(
    (item): item is CatalogItem =>
      typeof item === 'object' &&
      item !== null &&
      typeof (item as CatalogItem).title === 'string',
  )
  if (items.length === 0) return null

  return { title: group.title, subtitle: group.subtitle, data: items }
}

async function readCatalog(name: 'filters' | 'templates'): Promise<CatalogGroup[]> {
  const docs = await listCollection(name, await authToken())
  return docs
    .map((d) => toGroup(d.data))
    .filter((g): g is CatalogGroup => g !== null)
}

/** Filters are one level — no document carries a subtitle. */
export async function listFilters(): Promise<CatalogGroup[]> {
  const groups = await readCatalog('filters')
  return groups.sort((a, b) => a.title.localeCompare(b.title))
}

/**
 * Templates are two levels: one document per (title, subtitle). Grouping them
 * back into title → subgroups is what produces v1's second row of chips.
 */
export async function listTemplateGroups(): Promise<TemplateGroup[]> {
  const groups = await readCatalog('templates')

  const byTitle = new Map<string, TemplateGroup>()
  for (const group of groups) {
    const entry = byTitle.get(group.title) ?? { title: group.title, subgroups: [] }
    entry.subgroups.push({
      subtitle: group.subtitle?.trim() || group.title,
      data: group.data,
    })
    byTitle.set(group.title, entry)
  }

  return [...byTitle.values()].sort((a, b) => a.title.localeCompare(b.title))
}

// ── User document ─────────────────────────────────────────────────────────

export type BookmarkGroup = { maintitle: string; data: CatalogItem[] }

export interface UserDoc {
  email?: string
  plan?: boolean
  adminLogin?: boolean
  defaultKey?: string
  History?: HistoryEntry[]
  bookmarks?: BookmarkGroup[]
  userInfo?: { name?: string; profession?: string; paymentStatus?: string }
  plans?: { type?: string; licenseKey?: string; maxUsers?: number }[]
  loginIds?: LicenseSeat[]
  [key: string]: unknown
}

export async function getUserDoc(docId: string): Promise<UserDoc | null> {
  if (!docId) return null
  const doc = await getDocument(`users/${docId}`, await authToken())
  return (doc?.data as UserDoc) ?? null
}

export async function findUserByEmail(
  email: string,
): Promise<{ id: string; data: UserDoc } | null> {
  const [match] = await queryByField('users', 'email', email, await authToken(), 1)
  return match ? { id: match.id, data: match.data as UserDoc } : null
}

// ── History ───────────────────────────────────────────────────────────────

export async function listHistory(docId: string): Promise<HistoryEntry[]> {
  const doc = await getUserDoc(docId)
  const history = Array.isArray(doc?.History) ? doc.History : []
  // Newest first — v1 appended, so on disk the array is oldest-first.
  return [...history].reverse()
}

export async function appendHistory(
  docId: string,
  entry: HistoryEntry,
): Promise<HistoryEntry[]> {
  const doc = await getUserDoc(docId)
  const history = Array.isArray(doc?.History) ? doc.History : []
  const next = [...history, entry]
  await patchDocument(`users/${docId}`, { History: next }, await authToken())
  return [...next].reverse()
}

export async function clearHistory(docId: string): Promise<void> {
  await patchDocument(`users/${docId}`, { History: [] }, await authToken())
}

// ── Bookmarks ─────────────────────────────────────────────────────────────

export async function listBookmarks(docId: string): Promise<BookmarkGroup[]> {
  const doc = await getUserDoc(docId)
  return Array.isArray(doc?.bookmarks) ? doc.bookmarks : []
}

/**
 * Bookmarks are grouped by the category they came from, matching v1's
 * `{ maintitle, data: [{ type, title, image }] }` layout.
 */
export async function toggleBookmark(
  docId: string,
  maintitle: string,
  item: CatalogItem,
  type: 'filters' | 'templates',
): Promise<BookmarkGroup[]> {
  const groups = await listBookmarks(docId)
  const idx = groups.findIndex((g) => g.maintitle === maintitle)

  let next: BookmarkGroup[]
  if (idx === -1) {
    next = [...groups, { maintitle, data: [{ ...item, type }] }]
  } else {
    const group = groups[idx]
    const exists = group.data.some((d) => d.title === item.title)
    const data = exists
      ? group.data.filter((d) => d.title !== item.title)
      : [...group.data, { ...item, type }]

    next = data.length
      ? groups.map((g, i) => (i === idx ? { ...g, data } : g))
      : groups.filter((_, i) => i !== idx)
  }

  await patchDocument(`users/${docId}`, { bookmarks: next }, await authToken())
  return next
}

export async function setDefaultKey(docId: string, key: string): Promise<void> {
  await patchDocument(`users/${docId}`, { defaultKey: key }, await authToken())
}

// ── Licenses ──────────────────────────────────────────────────────────────

export async function readLicenseState(docId: string): Promise<LicenseState> {
  const doc = await getUserDoc(docId)
  const rawPlans = (doc?.plans ?? []) as LicenseState['plans']
  const plans = rawPlans
    .filter((p) => p?.type && !p.type.trim().toUpperCase().startsWith('T1'))
    .map((p) => ({
      ...p,
      maxUsers: getMaxUsers(p),
    }))

  return {
    plans,
    seats: (doc?.loginIds ?? []) as LicenseState['seats'],
  }
}

/**
 * A seat has to be recorded in two places: the license owner's document
 * (so this screen can list everyone under the plan) AND the invited
 * person's own document (because `auth.state` builds `paid`/`licensed`
 * purely from the signed-in user's own doc — see background/index.ts's
 * `account()`. Writing only the owner's doc, as before, meant the invited
 * person's own `loginIds` stayed empty forever and they never became
 * paid/licensed no matter how many seats an admin gave them.
 */
export async function addLicenseSeat(
  docId: string,
  email: string,
  licenseKey: string,
): Promise<LicenseState> {
  const doc = await getUserDoc(docId)
  if (!doc) throw new Error('User document not found')

  const seats = doc.loginIds ?? []
  const normalized = email.trim().toLowerCase()
  if (seats.some((s) => s.email?.toLowerCase() === normalized)) {
    throw new Error('That email already has a seat.')
  }

  const plan = (doc.plans ?? []).find((p) => p.licenseKey === licenseKey)
  const maxUsers = getMaxUsers(plan)
  const used = seats.filter((s) => s.licenseKey === licenseKey).length
  if (maxUsers > 0 && used >= maxUsers) {
    throw new Error(`That license is full (${maxUsers} seats).`)
  }

  const seatRecord: LicenseSeat = {
    email: normalized,
    licenseKey,
    plan: plan?.type ?? '',
    activate: true,
  }

  await patchDocument(
    `users/${docId}`,
    { loginIds: [...seats, seatRecord] },
    await authToken(),
  )

  // Mirror onto the invited user's own document, if they have an account.
  // `account()` reads `session.email` verbatim (no case-folding), so the
  // seat record written to their doc should carry that exact casing rather
  // than the lowercased copy kept on the owner's doc.
  const invited = await findUserByEmail(normalized)
  if (invited) {
    const theirSeats = (invited.data.loginIds ?? []) as LicenseSeat[]
    const already = theirSeats.some(
      (s) => s.email?.toLowerCase() === normalized,
    )
    if (!already) {
      await patchDocument(
        `users/${invited.id}`,
        {
          plan: true,
          loginIds: [
            ...theirSeats,
            { ...seatRecord, email: invited.data.email ?? normalized },
          ],
        },
        await authToken(),
      )
    }
  }
  // If they don't have an account yet, the seat still lives on the owner's
  // doc — once they sign up with this email, they'll need to be re-added,
  // or `addLicenseSeat` needs a separate "pending invite" path.

  return readLicenseState(docId)
}

export async function setSeatActive(
  docId: string,
  email: string,
  activate: boolean,
): Promise<LicenseState> {
  const doc = await getUserDoc(docId)
  if (!doc) throw new Error('User document not found')
  const normalized = email.trim().toLowerCase()

  await patchDocument(
    `users/${docId}`,
    {
      loginIds: (doc.loginIds ?? []).map((s) =>
        s.email?.toLowerCase() === normalized ? { ...s, activate } : s,
      ),
    },
    await authToken(),
  )

  // Mirror the activation flip onto the invited user's own doc too.
  const invited = await findUserByEmail(normalized)
  if (invited) {
    const theirSeats = (invited.data.loginIds ?? []) as LicenseSeat[]
    await patchDocument(
      `users/${invited.id}`,
      {
        loginIds: theirSeats.map((s) =>
          s.email?.toLowerCase() === normalized ? { ...s, activate } : s,
        ),
      },
      await authToken(),
    )
  }

  return readLicenseState(docId)
}

export async function removeLicenseSeat(
  docId: string,
  email: string,
): Promise<LicenseState> {
  const doc = await getUserDoc(docId)
  if (!doc) throw new Error('User document not found')
  const normalized = email.trim().toLowerCase()

  await patchDocument(
    `users/${docId}`,
    {
      loginIds: (doc.loginIds ?? []).filter(
        (s) => s.email?.toLowerCase() !== normalized,
      ),
    },
    await authToken(),
  )

  // Revoke on the invited user's own doc as well, or they'd keep paid/
  // licensed access forever after being removed.
  const invited = await findUserByEmail(normalized)
  if (invited) {
    const theirSeats = (invited.data.loginIds ?? []) as LicenseSeat[]
    await patchDocument(
      `users/${invited.id}`,
      {
        plan: false,
        loginIds: theirSeats.filter(
          (s) => s.email?.toLowerCase() !== normalized,
        ),
      },
      await authToken(),
    )
  }

  return readLicenseState(docId)
}