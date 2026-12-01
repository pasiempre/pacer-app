import { Activity, CalendarDays, LayoutDashboard, Library, Play, Settings2 } from 'lucide-react'
import { motion } from 'motion/react'
import { useStore, View } from '../store'
import { useProjection } from '../hooks'
import { cx } from '../lib/cx'
import { Owl } from './Owl'

const NAV: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Today', icon: LayoutDashboard },
  { id: 'courses', label: 'Courses', icon: Library },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'insights', label: 'Insights', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings2 }
]

export function Sidebar(): React.JSX.Element {
  const { view, setView, data, setFocusOpen } = useStore()
  const p = useProjection()
  const total = data.settings.cusBefore + p.earnedCus
  const pct = total / data.settings.totalCus

  return (
    <aside className="drag flex w-[220px] shrink-0 flex-col border-r border-white/[0.07] bg-black px-4 pt-14 pb-5">
      <div className="no-drag mb-8 flex items-center gap-2.5 px-2">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-owl/15">
          <Owl size={20} className="text-owl" />
        </div>
        <div>
          <div className="font-display text-lg leading-none font-bold tracking-[-0.03em] text-sage-100">
            Pacer
          </div>
          <div className="mt-1 text-[10px] tracking-[0.08em] whitespace-nowrap text-fog">
            WGU · DATA ANALYTICS
          </div>
        </div>
      </div>

      <button
        onClick={() => setFocusOpen(true)}
        className="no-drag mb-5 flex cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-3 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-white/85"
      >
        <Play size={14} /> Enter focus
      </button>

      <nav className="no-drag flex flex-col gap-1">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setView(id)}
            className={cx(
              'relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-300',
              view === id ? 'text-sage-100' : 'text-fog hover:text-sage-200'
            )}
          >
            {view === id && (
              <motion.div
                layoutId="nav-pill"
                className="absolute inset-0 rounded-xl bg-white/[0.07]"
                transition={{ type: 'spring', stiffness: 200, damping: 26 }}
              />
            )}
            <Icon size={17} className="relative" />
            <span className="relative">{label}</span>
          </button>
        ))}
      </nav>

      <div className="no-drag mt-auto px-2">
        <div className="mb-2 flex items-baseline justify-between">
          <span className="text-[11px] tracking-[0.14em] text-fog">DEGREE</span>
          <span className="text-xs text-sage-200">
            {total}/{data.settings.totalCus} CU
          </span>
        </div>
        <div className="h-1 overflow-hidden rounded-full bg-white/[0.1]">
          <motion.div
            className="h-full rounded-full bg-white"
            initial={false}
            animate={{ width: `${pct * 100}%` }}
            transition={{ duration: 1.2, ease: [0.2, 0.8, 0.2, 1] }}
          />
        </div>
        <div className="mt-2 text-[11px] text-fog">{Math.round(pct * 100)}% grown</div>
      </div>
    </aside>
  )
}
