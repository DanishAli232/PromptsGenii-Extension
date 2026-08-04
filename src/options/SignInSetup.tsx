import { useEffect, useState } from 'react'
import { Check, Copy, ExternalLink } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { rpc } from '@/lib/rpc'
import type { AuthSetup } from '@/background/auth'

function CopyRow({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)

  return (
    <div className="mt-3">
      <div className="text-[10px] font-medium text-fg-muted">{label}</div>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(value)
          setCopied(true)
          window.setTimeout(() => setCopied(false), 1400)
        }}
        className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-md border border-line bg-search px-2.5 py-2 text-left transition-colors hover:border-magic outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-fg">
          {value}
        </code>
        {copied ? (
          <Check size={13} className="shrink-0 text-success" />
        ) : (
          <Copy size={13} className="shrink-0 text-fg-muted" />
        )}
      </button>
    </div>
  )
}

/**
 * Surfaces the two values Google's console asks for, so they can be copied
 * rather than reconstructed by hand.
 */
export function SignInSetup() {
  const [setup, setSetup] = useState<AuthSetup | null>(null)

  useEffect(() => {
    void rpc('auth.setup')
      .then(setSetup)
      .catch(() => setSetup(null))
  }, [])

  if (!setup) return null

  const configured = setup.method !== null

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle>Google sign-in</CardTitle>
        <CardDescription>
          {configured
            ? `Configured via the ${
                setup.method === 'extension'
                  ? 'Chrome Extension OAuth client'
                  : 'Web application OAuth client'
              }.`
            : 'Not configured yet. Create one OAuth client in Google Cloud Console for project promptcreator360, then rebuild.'}
        </CardDescription>
      </CardHeader>

      <CardContent>
        {!configured && (
          <>
            <p className="text-xs leading-relaxed text-fg-subtle">
              <strong className="text-fg">Option A — Chrome Extension client.</strong>{' '}
              Create it with the Application ID below, then add its ID to the
              manifest’s <code className="text-magic">oauth2.client_id</code>.
            </p>
            <CopyRow label="Application ID (extension ID)" value={setup.extensionId} />

            <p className="mt-5 text-xs leading-relaxed text-fg-subtle">
              <strong className="text-fg">Option B — Web application client.</strong>{' '}
              Reuse the one Firebase already created: add the redirect URI below to
              it, then put its client ID in{' '}
              <code className="text-magic">GOOGLE_WEB_CLIENT_ID</code> in
              src/lib/config.ts.
            </p>
            <CopyRow label="Authorized redirect URI" value={setup.redirectUri} />

            <a
              href="https://console.cloud.google.com/apis/credentials?project=promptcreator360"
              target="_blank"
              rel="noreferrer noopener"
              className="mt-4 flex items-center gap-1.5 text-xs text-magic transition-colors hover:underline"
            >
              Open Google Cloud credentials
              <ExternalLink size={11} />
            </a>
          </>
        )}

        {configured && (
          <>
            <CopyRow label="Extension ID" value={setup.extensionId} />
            <CopyRow label="Redirect URI" value={setup.redirectUri} />
          </>
        )}
      </CardContent>
    </Card>
  )
}
