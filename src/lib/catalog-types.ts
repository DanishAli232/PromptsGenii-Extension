/**
 * Shapes of the Firestore `filters` and `templates` collections, which back
 * the sidebar's tile grids. Shared, because both the service worker (which
 * reads them) and the UI (which renders them) need the types.
 */

export interface CatalogItem {
  type?: string
  title: string
  image: string
  submaintitle?: string
  bookmark?: boolean
  prompt?: string
  [key: string]: unknown
}

export interface CatalogGroup {
  title: string
  subtitle?: string
  data: CatalogItem[]
}

/**
 * Templates are two levels deep: a main category holding several
 * sub-categories. In Firestore that is one document per (title, subtitle)
 * pair — Architecture alone spans 8 of them (Highrise, 3D Models, Brutalist,
 * Futuristic, Iconic Landmarks, Illustrations, Modern, Nature).
 *
 * Filters have no subtitle at all (0 of 17 documents), which is why they stay
 * a flat CatalogGroup.
 */
export interface TemplateSubgroup {
  subtitle: string
  data: CatalogItem[]
}

export interface TemplateGroup {
  title: string
  subgroups: TemplateSubgroup[]
}

/** A purchased plan on the user's Firestore document (`plans[]`). */
export interface LicensePlan {
  type: string
  licenseKey: string
  /** Seat cap, when the plan declares one. */
  maxUsers?: number
  [key: string]: unknown
}

/** A seat on a license (`loginIds[]`). */
export interface LicenseSeat {
  email: string
  licenseKey?: string
  plan?: string
  /** v1 exposed this as a per-seat on/off switch. */
  activate?: boolean
  name?: string
  /** Shown as "D-ID" on the seat card. */
  uid?: string
  createdAt?: string
  date?: string
  [key: string]: unknown
}

export interface LicenseState {
  plans: LicensePlan[]
  seats: LicenseSeat[]
}
