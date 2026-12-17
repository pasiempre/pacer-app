import { ElectronAPI } from '@electron-toolkit/preload'

interface TrayPayload {
  title: string
  image: string
  lines: string[]
  timer: 'idle' | 'running' | 'paused'
  panel: unknown
}

interface PacerApi {
  windowMode: () => Promise<'normal' | 'mini' | 'compact'>
  recoverData: () => Promise<unknown>
  loadData: () => Promise<unknown>
  saveData: (data: unknown) => Promise<void>
  revealData: () => Promise<void>
  exportData: (data: unknown) => Promise<boolean>
  notify: (title: string, body: string, destination?: string) => Promise<void>
  openExternal: (url: string) => Promise<void>
  copyText: (text: string) => Promise<void>
  setWindowMode: (mode: 'normal' | 'mini' | 'compact') => Promise<void>
  soundFolder: (
    action: 'choose' | 'show' | 'forget' | 'refresh'
  ) => Promise<{ name: string; tracks: { name: string; url: string }[] } | null>
  scanImage: (bytes: Uint8Array) => Promise<{ hash: string; text: string }>
  inboxOpen: () => Promise<boolean>
  inboxNext: (seen: string[]) => Promise<{
    key: string
    hash: string
    name: string
    text: string
    preview?: string
    duplicate: boolean
  } | null>
  ocrAvailable: () => Promise<boolean>
  ocrPick: () => Promise<string | null>
  ocrClipboard: () => Promise<string | null>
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
