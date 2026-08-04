import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import { rpc } from '@/lib/rpc'
import { cn } from '@/lib/utils'
import type { LicenseState } from '@/lib/catalog-types'

/**
 * License seat management — v1's LicenseManager plus License/{Licenseslist,
 * Adduser, DeleteUser, Licenseusers, usersmap}, which between them were about
 * 2,000 lines for this two-pane screen.
 *
 * Reached at newtab/index.html?license=true, the same entry point v1 used.
 */
export function LicenseManager() {
  const [state, setState] = useState<LicenseState>({ plans: [], seats: [] })
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [email, setEmail] = useState('')
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState<string | null>(null)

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
  const seats = state.seats.filter((s) => s.licenseKey === activeKey)

  async function addSeat(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !activeKey) return
    setBusy(true)
    setError(null)
    try {
      setState(await rpc('license.addSeat', { email, licenseKey: activeKey }))
      setEmail('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that seat.')
    } finally {
      setBusy(false)
    }
  }

  async function removeSeat(seatEmail: string) {
    setBusy(true)
    setError(null)
    try {
      setState(await rpc('license.removeSeat', { email: seatEmail }))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove that seat.')
    } finally {
      setBusy(false)
    }
  }

  async function copyKey(key: string) {
    try {
      await navigator.clipboard.writeText(key)
      setCopied(key)
      window.setTimeout(() => setCopied(null), 1400)
    } catch {
      /* clipboard unavailable */
    }
  }

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center">
        <Spinner size={40} />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-[#13141c]">
      <header className="border-b border-[#2B2D3B] px-8 py-4">
        <img
          src="/brand/wordmark.png"
          alt="PromptsGenii"
          className="h-8 w-auto object-contain object-left"
        />
      </header>

      {state.plans.length === 0 ? (
        <div className="grid place-items-center py-32 text-center">
          <p className="text-sm text-fg-muted">
            {error ?? 'You don’t have any multi-seat licenses.'}
          </p>
        </div>
      ) : (
        <div className="flex min-h-[calc(100vh-73px)]">
          <aside className="w-[24%] min-w-[260px] border-r border-[#2B2D3B]">
            <div className="border-b border-[#2B2D3B] px-8 py-6">
              <h1 className="text-[23px] leading-6 font-semibold text-[#E7E7E7]">
                Your Plans
              </h1>
              <p className="mt-2 text-[17px] leading-6 text-textcolor">
                License keys for your plans:
              </p>
            </div>

            <div className="py-6">
              {state.plans.map((plan) => {
                const used = state.seats.filter(
                  (s) => s.licenseKey === plan.licenseKey,
                ).length
                return (
                  <button
                    key={plan.licenseKey}
                    type="button"
                    onClick={() => setActiveKey(plan.licenseKey)}
                    className={cn(
                      'block w-full cursor-pointer border-l-2 px-8 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-magic-bright focus-visible:ring-inset',
                      plan.licenseKey === activeKey
                        ? 'border-magic-bright bg-magic-bright/10'
                        : 'border-transparent hover:bg-tabs1',
                    )}
                  >
                    <span className="block text-[13px] font-semibold text-fg">
                      {plan.type}
                    </span>
                    <span className="mt-1 block truncate font-mono text-[11px] text-fg-muted">
                      {plan.licenseKey}
                    </span>
                    <span className="mt-1 block text-[11px] text-fg-muted">
                      {used}
                      {plan.maxUsers ? ` / ${plan.maxUsers}` : ''} seat
                      {used === 1 ? '' : 's'}
                    </span>
                  </button>
                )
              })}
            </div>
          </aside>

          <section className="flex-1 px-8 py-8">
            {activePlan && (
              <>
                <div className="flex items-center gap-3">
                  <h2 className="text-lg font-semibold">{activePlan.type}</h2>
                  <button
                    type="button"
                    onClick={() => copyKey(activePlan.licenseKey)}
                    className="flex cursor-pointer items-center gap-1.5 rounded-md bg-tabs1 px-2.5 py-1 font-mono text-[11px] text-fg-muted transition-colors hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
                  >
                    {activePlan.licenseKey}
                    {copied === activePlan.licenseKey ? (
                      <Check size={12} />
                    ) : (
                      <Copy size={12} />
                    )}
                  </button>
                </div>

                <form onSubmit={addSeat} className="mt-6 flex max-w-md gap-2">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="teammate@company.com"
                    aria-label="Email to add"
                    className="h-10 flex-1 rounded-lg border border-line bg-search px-3 text-sm text-fg outline-none placeholder:text-fg-muted focus-visible:border-magic-bright"
                  />
                  <Button variant="gradient" type="submit" disabled={busy}>
                    {busy ? <Spinner size={14} /> : <Plus />}
                    Add seat
                  </Button>
                </form>

                {error && <p className="mt-3 text-[13px] text-danger">{error}</p>}

                <div className="mt-8 overflow-hidden rounded-xl border border-line">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-tabs1 text-[12px] text-fg-muted">
                      <tr>
                        <th className="px-4 py-2.5 font-medium">Email</th>
                        <th className="px-4 py-2.5 font-medium">Plan</th>
                        <th className="w-16 px-4 py-2.5" />
                      </tr>
                    </thead>
                    <tbody>
                      {seats.length === 0 && (
                        <tr>
                          <td
                            colSpan={3}
                            className="px-4 py-10 text-center text-[13px] text-fg-muted"
                          >
                            No seats assigned yet.
                          </td>
                        </tr>
                      )}
                      {seats.map((seat) => (
                        <tr key={seat.email} className="border-t border-line">
                          <td className="px-4 py-3">{seat.email}</td>
                          <td className="px-4 py-3 text-fg-muted">
                            {seat.plan || activePlan.type}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() => removeSeat(seat.email)}
                              disabled={busy}
                              aria-label={`Remove ${seat.email}`}
                              className="grid size-8 cursor-pointer place-items-center rounded-md text-fg-muted transition-colors hover:bg-tabs2 hover:text-danger disabled:opacity-40 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </div>
  )
}
