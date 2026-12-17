import { AnimatePresence, motion } from 'motion/react'
import { ArrowRight, ExternalLink, Moon, Play, X } from 'lucide-react'
import { useStore } from '../store'
import { PacerAlert } from '../lib/alerts'
import { cx } from '../lib/cx'

export function AlertsStrip({ alerts }: { alerts: PacerAlert[] }): React.JSX.Element | null {
  const {
    dismiss,
    startCourse,
    openCourse,
    data,
    markMentorAsked,
    setFocusOpen,
    setView,
    setRestDay
  } = useStore()

  const close = (a: PacerAlert): void => {
    if (a.key.startsWith('pa-submitted:')) markMentorAsked(a.key.split(':')[1])
    else dismiss(a.key)
  }

  const startNext = (code: string): void => {
    for (const c of data.courses)
      if (c.phase === 'submitted' && !c.mentorAsked) markMentorAsked(c.code)
    startCourse(code)
  }

  // Every action reads as the same quiet text button, so a notice looks like the rest of Today.
  const link =
    'cursor-pointer text-xs text-sage-200 underline-offset-4 transition-colors hover:text-sage-100 hover:underline'

  return (
    <div className="flex flex-col gap-2.5">
      <AnimatePresence initial={false}>
        {alerts.map((a) => (
          <motion.div
            key={a.key}
            layout
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.99 }}
            transition={{ duration: 0.45 }}
            className="glass flex items-start gap-4 rounded-2xl px-5 py-3.5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline gap-2.5">
                {a.tone === 'urgent' && (
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-clay/80" />
                )}
                <span className="text-sm font-medium text-sage-100">{a.title}</span>
              </div>
              <div className="mt-1 text-[13px] leading-relaxed text-mist">{a.body}</div>
              <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-2">
                {a.actions.map((act) => {
                  if (act.kind === 'open-url')
                    return (
                      <button
                        key={act.url}
                        onClick={() => window.api.openExternal(act.url)}
                        className={cx(link, 'inline-flex items-center gap-1.5')}
                      >
                        <ExternalLink size={13} /> {act.label}
                      </button>
                    )
                  if (act.kind === 'start-next')
                    return (
                      <button
                        key="start"
                        onClick={() => startNext(act.code)}
                        className={cx(link, 'inline-flex items-center gap-1.5')}
                      >
                        Start {act.code} <ArrowRight size={13} />
                      </button>
                    )
                  if (act.kind === 'start-focus')
                    return (
                      <button
                        key="focus"
                        onClick={() => {
                          const s = useStore.getState()
                          setFocusOpen(true, 'focus')
                          if (s.timer.status === 'idle') s.startTimer()
                          else if (s.timer.status === 'paused') s.resumeTimer()
                        }}
                        className={cx(link, 'inline-flex items-center gap-1.5')}
                      >
                        <Play size={13} />{' '}
                        {useStore.getState().timer.status === 'idle'
                          ? 'Start a focus block'
                          : 'Return to timer'}
                      </button>
                    )
                  if (act.kind === 'mark-rest')
                    return (
                      <button
                        key="rest"
                        onClick={() => {
                          setRestDay(act.iso, true)
                          dismiss(a.key)
                        }}
                        className={cx(link, 'inline-flex items-center gap-1.5')}
                      >
                        <Moon size={13} /> {act.label}
                      </button>
                    )
                  if (act.kind === 'open-insights')
                    return (
                      <button key="insights" onClick={() => setView('insights')} className={link}>
                        Open insights
                      </button>
                    )
                  return (
                    <button key="open" onClick={() => openCourse(act.code)} className={link}>
                      Open {act.code}
                    </button>
                  )
                })}
                {a.key.startsWith('pa-submitted:') && (
                  <button onClick={() => close(a)} className={cx(link, 'text-fog')}>
                    I&apos;ve asked my mentor
                  </button>
                )}
              </div>
            </div>
            <button
              onClick={() => close(a)}
              className="-mr-1 shrink-0 cursor-pointer rounded-lg p-1 text-fog transition-colors hover:bg-white/5 hover:text-sage-100"
              title="Dismiss"
            >
              <X size={14} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}
