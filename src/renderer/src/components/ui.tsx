import { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react'
import { motion } from 'motion/react'
import type { LucideIcon } from 'lucide-react'
import { Assessment, Phase, PHASE_LABELS, Tier, TIER_LABELS } from '../lib/types'
import { cx } from '../lib/cx'

export function Card({ className, ...rest }: HTMLAttributes<HTMLDivElement>): React.JSX.Element {
  return <div className={cx('glass rounded-2xl', className)} {...rest} />
}

type Variant = 'primary' | 'soft' | 'ghost' | 'danger'

export function Button({
  variant = 'soft',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }): React.JSX.Element {
  const styles: Record<Variant, string> = {
    primary: 'bg-white text-black hover:bg-white/85 font-semibold',
    soft: 'bg-forest-700/70 text-sage-100 hover:bg-forest-700',
    ghost: 'text-mist hover:text-sage-100 hover:bg-white/[0.05]',
    danger: 'bg-clay/15 text-clay hover:bg-clay/25 border border-clay/20'
  }
  return (
    <button
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm transition-all duration-300 disabled:opacity-40 disabled:pointer-events-none active:scale-[0.98] cursor-pointer',
        styles[variant],
        className
      )}
      {...rest}
    />
  )
}

export function Pill({
  children,
  className
}: {
  children: ReactNode
  className?: string
}): React.JSX.Element {
  return (
    <span
      className={cx(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] tracking-wide',
        className
      )}
    >
      {children}
    </span>
  )
}

const TIER_STYLE: Record<Tier, string> = {
  1: 'bg-moss-300/10 text-moss-300',
  2: 'bg-sage-200/10 text-sage-200',
  3: 'bg-honey/10 text-honey',
  4: 'bg-clay/12 text-clay'
}

export const TierPill = ({ tier }: { tier: Tier }): React.JSX.Element => (
  <Pill className={TIER_STYLE[tier]}>
    T{tier} · {TIER_LABELS[tier]}
  </Pill>
)

export const AssessmentPill = ({ a }: { a: Assessment }): React.JSX.Element => (
  <Pill className="bg-white/[0.06] text-mist">{a === 'OA' ? 'OA · Exam' : 'PA · Project'}</Pill>
)

const PHASE_STYLE: Record<Phase, string> = {
  not_started: 'bg-white/[0.05] text-fog',
  studying: 'bg-moss-400/15 text-moss-300',
  test_prep: 'bg-moss-400/15 text-moss-300',
  ready: 'bg-honey/15 text-honey',
  submitted: 'bg-sage-200/15 text-sage-200',
  passed: 'bg-moss-500/25 text-moss-300'
}

export const PhasePill = ({ phase }: { phase: Phase }): React.JSX.Element => (
  <Pill className={PHASE_STYLE[phase]}>{PHASE_LABELS[phase]}</Pill>
)

export function Ring({
  value,
  size = 44,
  stroke = 4,
  children
}: {
  value: number
  size?: number
  stroke?: number
  children?: ReactNode
}): React.JSX.Element {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgb(255 255 255 / 0.1)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="var(--color-sage-100)"
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - Math.min(1, Math.max(0, value)))}
          style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-[11px] text-sage-200">
        {children}
      </div>
    </div>
  )
}

export function Label({ children }: { children: ReactNode }): React.JSX.Element {
  return <div className="mb-1.5 text-[11px] uppercase tracking-[0.14em] text-fog">{children}</div>
}

export interface SegmentOption<T extends string> {
  id: T
  label: string
  icon?: LucideIcon
  title?: string
  /** Shows a small green dot, e.g. for the suggested option. */
  dot?: boolean
}

/** Endel-style pill switch: the selected option sits on a white pill that slides between options. */
export function Segmented<T extends string>({
  id,
  options,
  value,
  onChange,
  size = 'md',
  stretch = false,
  className
}: {
  /** Unique per instance so the sliding pill animates within this control only. */
  id: string
  options: SegmentOption<T>[]
  value: T
  onChange: (v: T) => void
  size?: 'sm' | 'md'
  stretch?: boolean
  className?: string
}): React.JSX.Element {
  return (
    <div
      role="radiogroup"
      className={cx(
        'flex rounded-full border border-white/10 bg-black p-1',
        size === 'sm' ? 'text-xs' : 'text-[13px]',
        className
      )}
    >
      {options.map((o) => {
        const on = o.id === value
        return (
          <button
            key={o.id}
            role="radio"
            aria-checked={on}
            title={o.title}
            onClick={() => onChange(o.id)}
            className={cx(
              'relative flex cursor-pointer items-center justify-center gap-1.5 rounded-full transition-colors duration-300',
              size === 'sm' ? 'px-3 py-1' : 'px-4 py-1.5',
              stretch && 'flex-1',
              on ? 'font-semibold text-black' : 'text-mist hover:text-sage-100'
            )}
          >
            {on && (
              <motion.span
                layoutId={`seg-${id}`}
                className="absolute inset-0 rounded-full bg-white"
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              />
            )}
            {o.icon && <o.icon size={size === 'sm' ? 12 : 14} className="relative" />}
            <span className="relative">{o.label}</span>
            {o.dot && !on && (
              <span className="absolute top-1 right-1.5 h-1.5 w-1.5 rounded-full bg-moss-400" />
            )}
          </button>
        )
      })}
    </div>
  )
}
