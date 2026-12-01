import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

const api = {
  loadData: (): Promise<unknown> => ipcRenderer.invoke('data:load'),
  saveData: (data: unknown): Promise<void> => ipcRenderer.invoke('data:save', data),
  revealData: (): Promise<void> => ipcRenderer.invoke('data:reveal'),
  exportData: (data: unknown): Promise<boolean> => ipcRenderer.invoke('data:export', data),
  notify: (title: string, body: string): Promise<void> => ipcRenderer.invoke('notify', title, body),
  openExternal: (url: string): Promise<void> => ipcRenderer.invoke('open-external', url),
  copyText: (text: string): Promise<void> => ipcRenderer.invoke('clipboard:write', text)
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
