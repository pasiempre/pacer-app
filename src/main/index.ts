import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  Notification,
  clipboard,
  dialog,
  globalShortcut,
  session
} from 'electron'
import { join } from 'path'
import { mkdir, readFile, readdir, rename, unlink, writeFile, copyFile, stat } from 'fs/promises'
import { homedir } from 'os'
import { electronApp, optimizer, is } from '@electron-toolkit/utils'
import icon from '../../resources/icon.png?asset'
import { setupTray } from './tray'

app.setName('WGU Pacer')

const dataDir = (): string => app.getPath('userData')
const dataPath = (): string => join(dataDir(), 'pacer-data.json')
const backupDir = (): string => join(dataDir(), 'backups')
const BACKUPS_TO_KEEP = 14

let saveChain: Promise<void> = Promise.resolve()
let icloudBackup = false
let lastIcloudCopy = 0
const ICLOUD_ROOT = join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs')

/** Mirrors the data file to iCloud Drive at most once an hour, so a lost Mac doesn't lose progress. */
async function copyToIcloud(): Promise<void> {
  if (!icloudBackup || Date.now() - lastIcloudCopy < 60 * 60_000) return
  try {
    await stat(ICLOUD_ROOT)
    const dir = join(ICLOUD_ROOT, 'WGU Pacer')
    await mkdir(dir, { recursive: true })
    await copyFile(dataPath(), join(dir, 'pacer-data.json'))
    lastIcloudCopy = Date.now()
  } catch {
    // iCloud Drive is off on this Mac.
  }
}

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
      await copyToIcloud()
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
    if (!Notification.isSupported()) return
    const n = new Notification({ title, body, silent: false })
    n.on('click', showWindow)
    n.show()
  })

  ipcMain.handle('open-external', (_e, url: string) => {
    if (/^https?:\/\//.test(url)) return shell.openExternal(url)
    return undefined
  })

  ipcMain.handle('clipboard:write', (_e, text: string) => clipboard.writeText(text))
}

let mainWindow: BrowserWindow | null = null
let quitting = false

function showWindow(): void {
  if (!mainWindow) return
  if (mainWindow.isMinimized()) mainWindow.restore()
  mainWindow.show()
  mainWindow.focus()
}

function createWindow(): void {
  const startHidden = app.getLoginItemSettings().wasOpenedAtLogin
  mainWindow = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1040,
    minHeight: 700,
    show: false,
    title: 'WGU Pacer',
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 18, y: 18 },
    backgroundColor: '#000000',
    ...(process.platform === 'linux' ? { icon } : {}),
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      // The focus timer and menu bar keep running while the window is hidden.
      backgroundThrottling: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    if (!startHidden) mainWindow?.show()
  })

  // Closing the window keeps Pacer running in the menu bar; Cmd+Q quits.
  mainWindow.on('close', (e) => {
    if (quitting) return
    e.preventDefault()
    mainWindow?.hide()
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

/** YouTube refuses to play embeds that arrive without a Referer, which is what file:// pages send. */
function allowYouTubeEmbeds(): void {
  session.defaultSession.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube.com/*', 'https://www.youtube-nocookie.com/*'] },
    (details, callback) => {
      const headers = details.requestHeaders
      if (!headers['Referer'] && !headers['referer']) headers['Referer'] = 'https://wgu-pacer.app/'
      callback({ requestHeaders: headers })
    }
  )
}

function registerAppPrefs(): void {
  ipcMain.on(
    'app:prefs',
    (_e, prefs: { launchAtLogin: boolean; showInDock: boolean; icloudBackup: boolean }) => {
      if (prefs.icloudBackup && !icloudBackup) lastIcloudCopy = 0
      icloudBackup = prefs.icloudBackup
      if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: prefs.launchAtLogin })
      if (process.platform === 'darwin') {
        if (prefs.showInDock) app.dock?.show()
        else app.dock?.hide()
      }
    }
  )
}

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', showWindow)

  app.whenReady().then(() => {
    electronApp.setAppUserModelId('edu.wgu.pacer')
    if (process.platform === 'darwin' && !app.isPackaged) app.dock?.setIcon(icon)

    app.on('browser-window-created', (_, window) => {
      optimizer.watchWindowShortcuts(window)
    })

    registerIpc()
    registerAppPrefs()
    allowYouTubeEmbeds()
    createWindow()
    setupTray(
      () => mainWindow,
      showWindow,
      (win) => {
        if (is.dev && process.env['ELECTRON_RENDERER_URL'])
          win.loadURL(process.env['ELECTRON_RENDERER_URL'] + '#tray')
        else win.loadFile(join(__dirname, '../renderer/index.html'), { hash: 'tray' })
      },
      join(__dirname, '../preload/index.js')
    )

    globalShortcut.register('Ctrl+Alt+Space', () => {
      mainWindow?.webContents.send('tray:action', 'toggle-timer')
    })

    app.on('activate', showWindow)
  })
}

app.on('before-quit', () => {
  quitting = true
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
