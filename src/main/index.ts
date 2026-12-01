import { app, shell, BrowserWindow, ipcMain, Notification, clipboard, dialog } from 'electron'
import { join } from 'path'
import { mkdir, readFile, readdir, rename, unlink, writeFile, copyFile } from 'fs/promises'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'

app.setName('WGU Pacer')

const dataDir = (): string => app.getPath('userData')
const dataPath = (): string => join(dataDir(), 'pacer-data.json')
const backupDir = (): string => join(dataDir(), 'backups')
const BACKUPS_TO_KEEP = 14

let saveChain: Promise<void> = Promise.resolve()

async function dailyBackup(): Promise<void> {
  try {
    await mkdir(backupDir(), { recursive: true })
    const stamp = new Date().toISOString().slice(0, 10)
    await copyFile(dataPath(), join(backupDir(), `pacer-data-${stamp}.json`))
    const files = (await readdir(backupDir())).filter((f) => f.endsWith('.json')).sort()
    for (const old of files.slice(0, Math.max(0, files.length - BACKUPS_TO_KEEP))) {
      await unlink(join(backupDir(), old))
    }
  } catch {
    // No data file yet on first launch.
  }
}

function registerIpc(): void {
  ipcMain.handle('data:load', async () => {
    try {
      const raw = await readFile(dataPath(), 'utf8')
      await dailyBackup()
      return JSON.parse(raw)
    } catch {
      return null
    }
  })

  ipcMain.handle('data:save', (_e, data: unknown) => {
    saveChain = saveChain.then(async () => {
      await mkdir(dataDir(), { recursive: true })
      const tmp = dataPath() + '.tmp'
      await writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
      await rename(tmp, dataPath())
    })
    return saveChain
  })

  ipcMain.handle('data:reveal', () => shell.showItemInFolder(dataPath()))

  ipcMain.handle('data:export', async (_e, data: unknown) => {
    const stamp = new Date().toISOString().slice(0, 10)
    const result = await dialog.showSaveDialog({
      defaultPath: join(app.getPath('documents'), `wgu-pacer-backup-${stamp}.json`)
    })
    if (result.canceled || !result.filePath) return false
    await writeFile(result.filePath, JSON.stringify(data, null, 2), 'utf8')
    return true
  })

  ipcMain.handle('notify', (_e, title: string, body: string) => {
    if (Notification.isSupported()) new Notification({ title, body, silent: false }).show()
  })

  ipcMain.handle('open-external', (_e, url: string) => {
    if (/^https?:\/\//.test(url)) return shell.openExternal(url)
    return undefined
  })

  ipcMain.handle('clipboard:write', (_e, text: string) => clipboard.writeText(text))
}

function createWindow(): void {
  const mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1040,
    minHeight: 700,
    show: false,
    title: 'WGU Pacer',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 18 },
    vibrancy: 'under-window',
    visualEffectState: 'active',
    backgroundColor: '#00000000',
    transparent: process.platform === 'darwin',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }
}

app.whenReady().then(() => {
  electronApp.setAppUserModelId('edu.wgu.pacer')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  registerIpc()
  createWindow()

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
