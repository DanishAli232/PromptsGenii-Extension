import { cn } from '@/lib/utils'

/** Replaces v1's react-spinners ClipLoader — one element, no dependency. */
export function Spinner({
  size = 16,
  className,
}: {
  size?: number
  className?: string
}) {
  return (
    <span
      role="status"
      aria-label="Loading"
      style={{ width: size, height: size, borderWidth: Math.max(2, size / 8) }}
      className={cn(
        'inline-block shrink-0 animate-[pg-spin_700ms_linear_infinite] rounded-full border-solid border-current border-r-transparent align-[-0.125em]',
        className,
      )}
    />
  )
}
