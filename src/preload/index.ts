import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  windowMode: (): Promise<'normal' | 'mini' | 'compact'> => ipcRenderer.invoke('window:mode'),
  recoverData: (): Promise<unknown> => ipcRenderer.invoke('data:recover'),
  loadData: (): Promise<unknown> => ipcRenderer.invoke('data:load'),
  saveData: (data: unknown): Promise<void> => ipcRenderer.invoke('data:save', data),
  revealData: (): Promise<void> => ipcRenderer.invoke('data:reveal'),
  exportData: (data: unknown): Promise<boolean> => ipcRenderer.invoke('data:export', data),
  notify: (title: string, body: string, destination?: string): Promise<void> =>
    ipcRenderer.invoke('notify', title, body, destination),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('open-external', url),
  copyText: (text: string): Promise<void> => ipcRenderer.invoke('clipboard:write', text),
  setWindowMode: (mode: string): Promise<void> => ipcRenderer.invoke('window:set-mode', mode),
  soundFolder: (action: string) => ipcRenderer.invoke('sounds:folder', action),
  scanImage: (bytes: Uint8Array) => ipcRenderer.invoke('ocr:scan', bytes),
  inboxOpen: (): Promise<boolean> => ipcRenderer.invoke('inbox:open'),
  inboxNext: (seen: string[]) => ipcRenderer.invoke('inbox:next', seen),
  ocrAvailable: (): Promise<boolean> => ipcRenderer.invoke('ocr:available'),
  ocrPick: (): Promise<string | null> => ipcRenderer.invoke('ocr:pick'),
  ocrClipboard: (): Promise<string | null> => ipcRenderer.invoke('ocr:clipboard'),
  updateTray: (payload: unknown): void => ipcRenderer.send('tray:update', payload),
  setAppPrefs: (prefs: unknown): void => ipcRenderer.send('app:prefs', prefs),
  trayPanelAction: (action: string): void => ipcRenderer.send('tray:panel-action', action),
  onTrayPanel: (cb: (data: unknown) => void): (() => void) => {
    const listener = (_e: IpcRendererEvent, data: unknown): void => cb(data)
    ipcRenderer.on('tray:panel', listener)
    return () => ipcRenderer.removeListener('tray:panel', listener)
  },
  onTrayAction: (cb: (action: string) => void): (() => void) => {
    const listener = (_e: IpcRendererEvent, action: string): void => cb(action)
    ipcRenderer.on('tray:action', listener)
    return () => ipcRenderer.removeListener('tray:action', listener)
  }
}

if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
