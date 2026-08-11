import { useCallback, useEffect, useMemo, useReducer, useState } from 'react'
import { searchSvg } from '@/components/icons/v1'
import { SidebarHeader } from './SidebarHeader'
import { TabBar, MAIN_TABS, type SidebarTab } from './TabBar'
import { CatalogGrid } from './CatalogGrid'
import { TemplateGrid, stripFlags } from './TemplateGrid'
import { HistoryTab } from './HistoryTab'
import { ParamsTab } from './ParamsTab'
import { ApiKeysScreen } from './ApiKeysScreen'
import { AuthScreen } from './AuthScreen'
import { PromptComposer } from './PromptComposer'
import { Spinner } from '@/components/ui/spinner'
import { rpc, RpcError } from '@/lib/rpc'
import {
  EMPTY_VALUES,
  buildPrompt,
  promptReducer,
  type PromptParams,
} from '@/lib/prompt-model'
import { getDefaultProvider, getProviderKey } from '@/lib/providers'
import { ANONYMOUS, type Account } from '@/lib/session'
import type { CatalogGroup, CatalogItem, TemplateGroup } from '@/lib/catalog-types'
import type { BookmarkGroup } from '@/background/firestore'
import type { HistoryEntry } from '@/lib/api-types'
import type { Settings, Side } from '@/lib/types'

type Screen = 'main' | 'apiKeys'

interface SidebarProps {
  settings: Settings
  onSideChange: (side: Side) => void
  onToggleFab: () => void
  /** A prompt produced elsewhere (the Custom box) to drop into the composer. */
  injectedPrompt?: string
  /** Increments when another surface asks to show the API-key screen. */
  openApiKeysSignal?: number
}

