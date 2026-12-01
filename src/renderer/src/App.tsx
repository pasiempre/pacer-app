import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore } from './store'
import {
  useAlertNotifications,
  useAlerts,
  useAppPrefs,
  useEveningCheckIn,
  useProjectionHistory,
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
import { InsightsView } from './views/InsightsView'

/** Background work that runs whenever the app is open, even with the window hidden. */
function BackgroundServices(): null {
  useAlertNotifications(useAlerts())
  useTimerTicker()
  useTraySync()
  useTrayActions()
  useAppPrefs()
  useProjectionHistory()
  useEveningCheckIn()
  return null
}

function App(): React.JSX.Element {
  const { loaded, load, view } = useStore()

  useEffect(() => {
    load()
  }, [load])

  return (
    <div className="flex h-full">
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
                {view === 'insights' && <InsightsView />}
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
