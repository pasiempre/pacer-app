import {
  app,
  shell,
  BrowserWindow,
  ipcMain,
  Notification,
  clipboard,
  dialog,
  globalShortcut,
  screen,
  session
} from 'electron'
import { registerSoundFolder } from './soundFolder'
import { createHash } from 'crypto'
import { join } from 'path'
import { mkdir, readFile, readdir, rename, unlink, writeFile, copyFile, stat } from 'fs/promises'
import { homedir } from 'os'
import { spawn } from 'child_process'
import { constants, existsSync, readFileSync, writeFileSync } from 'fs'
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
let copying = false
let lastIcloudCopy = 0
const ICLOUD_ROOT = join(homedir(), 'Library/Mobile Documents/com~apple~CloudDocs')

/** Mirrors the data file to iCloud Drive at most once an hour, so a lost Mac doesn't lose progress. */
async function copyToIcloud(): Promise<void> {
  if (copying || !icloudBackup || Date.now() - lastIcloudCopy < 60 * 60_000) return
  try {
    copying = true
    await stat(ICLOUD_ROOT)
    const dir = join(ICLOUD_ROOT, 'WGU Pacer')
    await mkdir(dir, { recursive: true })
    await copyFile(dataPath(), join(dir, 'pacer-data.json'))
    lastIcloudCopy = Date.now()
  } catch {
    // iCloud Drive is off on this Mac.
  } finally {
    copying = false
  }
}

async function dailyBackup(): Promise<void> {
  try {
    await mkdir(backupDir(), { recursive: true })
    const stamp = new Date().toISOString().slice(0, 10)
    await copyFile(
      dataPath(),
      join(backupDir(), `pacer-data-${stamp}.json`),
      constants.COPYFILE_EXCL
    )
    const files = (await readdir(backupDir()))
      .filter((f) => /^pacer-data-\d{4}-\d{2}-\d{2}[.]json$/.test(f))
      .sort()
    for (const old of files.slice(0, Math.max(0, files.length - BACKUPS_TO_KEEP))) {
      await unlink(join(backupDir(), old))
    }
  } catch {
    // No data file yet on first launch.
  }
}

/** Finds the on-device Tesseract OCR binary if it's installed. */
function tesseractPath(): string | null {
  for (const p of ['/opt/homebrew/bin/tesseract', '/usr/local/bin/tesseract', '/usr/bin/tesseract'])
    if (existsSync(p)) return p
  return null
}

/** Runs on-device OCR on an image file and returns the recognized text. */
function runOcr(imagePath: string | Uint8Array): Promise<string> {
  return new Promise((resolve, reject) => {
    const bin = tesseractPath()
    if (!bin) {
      reject(new Error('no-ocr'))
      return
    }
    const proc = spawn(bin, [typeof imagePath === 'string' ? imagePath : 'stdin', 'stdout'], {
      timeout: 30000
    })
    if (typeof imagePath !== 'string') {
      proc.stdin.on('error', reject)
      proc.stdin.end(imagePath)
    }
    let out = ''
    let err = ''
    proc.stdout.on('data', (d) => (out += d.toString()))
    proc.stderr.on('data', (d) => (err += d.toString()))
    proc.on('error', reject)
    proc.on('close', (code) =>
      code === 0 ? resolve(out.trim()) : reject(new Error(err || 'ocr-failed'))
    )
  })
}

type WindowMode = 'normal' | 'mini' | 'compact'
let normalBounds: Electron.Rectangle | null = null
let currentMode: WindowMode = 'normal'

const layoutFile = (): string => join(dataDir(), 'window-layout.json')
const positions: Partial<Record<WindowMode, Electron.Rectangle>> = {}
function rememberWindow(): void {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.isMinimized()) return
  positions[currentMode] = mainWindow.getBounds()
  try {
    writeFileSync(layoutFile(), JSON.stringify({ positions, currentMode }))
  } catch {
    /* layout is optional */
  }
}
function visibleBounds(mode: WindowMode): Electron.Rectangle | undefined {
  const b = positions[mode]
  if (!b || ![b.x, b.y, b.width, b.height].every(Number.isInteger)) return
  const area = screen.getDisplayMatching(b).workArea
  const min = mode === 'normal' ? { width: 1040, height: 700 } : MODE_SIZE[mode]
  const width = Math.max(min.width, Math.min(area.width, b.width)),
    height = Math.max(min.height, Math.min(area.height, b.height))
  return {
    width,
    height,
    x: Math.max(area.x, Math.min(b.x, area.x + area.width - width)),
    y: Math.max(area.y, Math.min(b.y, area.y + area.height - height))
  }
}
const MODE_SIZE: Record<Exclude<WindowMode, 'normal'>, { width: number; height: number }> = {
  mini: { width: 300, height: 150 },
  compact: { width: 360, height: 640 }
}

