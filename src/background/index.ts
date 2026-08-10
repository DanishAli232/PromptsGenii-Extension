import { isRpcRequest, type RpcResponse } from '@/lib/rpc'
import type { TabMessage } from '@/lib/types'
import { handlers } from './handlers'
import { registerContextMenus } from './context-menus'

/** Deliver to a tab, swallowing the expected "no receiver" on chrome:// pages. */
async function sendToTab(tabId: number, msg: TabMessage): Promise<boolean> {
  try {
    await chrome.tabs.sendMessage(tabId, msg)
    return true
  } catch {
    return false
  }
}

async function activeTabId(): Promise<number | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return tab?.id
}

// ── RPC ───────────────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  // Fire-and-forget request from the Google-Images hover "Snapshot" button.
  if (
    typeof message === 'object' &&
    message !== null &&
    (message as { type?: unknown }).type === 'REQUEST_SNAPSHOT'
  ) {
    console.log('[PG][bg] REQUEST_SNAPSHOT received. sender.tab =', sender.tab)
    const tabId = sender.tab?.id
    if (tabId === undefined) {
      console.error('[PG][bg] no sender.tab.id — cannot capture, bailing')
      return false
    }

    void (async () => {
      try {
        const windowId = sender.tab?.windowId ?? chrome.windows.WINDOW_ID_CURRENT
        console.log('[PG][bg] calling captureVisibleTab, windowId =', windowId)
        const dataUrl: string = await chrome.tabs.captureVisibleTab(windowId, {
          format: 'png',
        })
        console.log('[PG][bg] captureVisibleTab OK, length =', dataUrl.length)
        const sent = await sendToTab(tabId, { type: 'START_SNAPSHOT', fullImage: dataUrl })
        console.log('[PG][bg] sendToTab result =', sent, 'tabId =', tabId)
      } catch (err) {
        console.error('[PG][bg] Snapshot capture failed:', err)
      }
    })()

    return false
  }

  if (!isRpcRequest(message)) return false

  const handler = handlers[message.method]
  if (!handler) {
    respond({ ok: false, error: 'unknown method' } satisfies RpcResponse)
    return false
  }

  void (async () => {
    try {
      const data = await (handler as (p: unknown) => Promise<unknown>)(message.params)
      respond({ ok: true, data } as RpcResponse)
    } catch (err) {
      respond({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      } satisfies RpcResponse)
    }
  })()

  return true
})

// ── Toolbar icon ──────────────────────────────────────────────────────────
chrome.action.onClicked.addListener(async (tab) => {
  if (tab.id === undefined) return
  if (await sendToTab(tab.id, { type: 'TOGGLE_SIDEBAR' })) return

  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ['content.js'],
    })
    await new Promise((resolve) => setTimeout(resolve, 150))
    await sendToTab(tab.id, { type: 'TOGGLE_SIDEBAR' })
  } catch {
    // chrome://, the Web Store and PDF viewers refuse injection outright.
  }
})

// ── Keyboard shortcut ─────────────────────────────────────────────────────
chrome.commands.onCommand.addListener(async (command) => {
  if (command !== 'toggle-sidebar') return
  const id = await activeTabId()
  if (id !== undefined) await sendToTab(id, { type: 'TOGGLE_SIDEBAR' })
})

// ── Install ───────────────────────────────────────────────────────────────
chrome.runtime.onInstalled.addListener(({ reason }) => {
  void registerContextMenus()
  if (reason === chrome.runtime.OnInstalledReason.INSTALL) {
    void chrome.runtime.openOptionsPage()
  }
})

chrome.runtime.onStartup.addListener(() => void registerContextMenus())