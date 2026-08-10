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
    <div
      role="tablist"
      className="flex flex-wrap gap-0.5 rounded-[10px] border border-white/10 bg-white/[0.04] p-1 backdrop-blur-sm"
    >
      {tabs.map((tab) => (
        <button
          key={tab.id}
          role="tab"
          type="button"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'flex-1 cursor-pointer rounded-[8px] px-2 py-[6px] text-center text-[11px] font-semibold tracking-[0.3px] transition-all',
            'outline-none focus-visible:ring-2 focus-visible:ring-ring',
            active === tab.id
              ? 'bg-[image:var(--pg-gradient)] text-white shadow-[0_0_12px_-2px_rgba(120,86,217,0.7)]'
              : 'text-textcolor hover:bg-white/5 hover:text-fg',
          )}
        >
          {tab.label}
        </button>
      ))}
    </div>
  )
}