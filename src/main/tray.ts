import {
  app,
  BrowserWindow,
  ipcMain,
  Menu,
  MenuItemConstructorOptions,
  nativeImage,
  Tray
} from 'electron'

interface TrayPayload {
  title: string
  image: string
  lines: string[]
  timer: 'idle' | 'running' | 'paused'
}

let tray: Tray | null = null
let lastMenuKey = ''

export function setupTray(getWindow: () => BrowserWindow | null, showWindow: () => void): void {
  tray = new Tray(nativeImage.createEmpty())
  tray.setToolTip('WGU Pacer')
  tray.setTitle(' Pacer')

  const send = (action: string): void => {
    getWindow()?.webContents.send('tray:action', action)
  }

  ipcMain.on('tray:update', (_e, p: TrayPayload) => {
    if (!tray) return
    const buf = Buffer.from(p.image.replace(/^data:image\/png;base64,/, ''), 'base64')
    tray.setImage(nativeImage.createFromBuffer(buf, { scaleFactor: 2 }))
    tray.setTitle(` ${p.title}`, { fontType: 'monospacedDigit' })

    const menuKey = JSON.stringify([p.lines, p.timer])
    if (menuKey === lastMenuKey) return
    lastMenuKey = menuKey

    const timerItems: MenuItemConstructorOptions[] =
      p.timer === 'idle'
        ? [
            {
              label: 'Start focus block',
              accelerator: 'Ctrl+Alt+Space',
              click: () => send('toggle-timer')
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

    tray.setContextMenu(
      Menu.buildFromTemplate([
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
    )
  })

  app.on('before-quit', () => {
    tray?.destroy()
    tray = null
  })
}
