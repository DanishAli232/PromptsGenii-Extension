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
chrome.runtime.onMessage.addListener((message, _sender, respond) => {
  if (!isRpcRequest(message)) return false

  const handler = handlers[message.method]
  if (!handler) {
    respond({ ok: false, error: 'unknown method' } satisfies RpcResponse)
    return false
  }

  void (async () => {
    try {
      // The map is keyed by method, so this cast is safe; TS cannot narrow a
      // union of handlers against a union of params on its own.
      const data = await (handler as (p: unknown) => Promise<unknown>)(message.params)
      respond({ ok: true, data } as RpcResponse)
    } catch (err) {
      respond({
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      } satisfies RpcResponse)
    }
  })()

  return true // keep the channel open for the async respond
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
    void chrome.tabs.create({ url: chrome.runtime.getURL('newtab/index.html') })
  }
})

// Menus live in memory, so they must be rebuilt every time the worker wakes.
chrome.runtime.onStartup.addListener(() => void registerContextMenus())
