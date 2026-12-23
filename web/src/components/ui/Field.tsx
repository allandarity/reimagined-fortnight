import type { ComponentProps, ReactNode } from 'react'

const control =
  'h-10 rounded-md border border-line bg-card px-3 text-base text-ink placeholder:text-muted focus-visible:border-accent sm:text-sm'

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium">
      {label}
      {children}
    </label>
  )
}

export const Input = ({ className = '', ...props }: ComponentProps<'input'>) => (
  <input className={`${control} ${className}`} {...props} />
)

export const Select = ({ className = '', ...props }: ComponentProps<'select'>) => (
  <select className={`${control} ${className}`} {...props} />
)
