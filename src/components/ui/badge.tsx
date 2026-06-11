import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium tracking-wide border',
  {
    variants: {
      variant: {
        default:  'bg-zinc-100 text-zinc-700 border-zinc-200',
        active:   'bg-success-100 text-success-700 border-success-200',
        warning:  'bg-warning-100 text-warning-700 border-warning-200',
        danger:   'bg-danger-100 text-danger-700 border-danger-200',
        info:     'bg-info-100 text-info-700 border-info-200',
        brand:    'bg-brand-100 text-brand-700 border-brand-200',
        archived: 'bg-zinc-50 text-zinc-400 border-zinc-100',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean
}

function Badge({ className, variant, dot, children, ...props }: BadgeProps) {
  const dotColors: Record<string, string> = {
    default:  'bg-zinc-400',
    active:   'bg-success-500',
    warning:  'bg-warning-500',
    danger:   'bg-danger-500',
    info:     'bg-info-500',
    brand:    'bg-brand-500',
    archived: 'bg-zinc-300',
  }

  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props}>
      {dot && (
        <span
          className={cn('h-1.5 w-1.5 rounded-full', dotColors[variant ?? 'default'])}
        />
      )}
      {children}
    </span>
  )
}

export { Badge, badgeVariants }
