import type { RpcMap, RpcMethod } from '@/lib/rpc'
import { ANONYMOUS, type Account } from '@/lib/session'
import {
  authSetup,
  currentSession,
  isGoogleConfigured,
  sendPasswordReset,
  signInWithGoogle,
  signInWithPassword,
  signOut,
  signUpWithPassword,
} from './auth'
import {
  addLicenseSeat,
  appendHistory,
  clearHistory,
  getUserDoc,
  listBookmarks,
  listFilters,
  listHistory,
  listTemplateGroups,
  readLicenseState,
  removeLicenseSeat,
  setDefaultKey,
  setSeatActive,
  toggleBookmark,
} from './firestore'
import {
  deleteMagazineImage,
  getConfig,
  listMagazines,
  listPrompts,
  listTags,
  notifyAdmin,
  notifyUser,
  searchPrompts,
} from './api'
import { enhancePrompt, imageToPrompt } from './ai'

type Handler<K extends RpcMethod> = (
  params: RpcMap[K]['req'],
) => Promise<RpcMap[K]['res']>

type Handlers = { [K in RpcMethod]: Handler<K> }

async function activeTabId(): Promise<number | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return tab?.id
}

function libraryUrl(license?: boolean): string {
  return chrome.runtime.getURL(
    license ? 'newtab/index.html?license=true' : 'newtab/index.html',
  )
}

async function requireSession() {
  const session = await currentSession()
  if (!session) throw new Error('Sign in first.')
  return session
}

/** Session plus the entitlements stored on the user's Firestore document. */
async function account(): Promise<Account> {
  const session = await currentSession()
  if (!session) return ANONYMOUS
  try {
    const doc = await getUserDoc(session.userDocId)
    return {
      session,
      paid: Boolean(doc?.plan),
      licensed: Boolean(doc?.loginIds?.some((l) => l.email === session.email)),
      admin: Boolean(doc?.adminLogin),
      name: doc?.userInfo?.name ?? '',
    }
  } catch {
    // Offline or Firestore unreachable — a known session still beats none.
    return { session, paid: false, licensed: false, admin: false, name: '' }
  }
}

export const handlers: Handlers = {
  'config.get': () => getConfig(),

  'prompts.list': ({ page, type }) => listPrompts(page, type),
  'prompts.search': ({ query }) => searchPrompts(query),
  'tags.list': () => listTags(),
  'magazines.list': () => listMagazines(),

  'catalog.filters': () => listFilters(),
  'catalog.templates': () => listTemplateGroups(),

  'ai.enhance': async ({ prompt }) => ({ prompt: await enhancePrompt(prompt) }),
  'ai.imageToPrompt': async ({ imageUrl, question }) => ({
    prompt: await imageToPrompt(imageUrl, question),
  }),

  'auth.state': async () => ({
    ...(await account()),
    googleConfigured: isGoogleConfigured(),
  }),
  'auth.setup': async () => authSetup(),
  'auth.signIn': async ({ email, password }) => {
    await signInWithPassword(email, password)
    return account()
  },
  'auth.signUp': async ({ email, password }) => {
    await signUpWithPassword(email, password)
    return account()
  },
  'auth.signInWithGoogle': async () => {
    await signInWithGoogle()
    return account()
  },
  'auth.resetPassword': async ({ email }) => {
    await sendPasswordReset(email)
    return null
  },
  'auth.signOut': async () => {
    await signOut()
    return null
  },

  'history.list': async () => listHistory((await requireSession()).userDocId),
  'history.add': async ({ entry }) =>
    appendHistory((await requireSession()).userDocId, entry),
  'history.clear': async () => {
    await clearHistory((await requireSession()).userDocId)
    return null
  },

  'bookmarks.list': async () => listBookmarks((await requireSession()).userDocId),
  'bookmarks.toggle': async ({ maintitle, item, type }) =>
    toggleBookmark((await requireSession()).userDocId, maintitle, item, type),

  'settings.setDefaultKey': async ({ key }) => {
    await setDefaultKey((await requireSession()).userDocId, key)
    return null
  },

  'license.state': async () => readLicenseState((await requireSession()).userDocId),
  'license.addSeat': async ({ email, licenseKey }) =>
    addLicenseSeat((await requireSession()).userDocId, email, licenseKey),
  'license.removeSeat': async ({ email }) =>
    removeLicenseSeat((await requireSession()).userDocId, email),
  'license.setSeatActive': async ({ email, activate }) =>
    setSeatActive((await requireSession()).userDocId, email, activate),

  'notify.user': async (payload) => {
    await notifyUser(payload)
    return null
  },
  'notify.admin': async (payload) => {
    await notifyAdmin(payload)
    return null
  },
  'magazine.deleteImage': async (payload) => {
    await deleteMagazineImage(payload)
    return null
  },

  'ui.reloadActiveTab': async () => {
    const id = await activeTabId()
    if (id !== undefined) await chrome.tabs.reload(id)
    return null
  },

  'ui.openOptions': async () => {
    await chrome.runtime.openOptionsPage()
    return null
  },
  'ui.openLibrary': async (params) => {
    await chrome.tabs.create({ url: libraryUrl(params?.license) })
    return null
  },
  'ui.toggleActiveTab': async () => {
    const id = await activeTabId()
    if (id === undefined) return { delivered: false }
    try {
      await chrome.tabs.sendMessage(id, { type: 'TOGGLE_SIDEBAR' })
      return { delivered: true }
    } catch {
      // Expected on chrome:// pages and the Web Store.
      return { delivered: false }
    }
  },
  'ui.setSide': async ({ side }) => {
    const { setSettings } = await import('@/lib/storage')
    await setSettings({ side })
    return null
  },
}
