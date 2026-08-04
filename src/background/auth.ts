import { FIREBASE_CONFIG, GOOGLE_WEB_CLIENT_ID } from '@/lib/config'
import type { Session } from '@/lib/session'
import { queryByField } from './firestore-rest'

/**
 * Authentication.
 *
 * v1's primary flow was `signInWithEmailAndPassword` (Google popup was
 * secondary). Email/password maps onto Firebase's REST endpoint directly, so
 * it needs no OAuth client and works inside the service worker — unlike the
 * popup flow, which MV3 blocks outright.
 *
 * Google sign-in is kept as the secondary option, via chrome.identity.
 */

const IDENTITY = 'https://identitytoolkit.googleapis.com/v1'
const SECURE_TOKEN = 'https://securetoken.googleapis.com/v1/token'
const SESSION_KEY = 'session'

type GoogleMethod = 'extension' | 'web' | null

function manifestClientId(): string | undefined {
  const manifest = chrome.runtime.getManifest() as chrome.runtime.Manifest & {
    oauth2?: { client_id?: string }
  }
  return manifest.oauth2?.client_id || undefined
}

function googleMethod(): GoogleMethod {
  if (manifestClientId()) return 'extension'
  if (GOOGLE_WEB_CLIENT_ID) return 'web'
  return null
}

/** Email/password always works; this reports whether Google is also offered. */
export function isGoogleConfigured(): boolean {
  return googleMethod() !== null
}

export interface AuthSetup {
  method: GoogleMethod
  extensionId: string
  redirectUri: string
}

export function authSetup(): AuthSetup {
  return {
    method: googleMethod(),
    extensionId: chrome.runtime.id,
    redirectUri: chrome.identity.getRedirectURL(),
  }
}

// ── Session storage ───────────────────────────────────────────────────────

export async function getStoredSession(): Promise<Session | null> {
  const { [SESSION_KEY]: session } = await chrome.storage.local.get(SESSION_KEY)
  return (session as Session) ?? null
}

async function setSession(session: Session | null): Promise<void> {
  if (session) await chrome.storage.local.set({ [SESSION_KEY]: session })
  else await chrome.storage.local.remove(SESSION_KEY)
}

/**
 * The signed-in session with a guaranteed-fresh ID token.
 *
 * Firebase ID tokens last an hour; a service worker can easily be woken up
 * long after that, so the refresh token is exchanged when the current one is
 * close to expiry.
 */
export async function currentSession(): Promise<Session | null> {
  const session = await getStoredSession()
  if (!session) return null
  if (Date.now() < session.expiresAt - 60_000) return session

  try {
    const res = await fetch(`${SECURE_TOKEN}?key=${FIREBASE_CONFIG.apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        refresh_token: session.refreshToken,
      }),
    })
    if (!res.ok) throw new Error('refresh rejected')

    const data = (await res.json()) as {
      id_token: string
      refresh_token: string
      expires_in: string
    }
    const refreshed: Session = {
      ...session,
      idToken: data.id_token,
      refreshToken: data.refresh_token,
      expiresAt: Date.now() + Number(data.expires_in ?? 3600) * 1000,
    }
    await setSession(refreshed)
    return refreshed
  } catch {
    // The refresh token was revoked or the account was disabled.
    await setSession(null)
    return null
  }
}

/** ID token for Firestore calls, or null when signed out. */
export async function authToken(): Promise<string | null> {
  return (await currentSession())?.idToken ?? null
}

// ── Sign-in ───────────────────────────────────────────────────────────────

interface IdentityResponse {
  localId: string
  email: string
  displayName?: string
  photoUrl?: string
  idToken: string
  refreshToken: string
  expiresIn: string
}

/** Turn Firebase's SCREAMING_SNAKE codes into something a user can act on. */
function friendlyError(code: string): string {
  switch (code.split(' : ')[0]) {
    case 'EMAIL_NOT_FOUND':
    case 'INVALID_LOGIN_CREDENTIALS':
    case 'INVALID_PASSWORD':
      return 'That email and password combination is not recognised.'
    case 'USER_DISABLED':
      return 'This account has been disabled.'
    case 'TOO_MANY_ATTEMPTS_TRY_LATER':
      return 'Too many attempts. Try again in a few minutes.'
    case 'EMAIL_EXISTS':
      return 'An account with that email already exists.'
    case 'WEAK_PASSWORD':
      return 'Passwords must be at least 6 characters.'
    case 'INVALID_EMAIL':
      return 'That does not look like a valid email address.'
    default:
      return code.replace(/_/g, ' ').toLowerCase()
  }
}

async function identityCall(
  endpoint: string,
  body: Record<string, unknown>,
): Promise<IdentityResponse> {
  const res = await fetch(`${IDENTITY}/${endpoint}?key=${FIREBASE_CONFIG.apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, returnSecureToken: true }),
  })

  const data = (await res.json()) as IdentityResponse & {
    error?: { message?: string }
  }
  if (!res.ok) throw new Error(friendlyError(data.error?.message ?? 'sign-in failed'))
  return data
}

