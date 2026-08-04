import { asset } from '@/lib/assets'

const FACES = [
  { weight: '400', file: 'Poppins-Regular.woff2' },
  { weight: '500', file: 'Poppins-Medium.woff2' },
  { weight: '600', file: 'Poppins-SemiBold.woff2' },
  { weight: '700', file: 'Poppins-Bold.woff2' },
] as const

/**
 * Load Poppins for the shadow-DOM UI.
 *
 * @font-face inside a shadow root does nothing — Chrome resolves font faces
 * against the document's font set, not the shadow tree. So the faces have to
 * be registered on `document.fonts`, which means the .woff2 files must be
 * listed in web_accessible_resources.
 *
 * Registering a font face is additive and namespaced by family name, so this
 * cannot disturb the host page's own typography. Failure is non-fatal: the
 * UI falls back to the system sans stack.
 */
export function loadFonts(): void {
  if (!('fonts' in document) || typeof FontFace === 'undefined') return

  // A page that already has its own "Poppins" is left alone.
  for (const font of document.fonts) {
    if (font.family === 'Poppins') return
  }

  for (const { weight, file } of FACES) {
    try {
      const face = new FontFace(
        'Poppins',
        `url(${asset(`fonts/${file}`)}) format('woff2')`,
        { weight, style: 'normal', display: 'swap' },
      )
      void face.load().then(
        (loaded) => document.fonts.add(loaded),
        () => {
          /* blocked by the page's font policy — fall back silently */
        },
      )
    } catch {
      /* malformed descriptor on an exotic engine — ignore */
    }
  }
}