export function Sidebar({
  settings,
  onSideChange,
  onToggleFab,
  injectedPrompt,
  openApiKeysSignal,
}: SidebarProps) {
  const [screen, setScreen] = useState<Screen>('main')
  const [tab, setTab] = useState<SidebarTab>('filters')
  const [search, setSearch] = useState('')

  const [account, setAccount] = useState<Account>(ANONYMOUS)
  const [googleConfigured, setGoogleConfigured] = useState(false)
  const [authLoading, setAuthLoading] = useState(true)
  const [signingIn, setSigningIn] = useState(false)
  const [loggingOut, setLoggingOut] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [authNotice, setAuthNotice] = useState<string | null>(null)

  const [values, dispatch] = useReducer(promptReducer, EMPTY_VALUES)
  const [manualPrompt, setManualPrompt] = useState<string | null>(null)

  const [filters, setFilters] = useState<CatalogGroup[]>([])
  const [templates, setTemplates] = useState<TemplateGroup[]>([])
  const [catalogLoading, setCatalogLoading] = useState(true)
  const [catalogError, setCatalogError] = useState<string | null>(null)

  const [bookmarkGroups, setBookmarkGroups] = useState<BookmarkGroup[]>([])
  const [history, setHistory] = useState<HistoryEntry[]>([])
  const [hasKey, setHasKey] = useState(false)
  const [enhancing, setEnhancing] = useState(false)
  const [aiError, setAiError] = useState<string | null>(null)

  // ── Session ──────────────────────────────────────────────────────────────
  const refreshAccount = useCallback(async () => {
    try {
      const { googleConfigured, ...acct } = await rpc('auth.state')
      setAccount(acct)
      setGoogleConfigured(googleConfigured)
    } catch {
      setAccount(ANONYMOUS)
    } finally {
      setAuthLoading(false)
    }
  }, [])

  useEffect(() => {
    void refreshAccount()
  }, [refreshAccount])

  // ── Catalogue ────────────────────────────────────────────────────────────
  const loadCatalog = useCallback(async () => {
    setCatalogLoading(true)
    setCatalogError(null)
    try {
      const [f, t] = await Promise.all([
        rpc('catalog.filters'),
        rpc('catalog.templates'),
      ])
      setFilters(f)
      setTemplates(t)
    } catch (err) {
      setCatalogError(
        err instanceof RpcError
          ? 'Could not reach PromptsGenii. Check your connection.'
          : 'Something went wrong loading the library.',
      )
    } finally {
      setCatalogLoading(false)
    }
  }, [])

  useEffect(() => {
    if (account.session) void loadCatalog()
  }, [account.session, loadCatalog])

  // ── Bookmarks, history, provider key ─────────────────────────────────────
  useEffect(() => {
    if (!account.session) return
    void rpc('bookmarks.list')
      .then(setBookmarkGroups)
      .catch(() => setBookmarkGroups([]))
  }, [account.session])

  // Refetched whenever the History tab is opened, not just once on sign-in —
  // the Custom box and other surfaces write entries too, so a cached list
  // goes stale.
  useEffect(() => {
    if (!account.session || tab !== 'history') return
    void rpc('history.list')
      .then(setHistory)
      .catch(() => setHistory([]))
  }, [account.session, tab])

  useEffect(() => {
    void (async () => {
      const provider = await getDefaultProvider()
      setHasKey(Boolean(await getProviderKey(provider)))
    })()
  }, [screen])

  useEffect(() => {
    if (injectedPrompt) setManualPrompt(injectedPrompt)
  }, [injectedPrompt])

  useEffect(() => {
    if (openApiKeysSignal) setScreen('apiKeys')
  }, [openApiKeysSignal])

  // ── Derived ──────────────────────────────────────────────────────────────
  const composed = useMemo(() => buildPrompt(values), [values])
  // Typing in the box detaches it from the builder until something is picked.
  const prompt = manualPrompt ?? composed
  useEffect(() => setManualPrompt(null), [values])

  // Manual edits to the textarea can delete a selected filter's own text.
  // When that happens, the catalog card for that filter should un-highlight
  // — otherwise it stays "selected" even though its text is gone from the
  // prompt. We diff the new text against every currently-selected filter and
  // deselect any whose text no longer appears.
  const handlePromptChange = useCallback(
    (text: string) => {
      setManualPrompt(text)
      values.filters.forEach((filter) => {
        if (!text.includes(filter.text)) {
          dispatch({ type: 'toggleFilter', filter })
        }
      })
    },
    [values.filters],
  )

  // Bookmarks are stored per user in Firestore, grouped by the category the
  // item came from — v1's { maintitle, data: [...] } shape.
  const toggleBookmark = useCallback(
    (maintitle: string, item: CatalogItem, type: 'filters' | 'templates') => {
      setBookmarkGroups((current) => {
        const idx = current.findIndex((g) => g.maintitle === maintitle)
        if (idx === -1) return [...current, { maintitle, data: [item] }]
        const group = current[idx]
        const exists = group.data.some((d) => d.title === item.title)
        const data = exists
          ? group.data.filter((d) => d.title !== item.title)
          : [...group.data, item]
        return data.length
          ? current.map((g, i) => (i === idx ? { ...g, data } : g))
          : current.filter((_, i) => i !== idx)
      })
      void rpc('bookmarks.toggle', { maintitle, item, type })
        .then(setBookmarkGroups)
        .catch(() => {
          /* optimistic update stands; a reload resyncs */
        })
    },
    [],
  )

  const bookmarkedTitles = useMemo(
    () => bookmarkGroups.flatMap((g) => g.data.map((d) => d.title)),
    [bookmarkGroups],
  )

  const bookmarkedGroups = useMemo<CatalogGroup[]>(
    () =>
      bookmarkGroups
        .filter((g) => g.data.length > 0)
        .map((g) => ({ title: g.maintitle, data: g.data })),
    [bookmarkGroups],
  )

  async function runAuth(work: () => Promise<unknown>, notice?: string) {
    setSigningIn(true)
    setAuthError(null)
    setAuthNotice(null)
    try {
      await work()
      if (notice) setAuthNotice(notice)
      else await refreshAccount()
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.')
    } finally {
      setSigningIn(false)
    }
  }

  const signIn = (email: string, password: string) =>
    runAuth(() => rpc('auth.signIn', { email, password }))

  const signUp = (email: string, password: string) =>
    runAuth(() => rpc('auth.signUp', { email, password }))

  const signInGoogle = () => runAuth(() => rpc('auth.signInWithGoogle'))

  const resetPassword = (email: string) =>
    runAuth(
      () => rpc('auth.resetPassword', { email }),
      'Check your inbox for a reset link.',
    )

  async function signOut() {
    setLoggingOut(true)
    try {
      await rpc('auth.signOut')
    } finally {
      setLoggingOut(false)
      setAccount(ANONYMOUS)
      setHistory([])
    }
  }

  async function enhance() {
    if (!prompt) return
    setEnhancing(true)
    setAiError(null)
    try {
      const { prompt: improved } = await rpc('ai.enhance', { prompt })
      setManualPrompt(improved)
      commitHistory(improved)
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Could not reach the provider.')
    } finally {
      setEnhancing(false)
    }
  }

  function commitHistory(text: string) {
    if (!text || !account.session) return
    const entry: HistoryEntry = { prompt: text, time: new Date().toISOString() }
    setHistory((h) => [entry, ...h])
    void rpc('history.add', { entry })
      .then(setHistory)
      .catch(() => {
        /* history is best-effort; the optimistic entry stands */
      })
  }

  const header = (
    <SidebarHeader
      side={settings.side}
      fabVisible={settings.fabVisible}
      signedIn={Boolean(account.session)}
      showLicenseManagement={account.paid && !account.licensed}
      loggingOut={loggingOut}
      onToggleSide={() => onSideChange(settings.side === 'right' ? 'left' : 'right')}
      onToggleFab={onToggleFab}
      onOpenApiKeys={() => setScreen('apiKeys')}
      onOpenLibrary={() => void rpc('ui.openLibrary')}
      onOpenLicenseManagement={() => void rpc('ui.openLibrary', { license: true })}
      onLogout={signOut}
    />
  )

  if (authLoading) {
    return (
      <>
        {header}
        <div className="flex flex-1 items-center justify-center">
          <Spinner size={22} />
        </div>
      </>
    )
  }

  if (!account.session) {
    return (
      <>
        {header}
        <AuthScreen
          googleConfigured={googleConfigured}
          busy={signingIn}
          error={authError}
          notice={authNotice}
          onSignIn={(email, password) => void signIn(email, password)}
          onSignUp={(email, password) => void signUp(email, password)}
          onGoogle={() => void signInGoogle()}
          onReset={(email) => void resetPassword(email)}
        />
      </>
    )
  }

  if (screen === 'apiKeys') {
    return (
      <>
        {header}
        <ApiKeysScreen
          email={account.session.email}
          onBack={() => setScreen('main')}
        />
      </>
    )
  }

  return (
    <>
      {header}

      <div className="px-3 pt-2">
        {/* v1: 30px tall, 5px radius, #ffffff12 border, magnifier inset 4px */}
        <div className="relative flex h-[30px] items-center rounded-[5px] border border-white/[0.07] bg-search focus-within:border-[#7269FF]">
          <span className="pointer-events-none absolute top-[28%] left-2 -translate-y-1/2 text-textcolor">
            {searchSvg}
          </span>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
            aria-label="Search the library"
            className="w-full border-0 bg-transparent py-0.5 pr-6 pl-7 text-[11px] font-medium text-[rgb(151,143,143)] outline-none placeholder:text-[rgb(109,111,120)]"
          />
        </div>

        <div className="mt-1.5">
          <TabBar active={tab} onChange={setTab} tabs={MAIN_TABS} />
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-3 py-2">
        {tab === 'filters' && (
          <CatalogGrid
            groups={filters}
            loading={catalogLoading}
            error={catalogError}
            search={search}
            selected={values.filters}
            bookmarks={bookmarkedTitles}
            emptyLabel="No filters available yet."
            onToggle={(item) =>
              dispatch({
                type: 'toggleFilter',
                filter: { text: item.title, weight: '', image: item.image },
              })
            }
            onWeightChange={(text, weight) =>
              dispatch({ type: 'setFilterWeight', text, weight })
            }
            onToggleBookmark={(maintitle, item) =>
              toggleBookmark(maintitle, item, 'filters')
            }
            onRetry={loadCatalog}
          />
        )}

        {tab === 'templates' && (
          <TemplateGrid
            groups={templates}
            loading={catalogLoading}
            error={catalogError}
            search={search}
            selectedTemplate={values.templates}
            bookmarks={bookmarkedTitles}
            onSelect={(item) =>
              dispatch({ type: 'setTemplate', template: stripFlags(item.title) })
            }
            onToggleBookmark={(maintitle, item) =>
              toggleBookmark(maintitle, item, 'templates')
            }
            onRetry={loadCatalog}
          />
        )}

        {tab === 'bookmarks' && (
          <CatalogGrid
            groups={bookmarkedGroups}
            loading={catalogLoading}
            error={catalogError}
            search={search}
            selected={values.filters}
            bookmarks={bookmarkedTitles}
            emptyLabel="Star a filter or template to keep it here."
            onToggle={(item) =>
              dispatch({
                type: 'toggleFilter',
                filter: { text: item.title, weight: '', image: item.image },
              })
            }
            onWeightChange={(text, weight) =>
              dispatch({ type: 'setFilterWeight', text, weight })
            }
            onToggleBookmark={(maintitle, item) =>
              toggleBookmark(
                maintitle,
                item,
                (item.type as 'filters' | 'templates') ?? 'filters',
              )
            }
            onRetry={loadCatalog}
          />
        )}

        {tab === 'history' && (
          <div className="pg-scroll min-h-0 flex-1 overflow-y-auto">
            <HistoryTab
              history={history}
              onApply={(text) => setManualPrompt(text)}
              onRemove={(i) => setHistory((h) => h.filter((_, idx) => idx !== i))}
              onClear={() => {
                setHistory([])
                void rpc('history.clear')
              }}
            />
          </div>
        )}

        {tab === 'params' && (
          <div className="pg-scroll min-h-0 flex-1 overflow-y-auto">
            <ParamsTab
              params={values.params}
              onChange={(key: keyof PromptParams, value) =>
                dispatch({ type: 'setParam', key, value })
              }
            />
          </div>
        )}
      </div>

      {aiError && (
        <div className="mx-3 mb-2 flex items-start gap-2 rounded-md border border-danger/40 bg-danger/10 px-2.5 py-2">
          <p className="flex-1 text-[11px] leading-relaxed text-danger">{aiError}</p>
          <button
            type="button"
            onClick={() => setAiError(null)}
            aria-label="Dismiss"
            className="cursor-pointer text-danger/70 transition-colors hover:text-danger"
          >
            ×
          </button>
        </div>
      )}

      <PromptComposer
        prompt={prompt}
        values={values}
        enhancing={enhancing}
        canEnhance={hasKey}
        onPromptChange={handlePromptChange}
        onParamChange={(key, value) => dispatch({ type: 'setParam', key, value })}
        onNegativeChange={(text) => dispatch({ type: 'setNegative', text })}
        onAddImage={(url) => dispatch({ type: 'addImage', url })}
        onEnhance={() => (hasKey ? void enhance() : setScreen('apiKeys'))}
        onReset={() => {
          dispatch({ type: 'reset' })
          setManualPrompt(null)
        }}
        onCopy={() => commitHistory(prompt)}
      />
    </>
  )
}