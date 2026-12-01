/** A simple night-owl mark, a nod to WGU's mascot without using its logo. */
export function Owl({
  size = 20,
  className
}: {
  size?: number
  className?: string
}): React.JSX.Element {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <path
        d="M4.5 4.2 8 7h8l3.5-2.8V13a7.5 7.5 0 0 1-15 0V4.2Z"
        fill="currentColor"
        fillOpacity={0.18}
        stroke="currentColor"
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
      <circle cx={9} cy={11.5} r={2.6} stroke="currentColor" strokeWidth={1.4} />
      <circle cx={15} cy={11.5} r={2.6} stroke="currentColor" strokeWidth={1.4} />
      <circle cx={9} cy={11.5} r={0.9} fill="currentColor" />
      <circle cx={15} cy={11.5} r={0.9} fill="currentColor" />
      <path
        d="m11.1 14.6.9 1.4.9-1.4"
        stroke="currentColor"
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
