import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadFonts } from './fonts'
import { getSettings } from '@/lib/storage'
// `?inline` hands us the compiled Tailwind output as a string instead of
// emitting a <link>. Nothing is ever added to the page's own stylesheets.
import css from './content.css?inline'

const HOST_ID = 'promptsgenii-root'
const MOUNT_FLAG = '__promptsgenii_mounted__'

/** Layout-critical styles, forced past any `!important` rule on the page. */
const HOST_STYLE: Record<string, string> = {
  position: 'fixed',
  top: '0',
  left: '0',
  width: '0',
  height: '0',
  margin: '0',
  padding: '0',
  border: '0',
  // One below the 32-bit max, leaving room for a page that pins itself to the top.
  'z-index': '2147483646',
  'pointer-events': 'none',
  'color-scheme': 'normal',
  // Own stacking context. Deliberately NOT `contain`, which would turn the host
  // into the containing block for our position: fixed children.
  isolation: 'isolate',
}

function applyHostStyle(host: HTMLElement) {
  for (const [prop, value] of Object.entries(HOST_STYLE)) {
    host.style.setProperty(prop, value, 'important')
  }
}

function attachStyles(shadow: ShadowRoot) {
  // Constructable stylesheets keep the DOM clean and parse once per document.
  if ('adoptedStyleSheets' in Document.prototype) {
    try {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      shadow.adoptedStyleSheets = [sheet]
      return
    } catch {
      // Fall through — some engines reject replaceSync on exotic pages.
    }
  }
  const style = document.createElement('style')
  style.textContent = css
  shadow.appendChild(style)
}

function mount() {
  // Must happen against the document, not the shadow root — see fonts.ts
  loadFonts()

  const host = document.createElement('div')
  host.id = HOST_ID
  host.setAttribute('data-extension', 'promptsgenii')
  applyHostStyle(host)

  // `open` rather than `closed`: the UI stays inspectable in DevTools, and a
  // closed root buys no real protection from a page that wants to interfere.
  const shadow = host.attachShadow({ mode: 'open' })
  attachStyles(shadow)

  const container = document.createElement('div')
  container.id = 'pg-root'
  shadow.appendChild(container)

  // Mounted on <html>, not <body>: SPAs that replace the whole body cannot
  // take our UI with them, and we work before body exists.
  document.documentElement.appendChild(host)

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

  // Some sites sweep unknown top-level nodes. Put ours back if that happens.
  const observer = new MutationObserver(() => {
    if (!host.isConnected) {
      document.documentElement.appendChild(host)
      applyHostStyle(host)
    }
  })
  observer.observe(document.documentElement, { childList: true })
}

async function boot() {
  // Top frame only — one launcher per tab, never one per ad iframe.
  if (window.top !== window.self) return
  if (Reflect.get(window, MOUNT_FLAG)) return
  if (document.getElementById(HOST_ID)) return

  // Not a real document (PDF viewer, plain XML, image tabs).
  if (!document.documentElement || document.contentType !== 'text/html') return

  const { blocklist } = await getSettings()
  if (blocklist.some((h) => h && location.hostname.endsWith(h.trim()))) return

  Reflect.set(window, MOUNT_FLAG, true)
  mount()
}

void boot()
