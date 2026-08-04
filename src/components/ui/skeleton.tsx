import type { CSSProperties } from 'react'
import { cn } from '@/lib/utils'

/**
 * A shimmering placeholder. Skeletons that match the shape of the incoming
 * content keep the layout from jumping when it lands, which a centred spinner
 * cannot do.
 */
export function Skeleton({
  className,
  style,
}: {
  className?: string
  style?: CSSProperties
}) {
  return (
    <div
      aria-hidden
      style={style}
      className={cn(
        'animate-[pg-pulse_1.4s_ease-in-out_infinite] rounded-md bg-tabs2',
        className,
      )}
    />
  )
}

/** Grid of image tiles — the prompt library and magazine covers. */
export function TileGridSkeleton({
  count = 10,
  className,
  tileClassName,
}: {
  count?: number
  className?: string
  tileClassName?: string
}) {
  return (
    <div
      className={cn(
        'grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
        className,
      )}
    >
      {Array.from({ length: count }, (_, i) => (
        <Skeleton
          key={i}
          className={cn('aspect-square w-full rounded-xl', tileClassName)}
          // Stagger so the grid pulses as a wave rather than in lockstep.
          style={{ animationDelay: `${(i % 5) * 90}ms` }}
        />
      ))}
    </div>
  )
}

/** Word-cloud placeholder: a few pills of varying width. */
export function TagCloudSkeleton() {
  const widths = [64, 96, 78, 120, 56, 88, 104, 70, 132, 60, 92, 76]
  return (
    <div className="mx-auto flex w-[70%] flex-wrap items-center justify-center gap-x-4 gap-y-3 py-6">
      {widths.map((w, i) => (
        <Skeleton key={i} className="h-5 rounded" style={{ width: w }} />
      ))}
    </div>
  )
}
