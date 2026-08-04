import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, Check, Copy, Pencil, Search, Trash2 } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { rpc } from '@/lib/rpc'
import { cn } from '@/lib/utils'
import type { LicenseSeat, LicenseState } from '@/lib/catalog-types'

/**
 * License seat management — v1's LicenseManager plus License/{Licenseslist,
 * Adduser, DeleteUser, Licenseusers, usersmap}, about 2,000 lines between
 * them. Reached at newtab/index.html?license=true, v1's entry point.
 *
 * Layout follows v1: plans down the left with their tier badge, and seats as
 * cards — not a table — each with an activation switch and a delete action.
 */
export function LicenseManager() {
  const [state, setState] = useState<LicenseState>({ plans: [], seats: [] })
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [search, setSearch] = useState('')
  const [adding, setAdding] = useState(false)
  const [newEmail, setNewEmail] = useState('')
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const next = await rpc('license.state')
      setState(next)
      setActiveKey((k) => k ?? next.plans[0]?.licenseKey ?? null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load your licenses.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const activePlan = state.plans.find((p) => p.licenseKey === activeKey)

  const seats = useMemo(() => {
    const all = state.seats.filter((s) => s.licenseKey === activeKey)
    const q = search.trim().toLowerCase()
    if (!q) return all
    return all.filter(
      (s) =>
        s.email?.toLowerCase().includes(q) || s.name?.toLowerCase().includes(q),
    )
  }, [state.seats, activeKey, search])

  const counts = useMemo(() => {
    const mine = state.seats.filter((s) => s.licenseKey === activeKey)
    const activated = mine.filter((s) => s.activate !== false).length
    const suspended = mine.length - activated
    const remaining = activePlan?.maxUsers
      ? Math.max(0, activePlan.maxUsers - mine.length)
      : 0
    return { activated, suspended, remaining }
  }, [state.seats, activeKey, activePlan])

  /** v1 emailed the seat holder on every change (`changeStatusofUser`). */
  function notifySeat(email: string, activate: 'true' | 'false' | 'delete') {
    void rpc('notify.user', { email, activate, licenseKey: activeKey ?? '' }).catch(
      () => {
        /* the seat change already succeeded; the email is best-effort */
      },
    )
  }

  async function run(work: () => Promise<LicenseState>, after?: () => void) {
    setBusy(true)
    setError(null)
    try {
      setState(await work())
      after?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'That did not work.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#13141c]">
      <header className="relative flex items-center border-b border-[#2B2D3B] px-8 py-4">
        <img
          src="/brand/wordmark.png"
          alt="PromptsGenii"
          className="h-8 w-auto object-contain object-left"
        />
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[22px] font-medium text-magic-bright">
          License Management
        </h1>
      </header>

      {loading ? (
        <div className="flex min-h-[calc(100vh-73px)]">
          <aside className="w-[30%] max-w-[420px] min-w-[300px] border-r border-[#2B2D3B]">
            <div className="px-8 py-7">
              <Skeleton className="h-8 w-40" />
              <Skeleton className="mt-3 h-5 w-56" />
            </div>
            <div className="space-y-2 px-6">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-12 w-full rounded-lg" />
              ))}
            </div>
          </aside>
          <section className="flex-1 px-8 py-7">
            <Skeleton className="h-8 w-72" />
            <div className="mt-6 flex gap-3">
              <Skeleton className="h-11 w-[280px] rounded-lg" />
              <Skeleton className="h-11 w-32 rounded-lg" />
              <Skeleton className="h-11 w-32 rounded-lg" />
            </div>
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }, (_, i) => (
                <Skeleton key={i} className="h-64 w-full rounded-xl" />
              ))}
            </div>
          </section>
        </div>
      ) : state.plans.length === 0 ? (
        <div className="grid place-items-center py-32 text-center">
          <p className="text-sm text-fg-muted">
            {error ?? 'You don’t have any multi-seat licenses.'}
          </p>
        </div>
      ) : (
        <div className="flex min-h-[calc(100vh-73px)]">
          {/* ── Plans ─────────────────────────────────────────────────── */}
          <aside className="w-[30%] max-w-[420px] min-w-[300px] border-r border-[#2B2D3B]">
            <div className="px-8 py-7">
              <h2 className="text-[26px] leading-tight font-semibold text-[#E7E7E7]">
                Your Plans
              </h2>
              <p className="mt-1 text-[15px] text-textcolor">
                License keys for your plans:
              </p>
            </div>

            <div className="space-y-2 px-6 pb-8">
              {state.plans.map((plan) => (
                <button
                  key={plan.licenseKey}
                  type="button"
                  onClick={() => setActiveKey(plan.licenseKey)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-3 text-left transition-colors',
                    'outline-none focus-visible:ring-2 focus-visible:ring-magic-bright',
                    plan.licenseKey === activeKey
                      ? 'bg-magic/25 ring-1 ring-magic/50'
                      : 'bg-tabs1 hover:bg-tabs2',
                  )}
                >
                  <span className="shrink-0 rounded bg-black/40 px-1.5 py-0.5 text-[11px] font-semibold text-fg-subtle">
                    {plan.type}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[13px] text-fg">
                    {plan.licenseKey}
                  </span>
                </button>
              ))}
            </div>
          </aside>

          {/* ── Seats ─────────────────────────────────────────────────── */}
          <section className="flex-1 px-8 py-7">
            <div className="flex items-start justify-between gap-6">
              <h2 className="text-[24px] font-medium text-[#E7E7E7]">
                Manage your activations
              </h2>

              {activePlan && (
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard
                      .writeText(activePlan.licenseKey)
                      .catch(() => {})
                    setCopied(true)
                    window.setTimeout(() => setCopied(false), 1400)
                  }}
                  className="flex max-w-[420px] cursor-pointer items-center gap-3 rounded-lg bg-tabs1 px-4 py-3 text-left transition-colors hover:bg-tabs2 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
                >
                  <span className="min-w-0 flex-1 truncate text-[14px] text-fg">
                    {activePlan.licenseKey}
                  </span>
                  {copied ? (
                    <Check size={15} className="shrink-0 text-success" />
                  ) : (
                    <Copy size={15} className="shrink-0 text-fg-muted" />
                  )}
                </button>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted"
                />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search"
                  aria-label="Search seats"
                  className="h-11 w-[280px] rounded-lg border border-line bg-tabs1 pr-3 pl-9 text-[14px] text-fg outline-none placeholder:text-fg-muted focus-visible:border-magic-bright"
                />
              </div>

              <Stat label="Activated" value={counts.activated} tone="green" />
              <Stat label="Suspended" value={counts.suspended} tone="amber" />
              <Stat label="Remaining" value={counts.remaining} tone="grey" />

              <button
                type="button"
                onClick={() => setAdding((a) => !a)}
                className="ml-auto h-11 cursor-pointer rounded-lg bg-magic/70 px-8 text-[15px] font-medium text-white transition-colors hover:bg-magic outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
              >
                Add User
              </button>
            </div>

            {adding && (
              <form
                className="mt-4 flex max-w-lg gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newEmail.trim() || !activeKey) return
                  void run(
                    () =>
                      rpc('license.addSeat', {
                        email: newEmail,
                        licenseKey: activeKey,
                      }),
                    () => {
                      notifySeat(newEmail, 'true')
                      setNewEmail('')
                      setAdding(false)
                    },
                  )
                }}
              >
                <input
                  type="email"
                  required
                  autoFocus
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="teammate@company.com"
                  aria-label="Email to add"
                  className="h-11 flex-1 rounded-lg border border-line bg-tabs1 px-3 text-[14px] text-fg outline-none placeholder:text-fg-muted focus-visible:border-magic-bright"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="h-11 cursor-pointer rounded-lg bg-magic px-6 text-[14px] font-medium text-white disabled:opacity-60"
                >
                  {busy ? <Spinner size={15} /> : 'Add'}
                </button>
              </form>
            )}

            {error && <p className="mt-4 text-[13px] text-danger">{error}</p>}

            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {seats.length === 0 && (
                <p className="col-span-full py-16 text-center text-sm text-fg-muted">
                  {search ? `No seats match “${search}”.` : 'No seats assigned yet.'}
                </p>
              )}

              {seats.map((seat) => (
                <SeatCard
                  key={seat.email}
                  seat={seat}
                  busy={busy}
                  onToggle={(v) =>
                    void run(
                      () =>
                        rpc('license.setSeatActive', {
                          email: seat.email,
                          activate: v,
                        }),
                      () => notifySeat(seat.email, v ? 'true' : 'false'),
                    )
                  }
                  onDelete={() => setConfirmDelete(seat.email)}
                />
              ))}
            </div>
          </section>
        </div>
      )}

      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Remove seat"
          className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-6"
          onClick={() => setConfirmDelete(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-xl border border-line bg-primary p-5"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle size={18} className="mt-0.5 shrink-0 text-warning" />
              <div>
                <h3 className="text-sm font-semibold">Remove this seat?</h3>
                <p className="mt-1 text-[13px] leading-relaxed text-fg-muted">
                  <span className="text-fg">{confirmDelete}</span> will lose access
                  and be emailed about the change.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="cursor-pointer rounded-lg px-4 py-2 text-[13px] text-fg-muted hover:text-fg"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(
                    () => rpc('license.removeSeat', { email: confirmDelete }),
                    () => {
                      notifySeat(confirmDelete, 'delete')
                      setConfirmDelete(null)
                    },
                  )
                }
                className="flex cursor-pointer items-center gap-2 rounded-lg bg-[#e05260] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#c9414e] disabled:opacity-60"
              >
                {busy ? <Spinner size={13} /> : <Trash2 size={14} />}
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Stat({
  label,
  value,
  tone,
}: {
  label: string
  value: number
  tone: 'green' | 'amber' | 'grey'
}) {
  const badge = {
    green: 'bg-[#2f9e5f] text-white',
    amber: 'bg-[#e0a33a] text-black',
    grey: 'bg-tabs2 text-fg-subtle',
  }[tone]

  return (
    <span className="flex h-11 items-center gap-2 rounded-lg bg-tabs1 px-4 text-[14px] text-fg-subtle">
      {label}
      <span className={cn('rounded px-1.5 py-0.5 text-[12px] font-semibold', badge)}>
        {value}
      </span>
    </span>
  )
}

function SeatCard({
  seat,
  busy,
  onToggle,
  onDelete,
}: {
  seat: LicenseSeat
  busy: boolean
  onToggle: (active: boolean) => void
  onDelete: () => void
}) {
  const active = seat.activate !== false
  const date = seat.createdAt ?? seat.date
  const formatted =
    typeof date === 'string' && !Number.isNaN(Date.parse(date))
      ? new Date(date).toDateString()
      : 'none'

  return (
    <article className="flex flex-col rounded-xl bg-tabs1 p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-[22px] leading-tight font-semibold text-fg">
          {seat.name || seat.email?.split('@')[0]}
        </h3>
        <Switch
          checked={active}
          onCheckedChange={onToggle}
          disabled={busy}
          aria-label={`Activate ${seat.email}`}
          className={cn(active && '!bg-[#2f9e5f]')}
        />
      </div>

      <dl className="mt-3 space-y-1 text-[13px]">
        <Row label="Email" value={seat.email} />
        <Row label="Date" value={formatted} />
        <Row label="D-ID" value={(seat.uid as string) || 'none'} />
      </dl>

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          aria-label={`Edit ${seat.email}`}
          title="Edit"
          className="grid size-7 cursor-pointer place-items-center rounded text-fg-muted transition-colors hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
        >
          <Pencil size={14} />
        </button>
      </div>

      <button
        type="button"
        onClick={onDelete}
        disabled={busy}
        className="mt-3 h-11 w-full cursor-pointer rounded-lg bg-[#e05260] text-[15px] font-medium text-white transition-colors hover:bg-[#c9414e] disabled:opacity-60 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
      >
        Delete
      </button>
    </article>
  )
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0 font-semibold text-fg-subtle">{label}:</dt>
      <dd className="min-w-0 truncate text-fg-muted">{value || 'none'}</dd>
    </div>
  )
}
