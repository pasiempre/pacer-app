import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  MenuItemConstructorOptions,
  nativeImage,
  screen,
  Tray
} from 'electron'

interface TrayPayload {
  title: string
  image: string
  lines: string[]
  timer: 'idle' | 'running' | 'paused'
  panel: unknown
}

const PANEL_WIDTH = 320
const PANEL_HEIGHT = 496

let tray: Tray | null = null
let panel: BrowserWindow | null = null
let menu: Menu | null = null
let lastMenuKey = ''
let lastPanel: unknown = null
/** When the panel was last hidden, so a tray click that dismissed it via blur doesn't reopen it. */
let lastPanelHiddenAt = 0

export function setupTray(
  getWindow: () => BrowserWindow | null,
  showWindow: () => void,
  loadPanel: (win: BrowserWindow) => void,
  preload: string
): void {
  tray = new Tray(nativeImage.createEmpty())
  tray.setToolTip('WGU Pacer')
  tray.setTitle(' Pacer')

  const send = (action: string): void => {
    getWindow()?.webContents.send('tray:action', action)
  }

  const createPanel = (): BrowserWindow => {
    const win = new BrowserWindow({
      width: PANEL_WIDTH,
      height: PANEL_HEIGHT,
      show: false,
      frame: false,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      skipTaskbar: true,
      alwaysOnTop: true,
      backgroundColor: '#000000',
      webPreferences: { preload, sandbox: false, backgroundThrottling: false }
    })
    win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })
    win.on('hide', () => {
      lastPanelHiddenAt = Date.now()
    })
    win.on('blur', () => win.hide())
    win.webContents.on('did-finish-load', () => {
      if (lastPanel) win.webContents.send('tray:panel', lastPanel)
    })
    loadPanel(win)
    return win
  }

  const togglePanel = (): void => {
    if (!tray) return
    panel ??= createPanel()
    if (panel.isVisible()) {
      panel.hide()
      return
    }
    // Clicking the tray while the panel is open fires blur → hide first, so by here it already
    // looks closed. If it was hidden a moment ago, treat this click as the dismiss and stop.
    if (Date.now() - lastPanelHiddenAt < 300) return
    const b = tray.getBounds()
    const area = screen.getDisplayMatching(b).workArea
    const x = Math.round(
      Math.min(
        Math.max(b.x + b.width / 2 - PANEL_WIDTH / 2, area.x + 8),
        area.x + area.width - PANEL_WIDTH - 8
      )
    )
    panel.setPosition(x, Math.round(b.y + b.height + 6), false)
    panel.show()
    panel.focus()
  }

  tray.on('click', togglePanel)
  tray.on('right-click', () => {
    if (menu) tray?.popUpContextMenu(menu)
  })

  ipcMain.on('tray:panel-action', (_e, action: string) => {
    panel?.hide()
    if (action === 'open') showWindow()
    else if (action === 'quit') app.quit()
    else {
      if (action.startsWith('focus:')) showWindow()
      send(action)
    }
  })

  ipcMain.on('tray:update', (_e, p: TrayPayload) => {
    if (!tray) return
    const buf = Buffer.from(p.image.replace(/^data:image\/png;base64,/, ''), 'base64')
    const img = nativeImage.createFromBuffer(buf, { scaleFactor: 2 })
    img.setTemplateImage(true)
    tray.setImage(img)
    tray.setTitle(p.title ? ` ${p.title}` : '', { fontType: 'monospacedDigit' })

    lastPanel = p.panel
    if (panel && !panel.isDestroyed()) panel.webContents.send('tray:panel', p.panel)

    const menuKey = JSON.stringify([p.lines, p.timer])
    if (menuKey === lastMenuKey) return
    lastMenuKey = menuKey

    const timerItems: MenuItemConstructorOptions[] =
      p.timer === 'idle'
        ? [
            {
              label: 'Start focus block',
              accelerator: 'Ctrl+Alt+Space',
              click: () => {
                showWindow()
                send('start-focus')
              }
            }
          ]
        : [
            {
              label: p.timer === 'running' ? 'Pause timer' : 'Resume timer',
              accelerator: 'Ctrl+Alt+Space',
              click: () => send('toggle-timer')
            },
            { label: 'Stop and log time', click: () => send('stop-timer') }
          ]

    menu = Menu.buildFromTemplate([
      ...p.lines.map((label) => ({ label, enabled: false })),
      { type: 'separator' },
      ...timerItems,
      {
        label: 'Open Focus mode',
        click: () => {
          showWindow()
          send('open-focus')
        }
      },
      { label: 'Open WGU Pacer', click: showWindow },
      { type: 'separator' },
      { label: 'Quit WGU Pacer', role: 'quit' }
    ])
  })

  app.on('before-quit', () => {
    panel?.destroy()
    panel = null
    tray?.destroy()
    tray = null
  })
}