/** Switches the window between the full app, a small always-on-top timer, and a mid-size panel. */
function applyWindowMode(mode: WindowMode): void {
  const win = mainWindow
  if (!win || mode === currentMode) return
  const animate = process.platform === 'darwin' && win.isVisible()
  win.setMinimumSize(300, 150)
  positions[currentMode] = win.getBounds()
  if (currentMode === 'normal') normalBounds = win.getBounds()

  if (mode === 'normal') {
    win.setAlwaysOnTop(false)

    win.setWindowButtonVisibility?.(true)
    if (normalBounds) win.setBounds(visibleBounds(mode) ?? normalBounds, animate)
    else win.setSize(1320, 860, true)
  } else {
    const { width, height } = MODE_SIZE[mode]

    win.setWindowButtonVisibility?.(false)
    const { workArea } = screen.getDisplayNearestPoint(win.getBounds())
    win.setBounds(
      visibleBounds(mode) ?? {
        x: workArea.x + workArea.width - width - 24,
        y: workArea.y + 24,
        width,
        height
      },
      animate
    )
    win.setAlwaysOnTop(true, 'floating')
  }
  currentMode = mode
  const finish = (): void => {
    if (currentMode !== mode || win.isDestroyed()) return
    const min = mode === 'normal' ? { width: 1040, height: 700 } : MODE_SIZE[mode]
    win.setMinimumSize(min.width, min.height)
  }
  if (animate) setTimeout(finish, 350)
  else finish()
  win.webContents.send('tray:action', 'window:' + mode)
}

