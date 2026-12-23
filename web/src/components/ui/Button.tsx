import type { ComponentProps } from 'react'

const looks = {
  primary: 'bg-action text-action-ink hover:bg-action-hover',
  quiet: 'border border-line bg-card text-ink hover:border-muted',
  danger: 'bg-danger text-white hover:opacity-90',
}

export function buttonLook(look: keyof typeof looks = 'quiet') {
  return `inline-flex items-center justify-center gap-2 rounded-md px-4 py-2 text-sm font-semibold transition-colors disabled:opacity-50 ${looks[look]}`
}

interface Props extends ComponentProps<'button'> {
  look?: keyof typeof looks
}

export function Button({ look, className = '', type = 'button', ...props }: Props) {
  return <button type={type} className={`${buttonLook(look)} ${className}`} {...props} />
}
