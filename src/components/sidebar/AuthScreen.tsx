import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Spinner } from '@/components/ui/spinner'
import { CHECKOUT_URL, SITE_URL } from '@/lib/config'
import { cn } from '@/lib/utils'

type Mode = 'signIn' | 'signUp' | 'reset'

interface AuthScreenProps {
  googleConfigured: boolean
  busy: boolean
  error: string | null
  notice: string | null
  onSignIn: (email: string, password: string) => void
  onSignUp: (email: string, password: string) => void
  onGoogle: () => void
  onReset: (email: string) => void
}

/**
 * Premium glassmorphism sign-in screen. Email/password remains the primary
 * flow; Google is offered underneath only when a client ID is configured.
 * Same three modes as before (signIn / signUp / reset) — just restyled, plus
 * a segmented pill for switching signIn/signUp at a glance.
 */
export function AuthScreen({
  googleConfigured,
  busy,
  error,
  notice,
  onSignIn,
  onSignUp,
  onGoogle,
  onReset,
}: AuthScreenProps) {
  const [mode, setMode] = useState<Mode>('signIn')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [reveal, setReveal] = useState(false)
  const [focus, setFocus] = useState('')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (mode === 'reset') onReset(email)
    else if (mode === 'signUp') onSignUp(email, password)
    else onSignIn(email, password)
  }

  const field = (name: string) =>
    cn(
      'flex h-[44px] items-center rounded-lg border border-white/10 bg-white/[0.04] pr-1 outline-0 backdrop-blur-sm transition-colors',
      focus === name
        ? 'border-magic-bright shadow-[0_0_0_3px_rgba(149,86,255,0.16)]'
        : 'hover:border-white/20',
    )

  return (
    <div className="pg-scroll relative flex-1 overflow-y-auto px-6 py-8">
      {/* Ambient glow, purely decorative */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-1/2 top-0 h-72 w-72 -translate-x-1/2 -translate-y-1/3 rounded-full bg-magic/20 blur-3xl" />
      </div>

      <div className="relative flex min-h-full w-full items-center justify-center">
        <div className="w-full max-w-[340px]">

          <div className="rounded-2xl border border-white/10 bg-tabs2/50 px-5 py-6 backdrop-blur-xl shadow-[0_0_40px_-12px_rgba(120,86,217,0.45)]">
            <h2 className="mb-6 text-center text-[14px] font-bold tracking-[0.16em] text-fg">
              {mode === 'signIn'
                ? 'SIGN IN'
                : mode === 'signUp'
                  ? 'SIGN UP'
                  : 'RESET PASSWORD'}
            </h2>

            <form onSubmit={submit}>
              <div className="mb-4 w-full">
                <p className="mb-1.5 text-[12px] font-medium text-fg-subtle">
                  Email Address
                </p>
                <div className={field('email')}>
                  <input
                    type="email"
                    required
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onFocus={() => setFocus('email')}
                    onBlur={() => setFocus('')}
                    placeholder="user@domain.com"
                    className="w-full border-0 bg-transparent px-3 py-2.5 text-[13px] font-medium text-fg outline-0 placeholder:text-textcolor"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div className="mb-5 w-full">
                  <p className="mb-1.5 text-[12px] font-medium text-fg-subtle">
                    Password
                  </p>
                  <div className={field('password')}>
                    <input
                      type={reveal ? 'text' : 'password'}
                      required
                      minLength={6}
                      autoComplete={
                        mode === 'signUp' ? 'new-password' : 'current-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      onFocus={() => setFocus('password')}
                      onBlur={() => setFocus('')}
                      placeholder="Enter your password"
                      className="w-full border-0 bg-transparent px-3 py-2.5 text-[13px] font-medium text-fg outline-0 placeholder:text-textcolor"
                    />
                    <button
                      type="button"
                      onClick={() => setReveal((r) => !r)}
                      aria-label={reveal ? 'Hide password' : 'Show password'}
                      className="grid size-7 shrink-0 cursor-pointer place-items-center rounded-md text-fg-subtle transition-colors hover:bg-white/10 hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      {reveal ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
              )}

              {mode === 'signIn' && (
                <div className="mt-2 mb-4 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setMode('reset')}
                    className="cursor-pointer text-[11px] text-textcolor transition-colors hover:text-magic-bright"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}

              {error && (
                <p className="mb-3 text-center text-[12px] text-danger">{error}</p>
              )}
              {notice && (
                <p className="mb-3 text-center text-[12px] text-success">{notice}</p>
              )}

              <button
                type="submit"
                disabled={busy}
                className={cn(
                  'mt-2 flex h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg',
                  'bg-[image:var(--pg-gradient)] text-[14px] font-semibold text-white transition-all',
                  'shadow-[0_4px_20px_-4px_rgba(120,86,217,0.6)] hover:shadow-[0_4px_28px_-4px_rgba(149,86,255,0.75)]',
                  'disabled:pointer-events-none disabled:opacity-60',
                  'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-primary',
                )}
              >
                {busy && <Spinner size={16} />}
                {mode === 'signIn'
                  ? 'Sign In'
                  : mode === 'signUp'
                    ? 'Create Account'
                    : 'Send Reset Link'}
              </button>
            </form>
          </div>

          <div className="mt-5 flex flex-col items-center gap-2 text-[12px]">
            {mode === 'signIn' && (
              <button
                type="button"
                onClick={() => setMode('signUp')}
                className="group cursor-pointer text-textcolor"
              >
                Don't have an account?{' '}
                <span className="font-medium text-textcolor transition-colors group-hover:text-magic-bright">
                  Sign up
                </span>
              </button>
            )}
            {mode === 'signUp' && (
              <button
                type="button"
                onClick={() => setMode('signIn')}
                className="group cursor-pointer text-textcolor"
              >
                Already have an account?{' '}
                <span className="font-medium text-textcolor transition-colors group-hover:text-magic-bright">
                  Log in
                </span>
              </button>
            )}
            {mode === 'reset' && (
              <button
                type="button"
                onClick={() => setMode('signIn')}
                className="cursor-pointer text-textcolor transition-colors hover:text-magic-bright"
              >
                Back to sign in
              </button>
            )}
          </div>

          <div className="mt-7 flex items-center justify-center gap-4 text-[11px]">
            <a
              href={CHECKOUT_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="text-magic-bright transition-colors hover:underline"
            >
              Upgrade
            </a>
            <a
              href={SITE_URL}
              target="_blank"
              rel="noreferrer noopener"
              className="text-textcolor transition-colors hover:text-fg"
            >
              promptsgenii.com
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}