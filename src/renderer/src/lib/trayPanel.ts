import { FocusKind } from './energy'

/** Everything the menu bar panel shows; computed in the main window and sent across. */
export interface TrayPanelData {
  date: string
  phase: string
  rising: boolean
  suggested: FocusKind
  todayHours: number
  todayTarget: number
  isRest: boolean
  weekDone: boolean
  weekHours: number
  weekTarget: number
  streak: number
  timer: {
    status: 'idle' | 'running' | 'paused'
    mode: 'focus' | 'break'
    clock: string
    progress: number
  }
  course: { code: string; name: string; day: number; of: number } | null
  graduation: string
  track: string
  trackColor: string
  workout: string[]
}
