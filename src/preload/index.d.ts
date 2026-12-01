import { ElectronAPI } from '@electron-toolkit/preload'

interface PacerApi {
  loadData: () => Promise<unknown>
  saveData: (data: unknown) => Promise<void>
  revealData: () => Promise<void>
  exportData: (data: unknown) => Promise<boolean>
  notify: (title: string, body: string) => Promise<void>
  openExternal: (url: string) => Promise<void>
  copyText: (text: string) => Promise<void>
}

declare global {
  interface Window {
    electron: ElectronAPI
    api: PacerApi
  }
}
