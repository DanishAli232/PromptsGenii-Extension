import { setSettings } from '@/lib/storage'
import type { RpcMap, RpcMethod } from '@/lib/rpc'
import {
  getConfig,
  listMagazines,
  listPrompts,
  listTags,
  listTemplates,
  searchPrompts,
} from './api'

type Handler<K extends RpcMethod> = (
  params: RpcMap[K]['req'],
) => Promise<RpcMap[K]['res']>

type Handlers = { [K in RpcMethod]: Handler<K> }

async function activeTabId(): Promise<number | undefined> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  return tab?.id
}

function libraryUrl(license?: boolean): string {
  const path = license ? 'newtab/index.html?license=true' : 'newtab/index.html'
  return chrome.runtime.getURL(path)
}

export const handlers: Handlers = {
  'config.get': () => getConfig(),

  'prompts.list': ({ page, type }) => listPrompts(page, type),
  'prompts.search': ({ query }) => searchPrompts(query),
  'tags.list': () => listTags(),
  'magazines.list': () => listMagazines(),
  'templates.list': () => listTemplates(),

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
      // Expected on chrome:// pages and the Web Store, where no content
      // script is allowed to run.
      return { delivered: false }
    }
  },

  'ui.setSide': async ({ side }) => {
    await setSettings({ side })
    return null
  },
}
