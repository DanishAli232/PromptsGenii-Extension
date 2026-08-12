import { useCallback, useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Search, Settings, X } from 'lucide-react'
import { PromptCard } from './PromptCard'
import { TagCloud } from './TagCloud'
import { PromptDetail } from './PromptDetail'
import { LicenseManager } from './LicenseManager'
import { Pagination } from '@/components/ui/pagination'
import {
  TagCloudSkeleton,
  TileGridSkeleton,
} from '@/components/ui/skeleton'
import { rpc } from '@/lib/rpc'
import { cn } from '@/lib/utils'
import { ANONYMOUS, type Account } from '@/lib/session'
import type { MagazineRecord, PromptRecord, TagRecord } from '@/lib/api-types'

type LibraryTab = 'prompts' | 'magazines' | 'saved'

const TABS: { id: LibraryTab; label: string }[] = [
  { id: 'prompts', label: 'Prompts Library' },
  { id: 'magazines', label: 'Magazines' },
  { id: 'saved', label: 'Saved' },
]

/**
 * The new tab takeover — v1's ChromePage.
 *
 * v1 shipped Templates and Saved Items tabs commented out; Saved is restored
 * here because the save button on every card had nowhere to lead.
 *
 * Saved prompts are scoped per signed-in user (`savedPrompts:<userDocId>`)
 * rather than a single flat key — a flat key was previously shared by every
 * account signed in on the same machine, so one person's saved list bled
 * into anyone else who signed in afterward.
 */
