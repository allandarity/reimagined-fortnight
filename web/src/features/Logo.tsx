/** A plate, like the icon of the browser tab, but in the colours of the page. */
export const Logo = ({ className }: { className: string }) => (
  <svg aria-hidden viewBox="0 0 32 32" className={`shrink-0 ${className}`}>
    <circle cx={16} cy={16} r={15} fill="currentColor" />
    <circle cx={16} cy={16} r={9.5} fill="none" stroke="var(--ring)" strokeWidth={2} />
    <circle cx={16} cy={16} r={3} fill="var(--ring)" />
  </svg>
)
