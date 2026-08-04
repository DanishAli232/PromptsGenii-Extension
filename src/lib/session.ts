/** The signed-in user, as stored in chrome.storage.local. */
export interface Session {
  /** Firebase Auth UID. */
  uid: string
  /**
   * Firestore `users` document id. NOT the same as `uid` — that collection
   * uses random document ids and v1 located rows with a where("email") query.
   * Every backend route is scoped by this value.
   */
  userDocId: string
  email: string
  displayName: string
  photoUrl: string
  idToken: string
  refreshToken: string
  expiresAt: number
}

/** Entitlements read from the user's Firestore document. */
export interface Account {
  session: Session | null
  /** v1's `plan` boolean — true for paid users. */
  paid: boolean
  /** True when this install is a seat on someone else's license. */
  licensed: boolean
  admin: boolean
  /** Display name from `userInfo.name`. */
  name: string
}

export const ANONYMOUS: Account = {
  session: null,
  paid: false,
  licensed: false,
  admin: false,
  name: '',
}
