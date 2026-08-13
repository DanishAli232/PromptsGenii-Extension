import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Copy,
  Pencil,
  Search,
  Shield,
  Trash2,
  Zap,
} from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { rpc } from '@/lib/rpc'
import { cn } from '@/lib/utils'
import { getMaxUsers } from '@/lib/plan'
import type { LicenseState } from '@/lib/catalog-types'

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
    const maxUsers = getMaxUsers(activePlan)
    const remaining = Math.max(0, maxUsers - mine.length)
    return { activated, suspended, remaining, total: mine.length, maxUsers }
  }, [state.seats, activeKey, activePlan])

  function notifySeat(email: string, activate: 'true' | 'false' | 'delete') {
    void rpc('notify.user', { email, activate, licenseKey: activeKey ?? '' }).catch(
      () => {
        /* seat change already succeeded; email is best-effort */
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
    <div className="min-h-screen bg-[#13141c] font-sans text-fg">
      {/* Header - Old Design Style */}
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
        <LoadingSkeleton />
      ) : state.plans.length === 0 ? (
        <div className="grid place-items-center py-32 text-center">
          <Shield size={48} className="mb-4 text-fg-muted" />
          <p className="text-sm text-fg-muted">
            {error ?? 'You do not have any multi-seat licenses.'}
          </p>
        </div>
      ) : (
        <div className="flex min-h-[calc(100vh-73px)]">
          {/* Plans Sidebar - Old Design Style */}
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
                  {plan.licenseKey === activeKey && (
                    <Zap size={14} className="shrink-0 text-magic-bright" />
                  )}
                </button>
              ))}
            </div>
          </aside>

          {/* Main Content */}
          <section className="flex-1 px-8 py-7">
            {/* Title and License Key - Old Design Style */}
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
                      .catch(() => { })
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

            {/* Search and Actions - Old Design Style */}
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
                className="ml-auto h-11 cursor-pointer rounded-lg bg-magic/70 px-8 text-[15px] font-medium text-white transition-colors hover:bg-magic outline-none focus-visible:ring-2 focus-visible:ring-magic-bright disabled:opacity-50 disabled:cursor-not-allowed"
                disabled={counts.remaining <= 0}
                title={counts.remaining <= 0 ? "Seat limit reached" : undefined}
              >
                Add User
              </button>
            </div>

            {/* Add User Form - Old Design Style */}
            {adding && (
              <form
                className="mt-4 flex max-w-lg gap-2"
                onSubmit={(e) => {
                  e.preventDefault()
                  if (!newEmail.trim() || !activeKey || counts.remaining <= 0) return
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
                  disabled={busy || counts.remaining <= 0}
                  className="h-11 cursor-pointer rounded-lg bg-magic px-6 text-[14px] font-medium text-white disabled:opacity-60"
                >
                  {busy ? <Spinner size={15} /> : 'Add'}
                </button>
              </form>
            )}

            {/* Error Message */}
            {error && (
              <div className="mt-4 flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4">
                <AlertTriangle size={18} className="mt-0.5 shrink-0 text-danger" />
                <p className="text-xs text-fg">{error}</p>
              </div>
            )}

            {/* Seats Grid - Old Design Style */}
            <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {seats.length === 0 && (
                <p className="col-span-full py-16 text-center text-sm text-fg-muted">
                  {search ? `No seats match "${search}".` : 'No seats assigned yet.'}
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

      {/* Delete Confirmation Modal - Old Design Style */}
      {confirmDelete && (
        <DeleteModal
          email={confirmDelete}
          busy={busy}
          onCancel={() => setConfirmDelete(null)}
          onConfirm={() =>
            void run(
              () => rpc('license.removeSeat', { email: confirmDelete }),
              () => {
                notifySeat(confirmDelete, 'delete')
                setConfirmDelete(null)
              },
            )
          }
        />
      )}
    </div>
  )
}

// Old Design Stat Component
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

function LoadingSkeleton() {
  return (
    <div className="flex min-h-[calc(100vh-73px)]">
      <aside className="w-[30%] max-w-[420px] min-w-[300px] border-r border-[#2B2D3B]">
        <div className="px-8 py-7">
          <Skeleton className="h-8 w-40" />
          <Skeleton className="mt-3 h-5 w-56" />
        </div>
        <div className="space-y-2 px-6">
          {Array.from({ length: 4 }, (_, i) => (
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
          <Skeleton className="h-11 w-32 rounded-lg" />
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      </section>
    </div>
  )
}

// Seat Card
function SeatCard({
  seat,
  busy,
  onToggle,
  onDelete,
}: {
  seat: any
  busy: boolean
  onToggle: (active: boolean) => void
  onDelete: () => void
}) {
  const active = seat.activate !== false
  const date = seat.createdAt ?? seat.date
  const formatted =
    typeof date === 'string' && !Number.isNaN(Date.parse(date))
      ? new Date(date).toDateString()
      : null

  const displayName = seat.name || seat.email?.split('@')[0]
  const initial = displayName?.[0]?.toUpperCase() ?? '?'

  return (
    <article className="group flex flex-col rounded-xl border border-white/5 bg-tabs1 p-5 transition-colors hover:border-white/10">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-10 shrink-0 place-items-center rounded-full bg-magic/20 text-[15px] font-semibold text-magic-bright">
            {initial}
          </div>
          <div className="min-w-0">
            <h3 className="truncate text-[16px] font-semibold text-fg">
              {displayName}
            </h3>
            <span
              className={cn(
                'text-[12px] font-medium',
                active ? 'text-[#2f9e5f]' : 'text-fg-muted',
              )}
            >
              {active ? 'Activated' : 'Suspended'}
            </span>
          </div>
        </div>
        <Switch
          checked={active}
          onCheckedChange={onToggle}
          disabled={busy}
          aria-label={`Activate ${seat.email}`}
          className={cn('shrink-0', active && '!bg-[#2f9e5f]')}
        />
      </div>

      <dl className="mt-4 space-y-1.5 border-t border-white/5 pt-3 text-[13px]">
        <Row label="Email" value={seat.email} />
        {formatted && <Row label="Date" value={formatted} />}
        {seat.uid && <Row label="D-ID" value={seat.uid as string} />}
      </dl>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={onDelete}
          disabled={busy}
          className="h-10 flex-1 cursor-pointer rounded-lg bg-[#e05260]/90 text-[14px] font-medium text-white transition-colors hover:bg-[#c9414e] disabled:opacity-60 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
        >
          Delete
        </button>
        <button
          type="button"
          aria-label={`Edit ${seat.email}`}
          title="Edit"
          className="grid size-10 shrink-0 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-white/5 hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
        >
          <Pencil size={15} />
        </button>
      </div>
    </article>
  )
}

function Row({ label, value }: { label: string; value?: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="shrink-0 text-[11px] font-medium tracking-wide text-fg-muted uppercase">
        {label}
      </dt>
      <dd className="min-w-0 truncate text-fg-subtle">{value}</dd>
    </div>
  )
}

// Old Design Delete Modal
function DeleteModal({
  email,
  busy,
  onCancel,
  onConfirm,
}: {
  email: string
  busy: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Remove seat"
      className="fixed inset-0 z-50 grid place-items-center bg-black/70 p-6"
      onClick={onCancel}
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
              <span className="text-fg">{email}</span> will lose access
              and be emailed about the change.
            </p>
          </div>
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="cursor-pointer rounded-lg px-4 py-2 text-[13px] text-fg-muted hover:text-fg"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className="flex cursor-pointer items-center gap-2 rounded-lg bg-[#e05260] px-4 py-2 text-[13px] font-medium text-white hover:bg-[#c9414e] disabled:opacity-60"
          >
            {busy ? <Spinner size={13} /> : <Trash2 size={14} />}
            Remove
          </button>
        </div>
      </div>
    </div>
  )
}