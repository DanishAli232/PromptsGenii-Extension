import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-primary disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer select-none',
  {
    variants: {
      variant: {
        default: 'bg-magic text-white hover:bg-magic/85',
        gradient:
          'text-white shadow-[0_4px_14px_-4px_rgba(120,86,217,0.7)] hover:brightness-110 bg-[image:var(--pg-gradient)]',
        secondary: 'bg-tabs2 text-fg hover:bg-texttabs',
        outline: 'border border-line bg-transparent text-fg hover:bg-tabs2',
        ghost: 'text-fg-subtle hover:bg-tabs2 hover:text-fg',
        destructive: 'bg-danger text-white hover:bg-danger/85',
        link: 'text-magic underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2 text-sm',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-11 rounded-lg px-6 text-sm',
        icon: 'h-9 w-9',
        'icon-sm': 'h-7 w-7 rounded-md',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  },
)

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
  VariantProps<typeof buttonVariants> { }

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, type = 'button', ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  ),
)
Button.displayName = 'Button'

export { buttonVariants }
import { type ButtonHTMLAttributes, forwardRef } from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'default' | 'outline' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'lg'
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'default', size = 'md', ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          // Base
          'inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-medium transition-colors',
          'outline-none focus-visible:ring-2 focus-visible:ring-ring',
          'disabled:pointer-events-none disabled:opacity-50',
          // Variants
          variant === 'default' && 'bg-magic text-white hover:bg-magic/85',
          variant === 'outline' &&
          'border border-line bg-transparent text-fg hover:bg-tabs1',
          variant === 'ghost' && 'text-fg-muted hover:bg-tabs1 hover:text-fg',
          variant === 'danger' && 'bg-danger text-white hover:bg-danger/85',
          // Sizes
          size === 'sm' && 'h-8 px-3 text-[13px]',
          size === 'md' && 'h-10 px-4 text-[14px]',
          size === 'lg' && 'h-12 px-6 text-[15px]',
          className,
        )}
        {...props}
      />
    )
  },
)
Button.displayName = 'Button'
