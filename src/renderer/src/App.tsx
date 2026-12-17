import { useScene } from './lib/scene'
import { useEffect } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { useStore, persist } from './store'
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
import { MiniWindow, CompactWindow } from './components/MiniWindow'
import { Dashboard } from './views/Dashboard'
import { Courses } from './views/Courses'
import { Journal } from './views/Journal'
import { CalendarView } from './views/CalendarView'
import { SettingsView } from './views/SettingsView'
import { InsightsView } from './views/InsightsView'

/** Background work that runs whenever the app is open, even with the window hidden. */
function BackgroundServices(): null {
  useScene()
  useAlertNotifications(useAlerts())
  useTimerTicker()
  useTraySync()
  useTrayActions()
  useAppPrefs()
  useProjectionHistory()
  useEveningCheckIn()
  return null
}

function App(): React.JSX.Element | null {
  const { loadError, saveError, loaded, load, view, windowMode } = useStore()

  useEffect(() => {
    load()
    const keys = (e: KeyboardEvent): void => {
      if (
        !(e.metaKey || e.ctrlKey) ||
        !['1', '2', '3'].includes(e.key) ||
        !useStore.getState().loaded
      )
        return
      e.preventDefault()
      useStore
        .getState()
        .setWindowMode(e.key === '1' ? 'normal' : e.key === '2' ? 'compact' : 'mini')
    }
    window.addEventListener('keydown', keys)
    return () => window.removeEventListener('keydown', keys)
  }, [load])

  if (loadError)
    return (
      <main className="drag grid h-screen place-content-center p-4">
        <div className="no-drag max-w-md text-sm">
          {loadError}
          <div className="mt-2 flex gap-4">
            <button onClick={() => window.api.revealData()}>Show file</button>
            <button onClick={() => load()}>Retry</button>
            <button onClick={() => load(true)}>Restore backup…</button>
          </div>
        </div>
      </main>
    )
  if (!loaded) return null
  const warning = saveError ? (
    <button
      role="alert"
      className="no-drag fixed bottom-2 left-2 z-[999] rounded bg-clay p-2 text-black"
      onClick={persist}
    >
      Save failed · Retry
    </button>
  ) : null
  if (loaded && windowMode === 'mini')
    return (
      <>
        {warning}
        <MiniWindow />
        <BackgroundServices />
      </>
    )

  if (loaded && windowMode === 'compact')
    return (
      <>
        {warning}
        <CompactWindow />
        <BackgroundServices />
      </>
    )

  return (
    <div className="flex h-full">
      {warning}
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
                {view === 'journal' && <Journal />}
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