export function NewTab() {
  // v1 opened license management via `?license=true` on the same page.
  const [licenseMode] = useState(
    () => new URLSearchParams(location.search).get('license') === 'true',
  )

  const [account, setAccount] = useState<Account>(ANONYMOUS)

  const [tab, setTab] = useState<LibraryTab>('prompts')
  const [search, setSearch] = useState('')
  const [query, setQuery] = useState('')

  const [prompts, setPrompts] = useState<PromptRecord[]>([])
  const [pageCount, setPageCount] = useState(1)
  // 1-based: the API rejects skip: 0.
  const [page, setPage] = useState(1)
  const [magazines, setMagazines] = useState<MagazineRecord[]>([])
  const [tags, setTags] = useState<TagRecord[]>([])
  const [tagsLoading, setTagsLoading] = useState(true)
  const [activeTag, setActiveTag] = useState('')
  const [saved, setSaved] = useState<PromptRecord[]>([])

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [detail, setDetail] = useState<PromptRecord | null>(null)
  const [openMagazine, setOpenMagazine] = useState<MagazineRecord | null>(null)

  // ── Account ──────────────────────────────────────────────────────────────
  useEffect(() => {
    void rpc('auth.state').then(setAccount)
  }, [])

  // One-time cleanup: the old flat 'savedPrompts' key was shared across every
  // account on this machine. Remove it so it can never leak into a scoped
  // key by accident. We don't migrate its contents — there's no reliable way
  // to know which account they actually belonged to.
  useEffect(() => {
    void chrome.storage.local.remove('savedPrompts')
  }, [])

  // ── Saved prompts (scoped per user) ─────────────────────────────────────
  const savedKey = useMemo(
    () => (account.session ? `savedPrompts:${account.session.userDocId}` : null),
    [account.session],
  )

  useEffect(() => {
    if (!savedKey) {
      setSaved([])
      return
    }
    void chrome.storage.local.get(savedKey).then((raw) => {
      const stored = raw[savedKey]
      setSaved(Array.isArray(stored) ? (stored as PromptRecord[]) : [])
    })
  }, [savedKey])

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

  // The tag cloud sits above the grid on the Prompts tab, as in v1.
  useEffect(() => {
    void rpc('tags.list')
      .then(setTags)
      .catch(() => setTags([]))
      .finally(() => setTagsLoading(false))
  }, [])

  const savedIds = useMemo(
    () => new Set(saved.map((s) => s._id ?? s.url ?? '')),
    [saved],
  )

  const toggleSave = useCallback(
    (record: PromptRecord) => {
      if (!savedKey) return
      setSaved((current) => {
        const id = record._id ?? record.url ?? ''
        const exists = current.some((s) => (s._id ?? s.url ?? '') === id)
        const next = exists
          ? current.filter((s) => (s._id ?? s.url ?? '') !== id)
          : [record, ...current]
        void chrome.storage.local.set({ [savedKey]: next })
        return next
      })
    },
    [savedKey],
  )

  if (licenseMode) return <LicenseManager />

  const visible = tab === 'saved' ? saved : prompts

  return (
    <main className="min-h-screen">
      <header className="sticky top-0 z-20 flex items-center justify-between gap-6 border-b border-[#2B2D3B] bg-primary/95 px-8 py-3 backdrop-blur">
        <img
          src="/brand/wordmark.png"
          alt="PromptsGenii"
          className="h-8 w-auto shrink-0 object-contain object-left"
        />

        <nav className="flex gap-12">
          {TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id)
                setPage(1)
                setOpenMagazine(null)
              }}
              className={cn(
                'cursor-pointer border-b pb-1 text-[17px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-magic-bright',
                tab === t.id
                  ? 'border-magic-bright text-magic-bright'
                  : 'border-transparent text-fg hover:text-magic-bright',
              )}
            >
              {t.label}
              {t.id === 'saved' && saved.length > 0 && (
                <span className="ml-1.5 text-[12px] text-fg-muted">{saved.length}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <div className="relative hidden lg:block">
            <Search
              size={15}
              className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-fg-muted"
            />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  setPage(1)
                  setQuery(search.trim())
                }
              }}
              placeholder="Search prompts…"
              aria-label="Search prompts"
              className="h-9 w-[240px] rounded-lg border border-transparent bg-[rgb(33_35_48_/_54%)] pr-8 pl-9 text-[13px] text-fg outline-none placeholder:text-fg-muted focus-visible:border-magic-bright"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setQuery('')
                  setActiveTag('')
                  setPage(1)
                }}
                aria-label="Clear search"
                className="absolute top-1/2 right-2 grid size-5 -translate-y-1/2 cursor-pointer place-items-center rounded text-fg-muted transition-colors hover:text-fg"
              >
                <X size={13} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => void rpc('ui.openOptions')}
            aria-label="Settings"
            title="Settings"
            className="grid size-9 cursor-pointer place-items-center rounded-lg text-fg-muted transition-colors hover:bg-tabs1 hover:text-fg outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
          >
            <Settings size={17} />
          </button>
        </div>
      </header>

      <div className="mx-auto max-w-[1600px] px-8 pt-6">
        {loading && (
          <>
            {tab === 'prompts' && <TagCloudSkeleton />}
            <TileGridSkeleton
              count={tab === 'magazines' ? 12 : 15}
              className={
                tab === 'magazines'
                  ? 'grid-cols-2 md:grid-cols-4 lg:grid-cols-6'
                  : undefined
              }
              tileClassName={tab === 'magazines' ? 'aspect-[3/4]' : undefined}
            />
          </>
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

        {!loading && !error && tab === 'magazines' && !openMagazine && (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4 lg:grid-cols-6">
            {magazines.map((m, i) => (
              <button
                key={m._id ?? i}
                type="button"
                onClick={() => setOpenMagazine(m)}
                className="group cursor-pointer overflow-hidden rounded-xl bg-tabs1 text-left transition-transform hover:-translate-y-1 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
              >
                {m.frontimage && (
                  <img
                    src={m.frontimage}
                    alt=""
                    loading="lazy"
                    className="aspect-[3/4] w-full object-cover"
                  />
                )}
                <h3 className="truncate px-3 pt-2 text-[13px] font-medium">
                  {m.magazinename}
                </h3>
                <p className="px-3 pb-2 text-[11px] text-fg-muted">
                  {m.images?.length ?? 0} prompts
                </p>
              </button>
            ))}
            {magazines.length === 0 && (
              <p className="col-span-full py-24 text-center text-sm text-fg-muted">
                No magazines yet.
              </p>
            )}
          </div>
        )}

        {!loading && !error && tab === 'magazines' && openMagazine && (
          <>
            <div className="mb-5 flex items-center gap-3">
              <button
                type="button"
                onClick={() => setOpenMagazine(null)}
                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-tabs1 px-3 py-2 text-[13px] text-fg-subtle transition-colors hover:bg-tabs2 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
              >
                <ArrowLeft size={14} />
                All magazines
              </button>
              <h2 className="text-[18px] font-semibold">
                {openMagazine.magazinename}
              </h2>
              <span className="text-[13px] text-fg-muted">
                {openMagazine.images?.length ?? 0} prompts
              </span>
            </div>

            <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {(openMagazine.images ?? []).map((record, i) => (
                <PromptCard
                  key={record._id ?? `${record.url}-${i}`}
                  record={record}
                  saved={savedIds.has(record._id ?? record.url ?? '')}
                  onOpen={() => setDetail(record)}
                  onToggleSave={() => toggleSave(record)}
                />
              ))}
            </div>
          </>
        )}

        {tab === 'prompts' && !error && tagsLoading && !loading && <TagCloudSkeleton />}

        {tab === 'prompts' && !error && !tagsLoading && (
          <TagCloud
            tags={tags}
            active={activeTag}
            onSelect={(name) => {
              const next = activeTag === name ? '' : name
              setActiveTag(next)
              setSearch(next)
              setQuery(next)
              setPage(1)
            }}
          />
        )}

        {tab === 'prompts' && !query && !loading && !error && (
          <div className="mb-4 flex justify-end">
            <Pagination page={page} pageCount={pageCount} onChange={setPage} />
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
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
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


          </>
        )}
      </div>

      {detail && <PromptDetail record={detail} onClose={() => setDetail(null)} />}
    </main>
  )
}