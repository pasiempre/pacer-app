import { ElectronAPI } from '@electron-toolkit/preload'

interface TrayPayload {
  title: string
  image: string
  lines: string[]
  timer: 'idle' | 'running' | 'paused'
  panel: unknown
}

interface PacerApi {
  loadData: () => Promise<unknown>
  saveData: (data: unknown) => Promise<void>
  revealData: () => Promise<void>
  exportData: (data: unknown) => Promise<boolean>
  notify: (title: string, body: string) => Promise<void>
  openExternal: (url: string) => Promise<void>
  copyText: (text: string) => Promise<void>
  updateTray: (payload: TrayPayload) => void
  setAppPrefs: (prefs: {
    launchAtLogin: boolean
    showInDock: boolean
    icloudBackup: boolean
  }) => void
  onTrayAction: (cb: (action: string) => void) => () => void
  trayPanelAction: (action: string) => void
  onTrayPanel: (cb: (data: unknown) => void) => () => void
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: PacerApi
  }
}
