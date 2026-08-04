import { cn } from '@/lib/utils'

export type SidebarTab = 'filters' | 'bookmarks' | 'templates' | 'history' | 'params'

/** v1's order and 25%-each widths. */
export const MAIN_TABS: { id: SidebarTab; label: string }[] = [
  { id: 'filters', label: 'Filters' },
  { id: 'bookmarks', label: 'Bookmarks' },
  { id: 'templates', label: 'Templates' },
  { id: 'history', label: 'History' },
]

export function TabBar({
  active,
  onChange,
  tabs = MAIN_TABS,
}: {
  active: SidebarTab
  onChange: (tab: SidebarTab) => void
  tabs?: { id: SidebarTab; label: string }[]
}) {
  return (
    <div role="tablist" className="flex flex-wrap">
      {tabs.map((tab, i) => (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            // v1: .selectableTabs — 12px medium, 0.6px tracking, centred,
            // rgb(153 147 147); 5px radius only on the outer corners.
            'w-1/4 cursor-pointer px-2 py-[5px] text-center text-[12px] font-medium tracking-[0.6px] transition-colors',
            'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
            i === 0 && 'rounded-l-[5px]',
            i === tabs.length - 1 && 'rounded-r-[5px]',
            i < tabs.length - 1 && 'border-r border-[#2B2D3B]',
            active === tab.id
              ? 'bg-[rgb(56,58,102)] text-[rgb(153,147,147)]'
              : 'bg-tabs1 text-[rgb(153,147,147)] hover:bg-[rgb(56,58,102)]',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}
