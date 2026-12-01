import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from './store'
import {
  useAlertNotifications,
  useAlerts,
  useAppPrefs,
  useTimerTicker,
  useTrayActions,
  useTraySync
} from './hooks'
import { Sidebar } from './components/Sidebar'
import { CourseDrawer } from './components/CourseDrawer'
import { FocusMode } from './components/FocusMode'
import { Celebration } from './components/Celebration'
import { Dashboard } from './views/Dashboard'
import { Courses } from './views/Courses'
import { CalendarView } from './views/CalendarView'
import { SettingsView } from './views/SettingsView'

function Ambient(): React.JSX.Element {
  return (
    <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-forest-950/80">
      <div className="absolute -top-1/3 -left-1/4 h-[80vh] w-[80vh] rounded-full bg-[#1d5a3c] opacity-25 blur-[120px] animate-drift" />
      <div
        className="absolute -right-1/4 -bottom-1/3 h-[90vh] w-[90vh] rounded-full bg-[#2b6b4c] opacity-20 blur-[140px] animate-drift"
        style={{ animationDelay: '-20s' }}
      />
      <div
        className="absolute top-1/3 left-1/2 h-[50vh] w-[50vh] rounded-full bg-[#4c8a5e] opacity-[0.08] blur-[120px] animate-drift"
        style={{ animationDelay: '-10s' }}
      />
    </div>
  )
}

/** Background work that runs whenever the app is open, even with the window hidden. */
function BackgroundServices(): null {
  useAlertNotifications(useAlerts())
  useTimerTicker()
  useTraySync()
  useTrayActions()
  useAppPrefs()
  return null
}

function App(): React.JSX.Element {
  const { loaded, load, view } = useStore()

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="flex h-full">
      <Ambient />
      <Sidebar />
      <main className="relative flex-1 overflow-y-auto">
        <div className="drag sticky top-0 z-10 h-10" />
        <div className="-mt-10">
          {loaded && (
            <AnimatePresence mode="wait">
              <motion.div
                key={view}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
              >
                {view === 'dashboard' && <Dashboard />}
                {view === 'courses' && <Courses />}
                {view === 'calendar' && <CalendarView />}
                {view === 'settings' && <SettingsView />}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </main>
      {loaded && <BackgroundServices />}
      <CourseDrawer />
      <FocusMode />
      <Celebration />
    </div>
  )
}

export default App
