import { initializeApp, type FirebaseApp } from 'firebase/app'
import {
  arrayUnion,
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
  query,
  updateDoc,
  where,
  type Firestore,
} from 'firebase/firestore/lite'
import { FIREBASE_CONFIG } from '@/lib/config'
import type { HistoryEntry } from '@/lib/api-types'

/**
 * Firestore access, service-worker only.
 *
 * Deliberately `firebase/firestore/lite`, not the full SDK: the full client
 * talks over WebChannel and keeps a long-lived connection, which an MV3
 * service worker cannot hold — the worker is killed after ~30s idle and the
 * stream dies with it. The lite build is plain REST over fetch, so every call
 * is self-contained and survives the worker being recycled. v1 sidestepped
 * this by running the full SDK inside the content script, at the cost of
 * inheriting each page's CSP.
 *
 * Trade-off: no onSnapshot. v1 never used realtime listeners, so nothing is
 * lost.
 */

let app: FirebaseApp | null = null
let db: Firestore | null = null

function database(): Firestore {
  if (!db) {
    app = app ?? initializeApp(FIREBASE_CONFIG)
    db = getFirestore(app)
  }
  return db
}

export interface UserDoc {
  email?: string
  plan?: boolean
  defaultKey?: string
  prompts?: HistoryEntry[]
  loginIds?: { email: string; prompts?: HistoryEntry[] }[]
  [key: string]: unknown
}

export async function getUserDoc(userId: string): Promise<UserDoc | null> {
  const snap = await getDoc(doc(database(), 'users', userId))
  return snap.exists() ? (snap.data() as UserDoc) : null
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
  const q = query(collection(database(), 'users'), where('email', '==', email))
  const snap = await getDocs(q)
  return snap.docs[0] ? (snap.docs[0].data() as UserDoc) : null
}

/** Append to the signed-in user's prompt history. */
export async function appendHistory(
  userId: string,
  entry: HistoryEntry,
): Promise<void> {
  await updateDoc(doc(database(), 'users', userId), { prompts: arrayUnion(entry) })
}

/**
 * License seats keep their history on the matching `loginIds` entry rather
 * than the document root, so the array has to be read, patched and written
 * back whole — Firestore cannot arrayUnion into a nested element.
 */
export async function appendLicenseHistory(
  userId: string,
  email: string,
  entry: HistoryEntry,
): Promise<void> {
  const ref = doc(database(), 'users', userId)
  const snap = await getDoc(ref)
  if (!snap.exists()) return

  const data = snap.data() as UserDoc
  const loginIds = [...(data.loginIds ?? [])]
  const idx = loginIds.findIndex((l) => l.email === email)
  if (idx === -1) return

  loginIds[idx] = {
    ...loginIds[idx],
    prompts: [...(loginIds[idx].prompts ?? []), entry],
  }
  await updateDoc(ref, { loginIds })
}
