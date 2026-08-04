import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search, Settings, X } from 'lucide-react'
import { PromptCard } from './PromptCard'
import { PromptDetail } from './PromptDetail'
import { LicenseManager } from './LicenseManager'
import { Pagination } from '@/components/ui/pagination'
import { Spinner } from '@/components/ui/spinner'
import { rpc } from '@/lib/rpc'
import { cn } from '@/lib/utils'
import type { MagazineRecord, PromptRecord } from '@/lib/api-types'

type LibraryTab = 'prompts' | 'magazines' | 'saved'

const TABS: { id: LibraryTab; label: string }[] = [
  { id: 'prompts', label: 'Prompts Library' },
  { id: 'magazines', label: 'Magazines' },
  { id: 'saved', label: 'Saved' },
]

const SAVED_KEY = 'savedPrompts'

/**
 * The new tab takeover — v1's ChromePage.
 *
 * v1 shipped Templates and Saved Items tabs commented out; Saved is restored
 * here because the save button on every card had nowhere to lead.
 */
export function NewTab() {
  // v1 opened license management via `?license=true` on the same page.
  const [licenseMode] = useState(
    () => new URLSearchParams(location.search).get('license') === 'true',
  )

  const [tab, setTab] = useState<LibraryTab>('prompts')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')

  const [prompts, setPrompts] = useState<PromptRecord[]>([])
  const [pageCount, setPageCount] = useState(1)
  const [page, setPage] = useState(0)
  const [magazines, setMagazines] = useState<MagazineRecord[]>([])
  const [saved, setSaved] = useState<PromptRecord[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [detail, setDetail] = useState<PromptRecord | null>(null)

  useEffect(() => {
    void chrome.storage.local.get(SAVED_KEY).then((raw) => {
      const stored = raw[SAVED_KEY]
      if (Array.isArray(stored)) setSaved(stored as PromptRecord[])
    })
  }, [])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      if (tab === 'magazines') {
        setMagazines(await rpc('magazines.list'))
      } else if (tab === 'prompts') {
        if (query) {
          setPrompts(await rpc('prompts.search', { query }))
          setPageCount(1)
        } else {
          const data = await rpc('prompts.list', { page, type: 'all' })
          setPrompts(data.prompts ?? [])
          setPageCount(Math.max(1, data.promptscounts ?? 1))
        }
      }
    } catch {
      setError('Could not load the library. Check your connection and try again.')
    } finally {
      setLoading(false)
    }
  }, [tab, page, query])

  useEffect(() => {
    if (tab === 'saved') {
      setLoading(false)
      return
    }
    void load()
  }, [load, tab])

  const savedIds = useMemo(
    () => new Set(saved.map((s) => s._id ?? s.url ?? '')),
    [saved],
  )

  const toggleSave = useCallback((record: PromptRecord) => {
    setSaved((current) => {
      const id = record._id ?? record.url ?? ''
      const exists = current.some((s) => (s._id ?? s.url ?? '') === id)
      const next = exists
        ? current.filter((s) => (s._id ?? s.url ?? '') !== id)
        : [record, ...current]
      void chrome.storage.local.set({ [SAVED_KEY]: next })
      return next
    })
  }, [])

  if (licenseMode) return <LicenseManager />

  const visible = tab === 'saved' ? saved : prompts

  return (
    <main className="min-h-screen">
      <header className="mx-auto flex max-w-6xl flex-col items-center px-8 pt-8">
        <img
          src="/brand/wordmark.png"
          alt="PromptsGenii"
          className="h-10 w-auto object-contain"
        />

        <form
          className="relative mt-6 w-full max-w-[375px]"
          onSubmit={(e) => {
            e.preventDefault()
            setPage(0)
            setQuery(search.trim())
          }}
        >
          <Search
            size={17}
            className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-fg-muted"
          />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompts…"
            aria-label="Search prompts"
            className="h-[45px] w-full rounded-[10px] border border-transparent bg-[rgb(33_35_48_/_54%)] pr-10 pl-11 text-[15px] text-fg outline-none placeholder:text-fg-muted focus-visible:border-magic-bright"
          />
          {search && (
            <button
              type="button"
              onClick={() => {
                setSearch('')
                setQuery('')
                setPage(0)
              }}
              aria-label="Clear search"
              className="absolute top-1/2 right-3 grid size-6 -translate-y-1/2 cursor-pointer place-items-center rounded text-fg-muted transition-colors hover:text-fg"
            >
              <X size={15} />
            </button>
          )}
        </form>

        <nav className="mt-7 flex gap-12">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id)
                setPage(0)
              }}
              className={cn(
                'cursor-pointer border-b pb-1 text-[15px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-magic-bright',
                tab === t.id
                  ? 'border-magic-bright text-magic-bright'
                  : 'border-transparent text-fg hover:text-magic-bright',
              )}
            >
              {t.label}
              {t.id === 'saved' && saved.length > 0 && (
                <span className="ml-1.5 text-[11px] text-fg-muted">{saved.length}</span>
              )}
            </button>
          ))}
        </nav>

        <button
          type="button"
          onClick={() => void rpc('ui.openOptions')}
          aria-label="Settings"
          title="Settings"
          className="absolute top-8 right-8 grid size-9 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-tabs1 hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
        >
          <Settings size={17} />
        </button>
      </header>

      <div className="mx-auto max-w-6xl px-8 pt-8">
        {loading && (
          <div className="flex justify-center py-24">
            <Spinner size={26} />
          </div>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center gap-3 py-24">
            <p className="text-sm text-fg-muted">{error}</p>
            <button
              type="button"
              onClick={() => void load()}
              className="cursor-pointer rounded-lg bg-tabs2 px-4 py-2 text-sm transition-colors hover:bg-texttabs"
            >
              Try again
            </button>
          </div>
        )}

        {!loading && !error && tab === 'magazines' && (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4">
            {magazines.map((m, i) => (
              <article
                key={m._id ?? i}
                className="overflow-hidden rounded-xl border border-line bg-tabs1"
              >
                {m.images?.[0] && (
                  <img src={m.images[0]} alt="" loading="lazy" className="w-full object-cover" />
                )}
                <h3 className="truncate px-3 py-2 text-[13px]">{m.title}</h3>
              </article>
            ))}
            {magazines.length === 0 && (
              <p className="col-span-full py-24 text-center text-sm text-fg-muted">
                No magazines yet.
              </p>
            )}
          </div>
        )}

        {!loading && !error && tab !== 'magazines' && (
          <>
            {visible.length === 0 ? (
              <p className="py-24 text-center text-sm text-fg-muted">
                {tab === 'saved'
                  ? 'Prompts you save show up here.'
                  : query
                    ? `Nothing matches “${query}”.`
                    : 'No prompts yet.'}
              </p>
            ) : (
              <div className="columns-2 gap-3 md:columns-3 lg:columns-4">
                {visible.map((record, i) => (
                  <PromptCard
                    key={record._id ?? `${record.url}-${i}`}
                    record={record}
                    saved={savedIds.has(record._id ?? record.url ?? '')}
                    onOpen={() => setDetail(record)}
                    onToggleSave={() => toggleSave(record)}
                  />
                ))}
              </div>
            )}

            {tab === 'prompts' && !query && (
              <Pagination page={page} pageCount={pageCount} onChange={setPage} />
            )}
          </>
        )}
      </div>

      {detail && <PromptDetail record={detail} onClose={() => setDetail(null)} />}
    </main>
  )
}
