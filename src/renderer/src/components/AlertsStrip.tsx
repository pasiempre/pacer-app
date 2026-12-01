import { AnimatePresence, motion } from 'motion/react'
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  ExternalLink,
  Leaf,
  Play,
  X
} from 'lucide-react'
import { useStore } from '../store'
import { AlertTone, PacerAlert } from '../lib/alerts'
import { Button } from './ui'
import { cx } from '../lib/cx'

const TONE: Record<AlertTone, { ring: string; icon: React.JSX.Element }> = {
  calm: {
    ring: 'border-white/10 bg-white/[0.03]',
    icon: <Leaf size={16} className="text-moss-300" />
  },
  nudge: {
    ring: 'border-honey/25 bg-honey/[0.04]',
    icon: <BellRing size={16} className="text-honey" />
  },
  urgent: {
    ring: 'border-clay/30 bg-clay/[0.05]',
    icon: <AlertTriangle size={16} className="text-clay" />
  }
}

export function AlertsStrip({ alerts }: { alerts: PacerAlert[] }): React.JSX.Element | null {
  const { dismiss, startCourse, openCourse, data, markMentorAsked, setFocusOpen, setView } =
    useStore()

  const close = (a: PacerAlert): void => {
    if (a.key.startsWith('pa-submitted:')) markMentorAsked(a.key.split(':')[1])
    else dismiss(a.key)
  }

  const startNext = (code: string): void => {
    for (const c of data.courses)
      if (c.phase === 'submitted' && !c.mentorAsked) markMentorAsked(c.code)
    startCourse(code)
  }

  return (
    <div className="flex flex-col gap-3">
      <AnimatePresence initial={false}>
        {alerts.map((a) => (
          <motion.div
            key={a.key}
            layout
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.5 }}
            className={cx('rounded-2xl border p-4', TONE[a.tone].ring)}
          >
            <div className="flex items-start gap-3">
              <div className="mt-0.5">{TONE[a.tone].icon}</div>
              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-sage-100">{a.title}</div>
                <div className="mt-1 text-[13px] leading-relaxed text-mist">{a.body}</div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {a.actions.map((act) => {
                    if (act.kind === 'open-url')
                      return (
                        <Button
                          key={act.url}
                          onClick={() => window.api.openExternal(act.url)}
                          className="py-1.5 text-xs"
                        >
                          <ExternalLink size={13} /> {act.label}
                        </Button>
                      )
                    if (act.kind === 'start-next')
                      return (
                        <Button
                          key="start"
                          variant="primary"
                          onClick={() => startNext(act.code)}
                          className="py-1.5 text-xs"
                        >
                          Start {act.code} <ArrowRight size={13} />
                        </Button>
                      )
                    if (act.kind === 'start-focus')
                      return (
                        <Button
                          key="focus"
                          variant="primary"
                          onClick={() => setFocusOpen(true)}
                          className="py-1.5 text-xs"
                        >
                          <Play size={13} /> Start a focus block
                        </Button>
                      )
                    if (act.kind === 'open-insights')
                      return (
                        <Button
                          key="insights"
                          variant="primary"
                          onClick={() => setView('insights')}
                          className="py-1.5 text-xs"
                        >
                          <Activity size={13} /> Open insights
                        </Button>
                      )
                    return (
                      <Button
                        key="open"
                        onClick={() => openCourse(act.code)}
                        className="py-1.5 text-xs"
                      >
                        Open {act.code}
                      </Button>
                    )
                  })}
                  {a.key.startsWith('pa-submitted:') && (
                    <Button variant="ghost" onClick={() => close(a)} className="py-1.5 text-xs">
                      I&apos;ve asked my mentor
                    </Button>
                  )}
                </div>
              </div>
              <button
                onClick={() => close(a)}
                className="cursor-pointer rounded-lg p-1 text-fog hover:bg-white/5 hover:text-sage-100"
                title="Dismiss"
              >
                <X size={14} />
              </button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
