import {
  Activity,
  NotebookPen,
  CalendarDays,
  LayoutDashboard,
  Library,
  Minimize2,
  PictureInPicture2,
  Play,
  Settings2
} from 'lucide-react'
import { motion } from 'motion/react'
import { useStore, View } from '../store'
import { useEnergyPhase } from '../hooks'
import { cx } from '../lib/cx'
import { Owl } from './Owl'

const NAV: { id: View; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Today', icon: LayoutDashboard },
  { id: 'courses', label: 'Courses', icon: Library },
  { id: 'calendar', label: 'Calendar', icon: CalendarDays },
  { id: 'journal', label: 'Journal', icon: NotebookPen },
  { id: 'insights', label: 'Insights', icon: Activity },
  { id: 'settings', label: 'Settings', icon: Settings2 }
]

export function Sidebar(): React.JSX.Element {
  const { view, setView, setFocusOpen, setWindowMode } = useStore()
  const { phase } = useEnergyPhase()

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
        onClick={() => setFocusOpen(true, phase.mode)}
        className="no-drag mb-2 flex cursor-pointer items-center justify-center gap-2 rounded-full bg-white px-3 py-2.5 text-sm font-semibold text-black transition-colors hover:bg-white/85"
      >
        <Play size={14} /> Enter focus
      </button>

      <div className="no-drag mb-5 flex gap-2">
        <button
          onClick={() => setWindowMode('mini')}
          title="Small always-on-top timer"
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/10 py-1.5 text-[11px] text-mist transition-colors hover:bg-white/[0.05] hover:text-sage-100"
        >
          <Minimize2 size={12} /> Mini
        </button>
        <button
          onClick={() => setWindowMode('compact')}
          title="Companion window"
          className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-white/10 py-1.5 text-[11px] text-mist transition-colors hover:bg-white/[0.05] hover:text-sage-100"
        >
          <PictureInPicture2 size={12} /> Compact
        </button>
      </div>

      <nav className="no-drag flex flex-col gap-1">
        {NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setView(id)}
            className={cx(
              'relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition-colors duration-300',
              view === id ? 'text-sage-100' : 'text-mist hover:text-sage-200'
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
    </aside>
  )
}
