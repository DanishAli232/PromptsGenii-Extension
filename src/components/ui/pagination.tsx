import { ArrowLeft, ArrowRight } from 'lucide-react'

/**
 * v1's compact pager: "← Page 1 of 34 →". Replaces the three(!) pagination
 * packages v1 bundled simultaneously — react-paginate, react-js-pagination
 * and react-paginate-in-peace.
 *
 * `page` is 1-based, matching the API's `skip`.
 */
export function Pagination({
  page,
  pageCount,
  onChange,
}: {
  page: number
  pageCount: number
  onChange: (page: number) => void
}) {
  if (pageCount <= 1) return null

  const go = (to: number) => () => onChange(Math.min(pageCount, Math.max(1, to)))

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center gap-2 rounded-lg bg-tabs1/60 p-1"
    >
      <button
        type="button"
        onClick={go(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
        className="grid size-9 cursor-pointer place-items-center rounded-md bg-white text-black transition-opacity hover:opacity-80 disabled:pointer-events-none disabled:opacity-30 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
      >
        <ArrowLeft size={16} />
      </button>

      <span className="px-1 text-[14px] text-fg-subtle">
        Page <span className="font-semibold text-fg">{page}</span> of{' '}
        <span className="font-semibold text-fg">{pageCount}</span>
      </span>

      <button
        type="button"
        onClick={go(page + 1)}
        disabled={page >= pageCount}
        aria-label="Next page"
        className="grid size-9 cursor-pointer place-items-center rounded-md bg-white text-black transition-opacity hover:opacity-80 disabled:pointer-events-none disabled:opacity-30 outline-none focus-visible:ring-2 focus-visible:ring-magic-bright"
      >
        <ArrowRight size={16} />
      </button>
    </nav>
  )
}