/**
 * v1 keyed everything off the *Firestore document id* of the user, not the
 * auth UID — the `users` collection uses random document ids and is looked up
 * with where("email","==",…). Resolving it here keeps `userID` meaning the
 * same thing it did in v1, so existing accounts keep their data.
 */
async function resolveUserDocId(email: string, idToken: string): Promise<string> {
  const [match] = await queryByField('users', 'email', email, idToken, 1)
  return match?.id ?? ''
}

async function persist(data: IdentityResponse): Promise<Session> {
  const userDocId = await resolveUserDocId(data.email, data.idToken)

  const session: Session = {
    uid: data.localId,
    userDocId,
    email: data.email,
    displayName: data.displayName ?? '',
    photoUrl: data.photoUrl ?? '',
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    expiresAt: Date.now() + Number(data.expiresIn ?? 3600) * 1000,
  }

  await setSession(session)
  // Backend routes are scoped by these, exactly as in v1.
  await chrome.storage.local.set({ userID: userDocId, email: session.email })
  return session
}

export async function signInWithPassword(
  email: string,
  password: string,
): Promise<Session> {
  const data = await identityCall('accounts:signInWithPassword', {
    email: email.trim(),
    password,
  })
  return persist(data)
}

export async function signUpWithPassword(
  email: string,
  password: string,
): Promise<Session> {
  const data = await identityCall('accounts:signUp', {
    email: email.trim(),
    password,
  })
  return persist(data)
}

export async function sendPasswordReset(email: string): Promise<void> {
  const res = await fetch(
    `${IDENTITY}/accounts:sendOobCode?key=${FIREBASE_CONFIG.apiKey}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestType: 'PASSWORD_RESET', email: email.trim() }),
    },
  )
  if (!res.ok) {
    const data = (await res.json().catch(() => null)) as {
      error?: { message?: string }
    } | null
    throw new Error(friendlyError(data?.error?.message ?? 'could not send email'))
  }
}

// ── Google (secondary) ────────────────────────────────────────────────────

async function googleCredential(): Promise<{
  idToken?: string
  accessToken?: string
}> {
  if (googleMethod() === 'extension') {
    const token = await chrome.identity.getAuthToken({ interactive: true })
    const accessToken = typeof token === 'string' ? token : token.token
    if (!accessToken) throw new Error('Google did not return an access token')
    return { accessToken }
  }

  const redirectUri = chrome.identity.getRedirectURL()
  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth')
  authUrl.searchParams.set('client_id', GOOGLE_WEB_CLIENT_ID)
  authUrl.searchParams.set('redirect_uri', redirectUri)
  // Implicit flow: a Web-application client cannot do the code exchange from
  // an extension without shipping its client secret, which we will not do.
  authUrl.searchParams.set('response_type', 'id_token token')
  authUrl.searchParams.set('scope', 'openid email profile')
  authUrl.searchParams.set('nonce', crypto.randomUUID())
  authUrl.searchParams.set('prompt', 'select_account')

  const responseUrl = await chrome.identity.launchWebAuthFlow({
    url: authUrl.toString(),
    interactive: true,
  })
  if (!responseUrl) throw new Error('Sign-in was cancelled')

  const fragment = new URLSearchParams(responseUrl.split('#')[1] ?? '')
  const error = fragment.get('error')
  if (error) throw new Error(`Google returned "${error}"`)

  return {
    idToken: fragment.get('id_token') ?? undefined,
    accessToken: fragment.get('access_token') ?? undefined,
  }
}

export async function signInWithGoogle(): Promise<Session> {
  if (!googleMethod()) {
    throw new Error('Google sign-in is not configured in this build.')
  }

  const credential = await googleCredential()
  const postBody = new URLSearchParams({ providerId: 'google.com' })
  if (credential.idToken) postBody.set('id_token', credential.idToken)
  if (credential.accessToken) postBody.set('access_token', credential.accessToken)

  const data = await identityCall('accounts:signInWithIdp', {
    postBody: postBody.toString(),
    requestUri: `https://${FIREBASE_CONFIG.authDomain}`,
    returnIdpCredential: true,
  })
  return persist(data)
}

export async function signOut(): Promise<void> {
  if (googleMethod() === 'extension') {
    try {
      const token = await chrome.identity.getAuthToken({ interactive: false })
      const accessToken = typeof token === 'string' ? token : token?.token
      if (accessToken) {
        await chrome.identity.removeCachedAuthToken({ token: accessToken })
        await fetch(
          `https://accounts.google.com/o/oauth2/revoke?token=${accessToken}`,
        )
      }
    } catch {
      /* nothing cached */
    }
  }

  await setSession(null)
  await chrome.storage.local.remove(['email', 'userID'])
}
