/**
 * How many catalog items a free-plan user sees sharp/unlocked per view
 * before the rest are blurred behind a single "Subscribe to unlock" banner.
 * Pro users are never limited.
 */
export const FREE_FILTER_LIMIT = 4
export const FREE_TEMPLATE_LIMIT = 4

/**
 * Resolves the maximum allowed users (seats) for a given plan.
 *
 * Rules:
 * - If maxUsers is explicitly set on the plan object, use it.
 * - T1 (or T1_*): 1 user (Single user)
 * - T2 (or T2_*): 5 users
 * - T3 (or T3_*): 10 users
 * - Default: 1
 */
export function getMaxUsers(
  plan?: { type?: string; maxUsers?: number } | null,
): number {
  if (!plan) return 1
  if (typeof plan.maxUsers === 'number' && plan.maxUsers > 0) {
    return plan.maxUsers
  }
  const type = (plan.type ?? '').trim().toUpperCase()
  if (type.startsWith('T1')) return 1
  if (type.startsWith('T2')) return 5
  if (type.startsWith('T3')) return 10
  return 1
}