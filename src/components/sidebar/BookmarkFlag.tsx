import { cn } from '@/lib/utils'

/**
 * The pink ribbon bookmark v1 used on template cards — amber once saved,
 * matching the star treatment on filter tiles.
 */
export function BookmarkFlag({
  active,
  size = 20,
}: {
  active: boolean
  size?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      aria-hidden
      className={cn(
        'drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)] transition-colors',
        active ? 'text-[#FFC107]' : 'text-[#e91e63e0]',
      )}
      fill="currentColor"
    >
      <path d="M3 2.5A1.5 1.5 0 0 1 4.5 1h7A1.5 1.5 0 0 1 13 2.5v12.05a.5.5 0 0 1-.777.416L8 12.101l-4.223 2.865A.5.5 0 0 1 3 14.55z" />
    </svg>
  )
}
