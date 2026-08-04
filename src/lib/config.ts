/**
 * Backend configuration.
 *
 * v1 fetched `/os/getConfiguration` and hung every /api/* call off the
 * `serverUrl` it returned. That endpoint now 404s — the host was rebuilt as a
 * Next.js site — which is why tags and magazines stopped loading; v1 shows the
 * same "issue receiving tags" error today.
 *
 * The /api/* routes are still live on this host directly, so the indirection
 * is gone. `config.get` still exists and is used opportunistically: if it ever
 * comes back with a `serverUrl`, that wins.
 *
 * (v1 also wrote the base with a trailing slash and then appended another,
 * producing a double slash on every call.)
 */
export const CONFIG_API = 'https://prompts-server.vercel.app'

/** Static header v1 sent as `X-Extension-Auth`. Not a secret — it never was. */
export const EXTENSION_AUTH = 'hello'

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyAYRHbWC-rdL3kp4zoFdaq7yVtbjihx4uo',
  authDomain: 'promptcreator360.firebaseapp.com',
  databaseURL: 'https://promptcreator360-default-rtdb.firebaseio.com',
  projectId: 'promptcreator360',
  storageBucket: 'promptcreator360.appspot.com',
  messagingSenderId: '101189196820',
  appId: '1:101189196820:web:e2e2f7245b8f19b8fcdb01',
  measurementId: 'G-B0VNQS5NF9',
} as const

/**
 * Google sign-in credential. Only one of the two is needed.
 *
 * A) Chrome Extension client — put it in the manifest's `oauth2` block; the
 *    extension uses chrome.identity.getAuthToken. Chrome only, and the user
 *    must be signed into the browser.
 *
 * B) Web application client — put its ID here; the extension uses
 *    chrome.identity.launchWebAuthFlow. Also works in Edge and needs no
 *    browser sign-in, but the client must list
 *    https://<EXTENSION_ID>.chromiumapp.org/ as an authorized redirect URI.
 *
 * Firebase already auto-created a Web client for this project — its ID is in
 * Firebase Console → Authentication → Sign-in method → Google → Web SDK
 * configuration, or in Cloud Console → APIs & Services → Credentials.
 */
export const GOOGLE_WEB_CLIENT_ID =
  '101189196820-s0615qo85b8av49956nobv1i9oqh99u6.apps.googleusercontent.com'

/** Where the upgrade button sends people. */
export const CHECKOUT_URL = 'https://buy.stripe.com/8wM02bcq58N463ebII'
export const SITE_URL = 'https://promptsgenii.com'
export const SUPPORT_URL = 'https://promptsgenii.com/contact-us'

export const PROVIDER_KEY_URLS = {
  OpenAI: 'https://platform.openai.com/api-keys',
  GeminiAI: 'https://aistudio.google.com/app/apikey',
  openRouter: 'https://openrouter.ai/keys',
} as const

/**
 * `/os/getConfiguration` returns the live service map. Everything on the
 * `/api/*` routes hangs off the `serverUrl` it hands back, so it has to be
 * resolved before those calls can be made.
 */
export interface RemoteConfig {
  serverUrl: string
  [key: string]: unknown
}
