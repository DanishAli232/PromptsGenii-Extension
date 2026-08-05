import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadFonts } from './fonts'
import { getSettings } from '@/lib/storage'
import css from './content.css?inline'

// ── Google Image Hover Button ─────────────────────────────────────────────
(function initHoverButton() {
  if (!window.location.hostname.includes('google.')) return
  
  const BUTTON_CLASS = 'pg-hover-prompt-btn'

  if (document.getElementById('pg-hover-styles')) return

  const styles = `
    .${BUTTON_CLASS} {
      position: fixed !important;
      z-index: 2147483647 !important;
      background: linear-gradient(135deg, #7269FF 0%, #5B4FCF 100%) !important;
      color: white !important;
      border: none !important;
      border-radius: 6px !important;
      padding: 6px 14px !important;
      font-size: 13px !important;
      font-weight: 600 !important;
      cursor: pointer !important;
      box-shadow: 0 4px 12px rgba(114, 105, 255, 0.4) !important;
      transition: all 0.2s ease !important;
      pointer-events: auto !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      letter-spacing: 0.3px !important;
      white-space: nowrap !important;
      opacity: 1 !important;
      visibility: visible !important;
    }
    .${BUTTON_CLASS}:hover {
      transform: translateY(-1px) !important;
      box-shadow: 0 6px 16px rgba(114, 105, 255, 0.5) !important;
      background: linear-gradient(135deg, #7B72FF 0%, #6658D9 100%) !important;
    }
  `

  const styleSheet = document.createElement('style')
  styleSheet.id = 'pg-hover-styles'
  styleSheet.textContent = styles
  document.head.appendChild(styleSheet)

  let currentImage: HTMLImageElement | null = null
  let hoverButton: HTMLButtonElement | null = null
  let hideTimeout: ReturnType<typeof setTimeout> | null = null
  let isOverButton = false

  function createButton(): HTMLButtonElement {
    if (hoverButton) return hoverButton
    const button = document.createElement('button')
    button.className = BUTTON_CLASS
    button.textContent = 'Prompt'
    button.addEventListener('click', handleClick, true)
    button.addEventListener('mouseenter', () => {
      isOverButton = true
      if (hideTimeout) { clearTimeout(hideTimeout); hideTimeout = null }
    })
    button.addEventListener('mouseleave', () => { isOverButton = false; scheduleHide() })
    return button
  }

  function positionButton(button: HTMLButtonElement, img: HTMLImageElement) {
    const rect = img.getBoundingClientRect()
    button.style.top = `${rect.top + 8}px`
    button.style.left = `${rect.right - (button.offsetWidth || 70) - 8}px`
  }

  function getImageUrl(img: HTMLImageElement): string | null {
    const sources = [img.getAttribute('data-src'), img.src, img.getAttribute('data-iurl')]
    for (const src of sources) {
      if (src && src.startsWith('http') && !src.includes('data:image')) return src
    }
    const parentLink = img.closest('a')
    if (parentLink) {
      const href = parentLink.getAttribute('href')
      if (href) {
        try {
          const imgurl = new URLSearchParams(href.split('?')[1]).get('imgurl')
          if (imgurl) return imgurl
        } catch { /* ignore */ }
      }
    }
    return img.src || null
  }

  async function handleClick(e: MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()
    
    if (!currentImage) return
    
    const imageUrl = getImageUrl(currentImage)
    if (imageUrl) {
      window.dispatchEvent(new CustomEvent('promptsgenii:open-image', {
        detail: { imageUrl, generate: true }
      }))
      removeButton()
    }
  }

  function scheduleHide() {
    if (hideTimeout) clearTimeout(hideTimeout)
    hideTimeout = setTimeout(() => { if (!isOverButton) removeButton() }, 200)
  }

  function removeButton() {
    if (hoverButton?.parentNode) hoverButton.remove()
    hoverButton = null
    currentImage = null
    isOverButton = false
  }

  function isGoodImage(el: HTMLElement): el is HTMLImageElement {
    if (el.tagName !== 'IMG') return false
    const rect = el.getBoundingClientRect()
    return rect.width > 80 && rect.height > 80 && rect.top < window.innerHeight && rect.bottom > 0
  }

  function showButton(img: HTMLImageElement) {
    if (!img || img === currentImage) return
    removeButton()
    currentImage = img
    hoverButton = createButton()
    document.body.appendChild(hoverButton)
    positionButton(hoverButton, img)
  }

  let debounce: ReturnType<typeof setTimeout> | null = null
  document.addEventListener('mouseover', (e) => {
    const target = e.target as HTMLElement
    if (isGoodImage(target)) {
      if (debounce) clearTimeout(debounce)
      debounce = setTimeout(() => showButton(target), 50)
    }
  }, true)

  document.addEventListener('mouseout', (e) => {
    const target = e.target as HTMLElement
    if (target === currentImage) scheduleHide()
  }, true)

  window.addEventListener('scroll', () => {
    if (hoverButton && currentImage && document.body.contains(currentImage)) {
      positionButton(hoverButton, currentImage)
    }
  }, true)

  window.addEventListener('resize', removeButton, true)
})()
// ── End Google Hover Button ────────────────────────────────────────────────

const HOST_ID = 'promptsgenii-root'
const MOUNT_FLAG = '__promptsgenii_mounted__'

const HOST_STYLE: Record<string, string> = {
  position: 'fixed',
  top: '0',
  left: '0',
  width: '0',
  height: '0',
  margin: '0',
  padding: '0',
  border: '0',
  'z-index': '2147483646',
  'pointer-events': 'none',
  'color-scheme': 'normal',
  isolation: 'isolate',
}

function applyHostStyle(host: HTMLElement) {
  for (const [prop, value] of Object.entries(HOST_STYLE)) {
    host.style.setProperty(prop, value, 'important')
  }
}

function attachStyles(shadow: ShadowRoot) {
  if ('adoptedStyleSheets' in Document.prototype) {
    try {
      const sheet = new CSSStyleSheet()
      sheet.replaceSync(css)
      shadow.adoptedStyleSheets = [sheet]
      return
    } catch { /* fall through */ }
  }
  const style = document.createElement('style')
  style.textContent = css
  shadow.appendChild(style)
}

function mount() {
  loadFonts()

  const host = document.createElement('div')
  host.id = HOST_ID
  host.setAttribute('data-extension', 'promptsgenii')
  applyHostStyle(host)

  const shadow = host.attachShadow({ mode: 'open' })
  attachStyles(shadow)

  const container = document.createElement('div')
  container.id = 'pg-root'
  shadow.appendChild(container)

  document.documentElement.appendChild(host)

  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )

  const observer = new MutationObserver(() => {
    if (!host.isConnected) {
      document.documentElement.appendChild(host)
      applyHostStyle(host)
    }
  })
  observer.observe(document.documentElement, { childList: true })
}

async function boot() {
  if (window.top !== window.self) return
  if (Reflect.get(window, MOUNT_FLAG)) return
  if (document.getElementById(HOST_ID)) return
  if (!document.documentElement || document.contentType !== 'text/html') return

  const { blocklist } = await getSettings()
  if (blocklist.some((h: string) => h && location.hostname.endsWith(h.trim()))) return

  Reflect.set(window, MOUNT_FLAG, true)
  mount()
}

void boot()