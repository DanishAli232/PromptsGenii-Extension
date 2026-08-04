/**
 * Shapes returned by prompts-server.
 *
 * v1 typed all of this as `any`, so these are reconstructed from the call
 * sites. Fields the UI actually reads are declared; the index signature keeps
 * unknown extras accessible without lying about what is guaranteed.
 */

export interface PromptRecord {
  _id?: string
  prompt?: string
  url?: string
  cloudinaryUrl?: string
  username?: string
  tags?: string[]
  [key: string]: unknown
}

export interface PromptsPage {
  prompts: PromptRecord[]
  /** Total page count — v1 named it `promptscounts`. */
  promptscounts: number
}

export interface TagRecord {
  _id?: string
  name?: string
  /** Prompts referenced by this tag; the library flattens these. */
  promptIds?: PromptRecord[]
  [key: string]: unknown
}

export interface MagazineRecord {
  _id?: string
  title?: string
  images?: string[]
  [key: string]: unknown
}

export interface TemplateRecord {
  _id?: string
  title?: string
  image?: string
  prompt?: string
  [key: string]: unknown
}

export interface TemplatesResponse {
  templates: TemplateRecord[]
}

/** A history entry, stored per user in Firestore. */
export interface HistoryEntry {
  question?: string
  image?: string
  prompt: string
  time?: string
}
