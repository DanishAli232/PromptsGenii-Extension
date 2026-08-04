/**
 * The prompt-builder data model, ported from v1's TabContent/utils.
 *
 * v1 spread this across a dozen `useState` calls threaded through six levels
 * of props. Same shape, one reducer.
 */

export interface PromptInput {
  text: string
  weight: string
  /** false renders the segment as a Midjourney `--no` exclusion. */
  isPositive: boolean
  idx: number
}

export interface PromptFilter {
  text: string
  weight: string
  image?: string
}

/** Midjourney parameters. Boolean entries render as bare flags. */
export interface PromptParams {
  v: string
  ar: string
  chaos: string
  iw: string
  s: string
  seed: string
  q: string
  stop: string
  upbeta: boolean
  tile: boolean
  niji: boolean
  uplight: boolean
}

export interface PromptValues {
  inputs: PromptInput[]
  filters: PromptFilter[]
  templates: string
  images: string[]
  params: PromptParams
}

export const EMPTY_PARAMS: PromptParams = {
  v: '',
  ar: '',
  chaos: '',
  iw: '',
  s: '',
  seed: '',
  q: '',
  stop: '',
  upbeta: false,
  tile: false,
  niji: false,
  uplight: false,
}

/** idx 0 is the negative slot; idx 1 is the main prompt. */
export const EMPTY_VALUES: PromptValues = {
  inputs: [
    { text: '', weight: '', isPositive: false, idx: 0 },
    { text: '', weight: '', isPositive: true, idx: 1 },
  ],
  filters: [],
  templates: '',
  images: [],
  params: EMPTY_PARAMS,
}

function renderSegment(input: PromptInput): string {
  if (!input.text) return ''
  const weight = input.weight ? `::${input.weight}` : ''
  const prefix = input.isPositive ? '' : '--no '
  return `${prefix}${input.text}${weight}`
}

/**
 * Compose the final prompt string.
 *
 * Fixes a v1 bug: it joined with
 *   `.map((item, index, array) => (index === array.length ? item : `${item},`))`
 * — but `index` never equals `array.length`, so *every* segment got a trailing
 * comma, including the last. The textarea then papered over it with a chain of
 * `.replaceAll(",,", ",").replaceAll(", ,", ", ")…` calls. Fixed at the source,
 * so those hacks are gone.
 */
export function buildPrompt(values: PromptValues): string {
  const params = Object.entries(values.params)
    .filter(([, value]) => value)
    .map(([key, value]) => (value === true ? `--${key}` : `--${key} ${value}`))
    .join(', ')
    .trim()

  const filters = values.filters
    .map((f) => (f.weight ? `${f.text}::${f.weight}` : f.text))
    .join(' ')

  const body = values.inputs
    .filter((i) => i.idx !== 0)
    .map(renderSegment)
    .filter(Boolean)
    .join(', ')

  const negativeInput = values.inputs.find((i) => i.idx === 0)
  const negative = negativeInput ? renderSegment(negativeInput) : ''

  return [body, filters, values.templates, values.images.join(' '), params, negative]
    .filter(Boolean)
    .join(', ')
}

// ── Reducer ───────────────────────────────────────────────────────────────

export type PromptAction =
  | { type: 'setText'; idx: number; text: string }
  | { type: 'setWeight'; idx: number; weight: string }
  | { type: 'toggleFilter'; filter: PromptFilter }
  | { type: 'setFilterWeight'; text: string; weight: string }
  | { type: 'clearFilters' }
  | { type: 'setTemplate'; template: string }
  | { type: 'addImage'; url: string }
  | { type: 'removeImage'; url: string }
  | { type: 'setParam'; key: keyof PromptParams; value: string | boolean }
  | { type: 'setNegative'; text: string }
  | { type: 'replaceAll'; values: PromptValues }
  | { type: 'reset' }

export function promptReducer(
  state: PromptValues,
  action: PromptAction,
): PromptValues {
  switch (action.type) {
    case 'setText':
      return {
        ...state,
        inputs: state.inputs.map((i) =>
          i.idx === action.idx ? { ...i, text: action.text } : i,
        ),
      }

    case 'setWeight':
      return {
        ...state,
        inputs: state.inputs.map((i) =>
          i.idx === action.idx ? { ...i, weight: action.weight } : i,
        ),
      }

    case 'toggleFilter': {
      const exists = state.filters.some((f) => f.text === action.filter.text)
      return {
        ...state,
        filters: exists
          ? state.filters.filter((f) => f.text !== action.filter.text)
          : [...state.filters, action.filter],
      }
    }

    case 'setFilterWeight':
      return {
        ...state,
        filters: state.filters.map((f) =>
          f.text === action.text ? { ...f, weight: action.weight } : f,
        ),
      }

    case 'clearFilters':
      return { ...state, filters: [] }

    case 'setTemplate':
      return {
        ...state,
        // Clicking the active template clears it.
        templates: state.templates === action.template ? '' : action.template,
      }

    case 'addImage':
      return state.images.includes(action.url)
        ? state
        : { ...state, images: [...state.images, action.url] }

    case 'removeImage':
      return { ...state, images: state.images.filter((u) => u !== action.url) }

    case 'setParam':
      return { ...state, params: { ...state.params, [action.key]: action.value } }

    case 'setNegative':
      return {
        ...state,
        inputs: state.inputs.map((i) =>
          i.idx === 0 ? { ...i, text: action.text } : i,
        ),
      }

    case 'replaceAll':
      return action.values

    case 'reset':
      return EMPTY_VALUES
  }
}
