import type { TabMessage } from '@/lib/types'

const ROOT = 'promptsgenii'
const GET_PROMPT = 'promptsgenii.get-prompt'
const SNAPSHOT = 'promptsgenii.snapshot'
const CUSTOM = 'promptsgenii.custom'
const UPLOAD = 'promptsgenii.upload'

/**
 * Context menus, carried over from v1.
 *
 * Two fixes: v1 created the menus inside onInstalled only, so they vanished
 * whenever the worker was torn down and rebuilt; and its click handler
 * referenced a "submenu3" item that was never created, so "upload" was dead.
 *
 * Snapshot captures the full visible tab here (background context, so the
 * menu click satisfies the user-gesture requirement), then hands that image
 * to the content script to run drag-to-select. The content script crops it
 * and only then routes into the same CustomAIBox flow as "Get prompt from
 * image" — see App.tsx's START_SNAPSHOT / OPEN_TAB handling.
 */
export async function registerContextMenus(): Promise<void> {
  await chrome.contextMenus.removeAll()

  chrome.contextMenus.create({
    id: ROOT,
    title: 'PromptsGenii',
    contexts: ['all'],
  })

  chrome.contextMenus.create({
    id: GET_PROMPT,
    parentId: ROOT,
    title: 'Get prompt from image',
    contexts: ['image'],
  })

  chrome.contextMenus.create({
    id: SNAPSHOT,
    parentId: ROOT,
    title: 'Snapshot: select an area to generate a prompt',
    contexts: ['all'],
  })

  chrome.contextMenus.create({
    id: CUSTOM,
    parentId: ROOT,
    title: 'Custom prompt',
    contexts: ['all'],
  })

  chrome.contextMenus.create({
    id: UPLOAD,
    parentId: ROOT,
    title: 'Upload an image',
    contexts: ['all'],
  })
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  const tabId = tab?.id
  if (tabId === undefined) return

  const open = (
    extra: {
      generate?: boolean
      upload?: boolean
      custom?: boolean
      imageUrl?: string
    } = {},
  ) =>
    chrome.tabs
      .sendMessage(tabId, {
        type: 'OPEN_TAB',
        tab: 'result',
        imageUrl: info.srcUrl,
        ...extra,
      } satisfies TabMessage)
      .catch(() => {
        /* no content script on this page */
      })

  switch (info.menuItemId) {
    case GET_PROMPT:
      await open({ generate: true })
      break

    case SNAPSHOT: {
      try {
        const windowId = tab?.windowId ?? chrome.windows.WINDOW_ID_CURRENT
        const dataUrl: string = await chrome.tabs.captureVisibleTab(windowId, {
          format: 'png',
        })
        // Hand off to the overlay for drag-to-select; App.tsx crops and
        // routes into the AI flow once the user releases the drag.
        await chrome.tabs
          .sendMessage(tabId, {
            type: 'START_SNAPSHOT',
            fullImage: dataUrl,
          } satisfies TabMessage)
          .catch(() => {
            /* no content script on this page */
          })
      } catch (err) {
        // Fails on chrome://, the Web Store, and PDF viewers — no content
        // script to relay a message to on most of those pages anyway.
        console.error('Snapshot capture failed:', err)
      }
      break
    }

    case CUSTOM:
      await open({ custom: true })
      break

    case UPLOAD:
      await open({ upload: true, custom: true })
      break
  }
})

// import type { TabMessage } from '@/lib/types'

// const ROOT = 'promptsgenii'
// const GET_PROMPT = 'promptsgenii.get-prompt'
// const CUSTOM = 'promptsgenii.custom'
// const UPLOAD = 'promptsgenii.upload'

// /**
//  * Context menus, carried over from v1.
//  *
//  * Two fixes: v1 created the menus inside onInstalled only, so they vanished
//  * whenever the worker was torn down and rebuilt; and its click handler
//  * referenced a "submenu3" item that was never created, so "upload" was dead.
//  */
// export async function registerContextMenus(): Promise<void> {
//   await chrome.contextMenus.removeAll()

//   chrome.contextMenus.create({
//     id: ROOT,
//     title: 'PromptsGenii',
//     contexts: ['all'],
//   })

//   chrome.contextMenus.create({
//     id: GET_PROMPT,
//     parentId: ROOT,
//     title: 'Get prompt from image',
//     contexts: ['image'],
//   })

//   chrome.contextMenus.create({
//     id: CUSTOM,
//     parentId: ROOT,
//     title: 'Custom prompt',
//     contexts: ['all'],
//   })

//   chrome.contextMenus.create({
//     id: UPLOAD,
//     parentId: ROOT,
//     title: 'Upload an image',
//     contexts: ['all'],
//   })
// }

// chrome.contextMenus.onClicked.addListener(async (info, tab) => {
//   const tabId = tab?.id
//   if (tabId === undefined) return

//   const open = (extra: { generate?: boolean; upload?: boolean; custom?: boolean }) =>
//     chrome.tabs
//       .sendMessage(tabId, {
//         type: 'OPEN_TAB',
//         tab: 'result',
//         imageUrl: info.srcUrl,
//         ...extra,
//       } satisfies TabMessage)
//       .catch(() => {
//         /* no content script on this page */
//       })

//   switch (info.menuItemId) {
//     case GET_PROMPT:
//       await open({ generate: true })
//       break
//     case CUSTOM:
//       await open({ custom: true })
//       break
//     case UPLOAD:
//       await open({ upload: true, custom: true })
//       break
//   }
// })
