import { motion } from 'motion/react'
import { Moon, Sun } from 'lucide-react'
import { useStore } from '../store'
import { cx } from '../lib/cx'

/** Active ⇄ Rest for one day, as a sliding two-position switch. */
export function DaySwitch({
  iso,
  size = 'md'
}: {
  iso: string
  size?: 'sm' | 'md'
}): React.JSX.Element {
  const rest = useStore((s) => s.data.settings.restDays.includes(iso))
  const setRestDay = useStore((s) => s.setRestDay)
  const options = [
    { rest: false, label: 'Active', icon: Sun },
    { rest: true, label: 'Rest', icon: Moon }
  ]

  return (
    <div
      role="radiogroup"
      aria-label="Day type"
      className={cx(
        'relative flex rounded-full border border-white/10 bg-black p-1',
        size === 'sm' ? 'text-xs' : 'text-[13px]'
      )}
    >
      {options.map((o) => {
        const on = o.rest === rest
        return (
          <button
            key={o.label}
            role="radio"
            aria-checked={on}
            onClick={() => setRestDay(iso, o.rest)}
            className={cx(
              'relative flex cursor-pointer items-center gap-1.5 rounded-full transition-colors duration-300',
              size === 'sm' ? 'px-3 py-1' : 'px-4 py-1.5',
              on ? 'font-semibold text-black' : 'text-mist hover:text-sage-100'
            )}
          >
            {on && (
              <motion.span
                layoutId={`day-switch-${iso}`}
                className="absolute inset-0 rounded-full bg-white"
                transition={{ type: 'spring', stiffness: 260, damping: 28 }}
              />
            )}
            <o.icon size={size === 'sm' ? 12 : 14} className="relative" />
            <span className="relative">{o.label}</span>
          </button>
        )
      })}
    </div>
  )
}
