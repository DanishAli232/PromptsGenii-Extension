import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { loadFonts } from './fonts'
import { getSettings } from '@/lib/storage'
import css from './content.css?inline'

// ── Google Image Hover Buttons ────────────────────────────────────────────
(function initHoverButtons() {
  if (!window.location.hostname.includes('google.')) return

  console.log('[PG][content] hover-button init running on', window.location.hostname)

  const GROUP_CLASS = 'pg-hover-btn-group'
  const BTN_CLASS = 'pg-hover-btn'

  if (document.getElementById('pg-hover-styles')) return

  const SPARKLE_ICON =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M12 2L14.4 9.6L22 12L14.4 14.4L12 22L9.6 14.4L2 12L9.6 9.6L12 2Z" fill="currentColor"/></svg>'
  const CAMERA_ICON =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none"><path d="M4 8a2 2 0 0 1 2-2h1.2l.8-1.5A2 2 0 0 1 9.8 3.5h4.4a2 2 0 0 1 1.8 1L16.8 6H18a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="13" r="3.2" stroke="currentColor" stroke-width="1.8"/></svg>'

  const styles = `
    .${GROUP_CLASS} {
      position: fixed !important;
      /* Stays BELOW the extension's own sidebar host (z-index 2147483646
         in content.tsx's HOST_STYLE) so the hover buttons can never paint
         on top of the sidebar, no matter where they land on the page. */
      z-index: 2147483000 !important;
      display: flex !important;
      gap: 6px !important;
      /* Padding + matching negative margin grows the group's actual
         hoverable box without shifting or resizing it visually. This turns
         the small gap between the two buttons (and a small margin around
         them) into part of one continuous hover target, so crossing that
         gap no longer "leaves" the group and triggers a flicker/hide. */
      padding: 6px !important;
      margin: -6px !important;
      pointer-events: auto !important;
    }
    .${BTN_CLASS} {
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
      pointer-events: auto !important;
      background: rgba(20, 20, 28, 0.72) !important;
      backdrop-filter: blur(14px) saturate(160%) !important;
      -webkit-backdrop-filter: blur(14px) saturate(160%) !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      color: #f2f1f7 !important;
      border-radius: 999px !important;
      padding: 5px 12px 5px 6px !important;
      font-size: 12px !important;
      font-weight: 600 !important;
      letter-spacing: 0.2px !important;
      cursor: pointer !important;
      white-space: nowrap !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif !important;
      box-shadow: 0 4px 18px -4px rgba(0, 0, 0, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.06) !important;
      transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease !important;
      opacity: 1 !important;
      visibility: visible !important;
    }
    .${BTN_CLASS}:hover {
      transform: translateY(-1.5px) !important;
      border-color: rgba(255, 255, 255, 0.22) !important;
    }
    .${BTN_CLASS} .pg-icon-badge {
      display: inline-flex !important;
      align-items: center !important;
      justify-content: center !important;
      width: 20px !important;
      height: 20px !important;
      border-radius: 999px !important;
      flex-shrink: 0 !important;
    }
    .pg-btn-prompt:hover {
      box-shadow: 0 6px 22px -4px rgba(114, 105, 255, 0.55), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
    }
    .pg-btn-prompt .pg-icon-badge {
      background: linear-gradient(135deg, #7269FF 0%, #5B4FCF 100%) !important;
      color: #fff !important;
    }
    .pg-btn-snapshot:hover {
      box-shadow: 0 6px 22px -4px rgba(255, 158, 92, 0.5), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
    }
    .pg-btn-snapshot .pg-icon-badge {
      background: linear-gradient(135deg, #FF9E5C 0%, #E0703A 100%) !important;
      color: #fff !important;
    }
  `

  const styleSheet = document.createElement('style')
  styleSheet.id = 'pg-hover-styles'
  styleSheet.textContent = styles
  document.head.appendChild(styleSheet)

  let currentImage: HTMLImageElement | null = null
  let buttonGroup: HTMLDivElement | null = null
  let hideTimeout: ReturnType<typeof setTimeout> | null = null
  let isOverButtons = false

  function makeButton(
    extraClass: string,
    icon: string,
    label: string,
    onClick: (e: MouseEvent) => void,
  ): HTMLButtonElement {
    const button = document.createElement('button')
    button.className = `${BTN_CLASS} ${extraClass}`
    button.innerHTML = `<span class="pg-icon-badge">${icon}</span>${label}`
    button.addEventListener('click', onClick, true)
    return button
  }

  function createGroup(): HTMLDivElement {
    if (buttonGroup) return buttonGroup

    const group = document.createElement('div')
    group.className = GROUP_CLASS

    // Hover tracking lives on the group itself now (its box includes the
    // padding above), not on the individual buttons — so the gap between
    // "Prompt" and "Snapshot" is part of the same continuous hover target
    // and the group never disappears mid-move between them.
    group.addEventListener('mouseenter', () => {
      isOverButtons = true
      if (hideTimeout) { clearTimeout(hideTimeout); hideTimeout = null }
    })
    group.addEventListener('mouseleave', () => {
      isOverButtons = false
      scheduleHide()
    })

    const promptBtn = makeButton('pg-btn-prompt', SPARKLE_ICON, 'Prompt', handlePromptClick)
    const snapshotBtn = makeButton('pg-btn-snapshot', CAMERA_ICON, 'Snapshot', handleSnapshotClick)

    group.appendChild(promptBtn)
    group.appendChild(snapshotBtn)
    return group
  }

  function positionGroup(group: HTMLDivElement, img: HTMLImageElement) {
    const rect = img.getBoundingClientRect()
    const width = group.offsetWidth || 190
    group.style.top = `${rect.top + 8}px`
    group.style.left = `${rect.right - width - 8}px`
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

  function handlePromptClick(e: MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()

    if (!currentImage) return

    const imageUrl = getImageUrl(currentImage)
    if (imageUrl) {
      window.dispatchEvent(new CustomEvent('promptsgenii:open-image', {
        detail: { imageUrl, generate: true }
      }))
      removeGroup()
    }
  }

  function handleSnapshotClick(e: MouseEvent) {
    e.preventDefault()
    e.stopPropagation()
    e.stopImmediatePropagation()

    // Hide the buttons first and wait for the browser to actually repaint
    // without them before asking the background to capture — otherwise the
    // capture can win the race and still show the buttons, since removing
    // a DOM node doesn't guarantee the next paint has happened yet.
    removeGroup()
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        chrome.runtime.sendMessage({ type: 'REQUEST_SNAPSHOT' }).catch(() => {
          /* worker asleep or extension reloaded — nothing to relay to here */
        })
      })
    })
  }

  function scheduleHide() {
    if (hideTimeout) clearTimeout(hideTimeout)
    hideTimeout = setTimeout(() => { if (!isOverButtons) removeGroup() }, 200)
  }

  function removeGroup() {
    if (buttonGroup?.parentNode) buttonGroup.remove()
    buttonGroup = null
    currentImage = null
    isOverButtons = false
  }

  function isGoodImage(el: HTMLElement): el is HTMLImageElement {
    if (el.tagName !== 'IMG') return false
    const rect = el.getBoundingClientRect()
    return rect.width > 80 && rect.height > 80 && rect.top < window.innerHeight && rect.bottom > 0
  }

  function showGroup(img: HTMLImageElement) {
    if (!img || img === currentImage) return
    removeGroup()
    currentImage = img
    buttonGroup = createGroup()
    document.body.appendChild(buttonGroup)
    positionGroup(buttonGroup, img)
  }

  let debounce: ReturnType<typeof setTimeout> | null = null
  document.addEventListener('mouseover', (e) => {
    const target = e.target as HTMLElement
    if (isGoodImage(target)) {
      if (debounce) clearTimeout(debounce)
      debounce = setTimeout(() => showGroup(target), 50)
    }
  }, true)

  document.addEventListener('mouseout', (e) => {
    const target = e.target as HTMLElement
    if (target === currentImage) scheduleHide()
  }, true)

  window.addEventListener('scroll', () => {
    if (buttonGroup && currentImage && document.body.contains(currentImage)) {
      positionGroup(buttonGroup, currentImage)
    }
  }, true)

  window.addEventListener('resize', removeGroup, true)
})()
// ── End Google Hover Buttons ───────────────────────────────────────────────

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