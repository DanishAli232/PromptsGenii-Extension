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

      <div className="relative mx-auto max-w-[340px]">

        

        <div className="rounded-2xl border border-white/10 bg-tabs2/50 p-6 backdrop-blur-xl shadow-[0_0_40px_-12px_rgba(120,86,217,0.45)]">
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
              <div className="mb-1 w-full">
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

          {googleConfigured && mode !== 'reset' && (
            <>
              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-white/10" />
                <span className="text-[10px] tracking-wide text-textcolor uppercase">
                  Or connect with
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              <button
                type="button"
                onClick={onGoogle}
                disabled={busy}
                className="flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/10 bg-white/[0.04] text-[13px] font-medium text-fg backdrop-blur-sm transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-60 outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <svg width="16" height="16" viewBox="0 0 48 48" aria-hidden>
                  <path
                    fill="#4285F4"
                    d="M45.1 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h11.8c-.5 2.7-2 5-4.4 6.6v5.5h7.1c4.1-3.8 6.6-9.4 6.6-16.1"
                  />
                  <path
                    fill="#34A853"
                    d="M24 46c5.9 0 10.9-2 14.5-5.4l-7.1-5.5c-2 1.3-4.5 2.1-7.4 2.1-5.7 0-10.5-3.8-12.2-9H4.5v5.7C8.1 41.1 15.4 46 24 46"
                  />
                  <path
                    fill="#FBBC05"
                    d="M11.8 28.2c-.4-1.3-.7-2.7-.7-4.2s.3-2.9.7-4.2v-5.7H4.5C3 17.1 2.1 20.4 2.1 24s.9 6.9 2.4 9.9z"
                  />
                  <path
                    fill="#EA4335"
                    d="M24 10.8c3.2 0 6.1 1.1 8.4 3.3l6.3-6.3C34.9 4.2 29.9 2 24 2 15.4 2 8.1 6.9 4.5 14.1l7.3 5.7c1.7-5.2 6.5-9 12.2-9"
                  />
                </svg>
                Continue with Google
              </button>
            </>
          )}
        </div>

        <div className="mt-5 flex flex-col items-center gap-2 text-[12px]">
          {mode === 'signIn' && (
            <button
              type="button"
              onClick={() => setMode('signUp')}
              className="cursor-pointer text-textcolor transition-colors hover:text-magic-bright"
            >
              Don't have an account?{' '}
              <span className="font-medium text-magic-bright">Sign up</span>
            </button>
          )}
          {mode === 'signUp' && (
            <button
              type="button"
              onClick={() => setMode('signIn')}
              className="cursor-pointer text-textcolor transition-colors hover:text-magic-bright"
            >
              Already have an account?{' '}
              <span className="font-medium text-magic-bright">Log in</span>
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
  )
}