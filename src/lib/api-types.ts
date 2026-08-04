/**
 * Shapes returned by prompts-server, read off the live API rather than
 * inferred from v1's `any`-typed code.
 *
 *   GET  /api/tags/records/{uid}              → TagRecord[]
 *   GET  /api/magazine/records/{uid}          → MagazineRecord[]
 *   POST /api/prompts-library/records/{uid}   → PromptsPage
 */

/** One generated image plus the prompt that produced it. */
export interface PromptRecord {
  _id?: string
  /** CDN image, e.g. https://cdn.midjourney.com/<id>/0_2_640_N.webp */
  url?: string
  /** The full prompt, Midjourney flags included. */
  content?: string
  text?: string
  /** Generator name — rendered as the badge on the detail view. */
  type?: string
  username?: string
  parentGrid?: string
  parentId?: string
  promptId?: string
  createdAt?: string
  [key: string]: unknown
}

export interface PromptsPage {
  prompts: PromptRecord[]
  /** Number of PAGES, not records — v1's misleading name kept for the wire. */
  promptscounts: number
}

export interface TagRecord {
  _id?: string
  /** Note: `tagName`, not `name`. */
  tagName?: string
  count?: number
  promptIds?: PromptRecord[]
  [key: string]: unknown
}

export interface MagazineRecord {
  _id?: string
  /** Note: `magazinename`, not `title`. */
  magazinename?: string
  frontimage?: string
  images?: PromptRecord[]
  createdAt?: string
  [key: string]: unknown
}

/** A history entry, stored on the user's Firestore document under `History`. */
export interface HistoryEntry {
  question?: string
  image?: string
  prompt: string
  time?: string
}

/**
 * Split a raw prompt into its text and its `--flag value` parameters.
 * The detail view renders the flags as chips, exactly as v1 did.
 */
export function splitPrompt(content: string): { text: string; flags: string[] } {
  const flags = content.match(/--\w+(?:\s+[^\s-][^\s]*)?/g) ?? []
  const text = content
    .replace(/--\w+(?:\s+[^\s-][^\s]*)?/g, '')
    .replace(/\s*,\s*$/, '')
    .trim()
  return { text, flags: flags.map((f) => f.trim()) }
}

/**
 * Midjourney CDN URLs encode the variant in the filename, so the four grid
 * cells and a larger hero can be derived from any one of them.
 */
export function variantUrls(url: string): {
  hero: string
  /** 384px cells for the corner picker. */
  thumbs: string[]
  /** 640px of the same variant, for when one is selected. */
  full: string[]
} {
  const segment = url.split('/')[4]
  if (!segment) return { hero: url, thumbs: [], full: [] }
  return {
    hero: url.replace(segment, '0_0_640_N.webp'),
    thumbs: Array.from({ length: 4 }, (_, i) =>
      url.replace(segment, `0_${i}_384_N.webp`),
    ),
    full: Array.from({ length: 4 }, (_, i) =>
      url.replace(segment, `0_${i}_640_N.webp`),
    ),
  }
}