function registerIpc(): void {
  registerSoundFolder()
  ipcMain.handle('window:mode', () => currentMode)
  const inbox = join(ICLOUD_ROOT, 'WGU Pacer', 'Inbox')
  ipcMain.handle('inbox:open', async () => {
    if (!existsSync(ICLOUD_ROOT) || !tesseractPath()) return false
    await mkdir(inbox, { recursive: true })
    return !(await shell.openPath(inbox))
  })
  ipcMain.handle('ocr:scan', async (_e, bytes: Uint8Array) => {
    if (!(bytes instanceof Uint8Array) || !bytes.length || bytes.length > 20000000)
      throw Error('Invalid image size')
    const hash = createHash('sha256').update(bytes).digest('hex')
    return { hash, text: await runOcr(bytes) }
  })
  ipcMain.handle('inbox:next', async (_e, seen: string[]) => {
    const files = await readdir(inbox, { withFileTypes: true })
    const handled = new Set(seen)
    for (const file of files) {
      if (!file.isFile() || !/[.](png|jpe?g|webp)$/i.test(file.name)) continue
      const path = join(inbox, file.name)
      const info = await stat(path)
      if (!info.size || info.size > 20000000 || Date.now() - info.mtimeMs < 2000) continue
      const key = createHash('sha256')
        .update(file.name + ':' + info.size + ':' + info.mtimeMs)
        .digest('hex')
      if (handled.has(key)) continue
      const bytes = await readFile(path)
      const hash = createHash('sha256').update(bytes).digest('hex')
      if (handled.has(hash)) return { key, hash, name: file.name, text: '', duplicate: true }
      return {
        key,
        hash,
        name: file.name,
        preview:
          'data:image/' +
          (file.name.toLowerCase().endsWith('.png')
            ? 'png'
            : file.name.toLowerCase().endsWith('.webp')
              ? 'webp'
              : 'jpeg') +
          ';base64,' +
          bytes.toString('base64'),
        text: await runOcr(bytes).catch(() => ''),
        duplicate: false
      }
    }
    return null
  })
  ipcMain.handle('ocr:available', () => tesseractPath() !== null)

  ipcMain.handle('window:set-mode', (_e, mode: WindowMode) => applyWindowMode(mode))

  ipcMain.handle('ocr:pick', async () => {
    const res = await dialog.showOpenDialog({
      properties: ['openFile'],
      filters: [
        { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'tiff', 'bmp'] }
      ]
    })
    if (res.canceled || !res.filePaths[0]) return null
    try {
      return await runOcr(res.filePaths[0])
    } catch {
      return ''
    }
  })

  ipcMain.handle('ocr:clipboard', async () => {
    const items = await clipboard.read()
    for (const item of items) {
      const type = item.types.find((t) => t.startsWith('image/'))
      if (!type) continue
      const blob = (await item.getType(type)) as Blob
      const buf = Buffer.from(await blob.arrayBuffer())
      return runOcr(buf).catch(() => '')
    }
    return null
  })

  ipcMain.handle('data:recover', async () => {
    const selected = await dialog.showOpenDialog({
      title: 'Choose a Pacer backup',
      defaultPath: backupDir(),
      properties: ['openFile'],
      filters: [{ name: 'Pacer backup', extensions: ['json'] }]
    })
    if (selected.canceled || !selected.filePaths[0]) return null
    const candidate = JSON.parse(await readFile(selected.filePaths[0], 'utf8'))
    if (
      !candidate ||
      candidate.version !== 1 ||
      !Array.isArray(candidate.courses) ||
      !candidate.settings
    )
      throw Error('Invalid backup')
    const choice = await dialog.showMessageBox({
      type: 'question',
      buttons: ['Cancel', 'Restore backup'],
      cancelId: 0,
      defaultId: 0,
      message: 'Restore this plan?',
      detail: 'Pacer will preserve the current file alongside it and start with an idle timer.'
    })
    if (choice.response !== 1) return null
    await copyFile(
      dataPath(),
      join(dataDir(), 'pacer-before-recovery-' + Date.now() + '.json'),
      constants.COPYFILE_EXCL
    )
    return candidate
  })
  ipcMain.handle('data:load', async () => {
    try {
      const raw = await readFile(dataPath(), 'utf8')
      const data = JSON.parse(raw)
      if (!data || data.version !== 1 || !Array.isArray(data.courses) || !data.settings)
        throw Error('Invalid or unsupported data')
      await dailyBackup()
      return data
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
      throw error
    }
  })

  ipcMain.handle('data:save', (_e, data: unknown) => {
    saveChain = saveChain
      .catch(() => {})
      .then(async () => {
        await mkdir(dataDir(), { recursive: true })
        const tmp = dataPath() + '.tmp'
        await writeFile(tmp, JSON.stringify(data, null, 2), 'utf8')
        await rename(tmp, dataPath())
        void copyToIcloud()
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

  ipcMain.handle('notify', (_e, title: string, body: string, destination = 'dashboard') => {
    if (!Notification.isSupported()) return
    const n = new Notification({ title, body, silent: false })
    n.on('click', () => {
      showWindow()
      mainWindow?.webContents.send('tray:action', 'go:' + destination)
    })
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
  applyWindowMode('normal')
  mainWindow.webContents.send('tray:action', 'window:normal')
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

  try {
    const layout = JSON.parse(readFileSync(layoutFile(), 'utf8'))
    Object.assign(positions, layout.positions)
    const normal = visibleBounds('normal')
    if (normal) mainWindow.setBounds(normal)
    if (layout.currentMode === 'mini' || layout.currentMode === 'compact')
      applyWindowMode(layout.currentMode)
  } catch {
    /* first launch */
  }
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

app.on('before-quit', (event) => {
  if (quitting) return
  event.preventDefault()
  rememberWindow()
  saveChain.then(
    () => {
      quitting = true
      app.quit()
    },
    () => {
      if (
        dialog.showMessageBoxSync({
          message: 'Latest changes could not be saved.',
          buttons: ['Stay open', 'Quit anyway'],
          cancelId: 0
        }) === 1
      ) {
        quitting = true
        app.quit()
      } else showWindow()
    }
  )
})

app.on('will-quit', () => {
  globalShortcut.unregisterAll()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
