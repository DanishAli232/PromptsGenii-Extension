/**
 * Resolve a packaged file to a URL usable from any surface.
 *
 * On extension pages a plain "/brand/wordmark.png" already works, but the
 * content script runs in the page's origin, so every asset reference there has
 * to go through chrome.runtime.getURL — and the file must be listed in the
 * manifest's web_accessible_resources.
 */
export function asset(path: string): string {
  const clean = path.replace(/^\//, '')
  if (typeof chrome !== 'undefined' && chrome.runtime?.getURL) {
    return chrome.runtime.getURL(clean)
  }
  return `/${clean}`
}

export const ASSETS = {
  icon16: 'icons/icon-16.png',
  icon48: 'icons/icon-48.png',
  icon128: 'icons/icon-128.png',
  wordmark: 'brand/wordmark.png',
  wordmarkSmall: 'brand/wordmark-sm.png',
  mark: 'brand/mark.png',
} as const
