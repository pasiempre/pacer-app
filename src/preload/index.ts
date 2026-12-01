import { contextBridge, ipcRenderer, IpcRendererEvent } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  loadData: (): Promise<unknown> => ipcRenderer.invoke('data:load'),
  saveData: (data: unknown): Promise<void> => ipcRenderer.invoke('data:save', data),
  revealData: (): Promise<void> => ipcRenderer.invoke('data:reveal'),
  exportData: (data: unknown): Promise<boolean> => ipcRenderer.invoke('data:export', data),
  notify: (title: string, body: string): Promise<void> => ipcRenderer.invoke('notify', title, body),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('open-external', url),
  copyText: (text: string): Promise<void> => ipcRenderer.invoke('clipboard:write', text),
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
