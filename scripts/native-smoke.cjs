// Run with Electron after npm run build. The profile, plan and layout below are disposable.
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const assert = require('node:assert/strict')
const dir = fs.mkdtempSync(join(tmpdir(), 'pacer-native-'))
app.setPath('userData', dir)
const music = join(dir, 'Sound test')
fs.mkdirSync(music)
fs.copyFileSync('src/renderer/src/assets/audio/wind.ogg', join(music, 'Test loop #1.ogg'))
fs.writeFileSync(join(music, 'ignored.txt'), '')
fs.writeFileSync(join(dir, 'sound-folder.json'), JSON.stringify(music))
const file = join(dir, 'pacer-data.json')
const layout = join(dir, 'window-layout.json')
fs.writeFileSync(
  file,
  JSON.stringify({
    version: 1,
    courses: [],
    sessions: [],
    settings: {
      ambientSound: 'off',
      muteAlerts: true,
      muteTimers: true,
      launchAtLogin: false,
      checkInHour: null
    }
  })
)
fs.writeFileSync(
  layout,
  JSON.stringify({
    currentMode: 'compact',
    positions: { normal: { x: 50, y: 70, width: 1110, height: 740 } }
  })
)
const wait = (ms) => new Promise((done) => setTimeout(done, ms))
app.on('will-quit', () => {
  assert.equal(JSON.parse(fs.readFileSync(layout)).currentMode, 'mini')
  console.log('Layout saved on quit')
})
require('../out/main/index.js')
app
  .whenReady()
  .then(async () => {
    await wait(2000)
    assert.equal(app.getPath('userData'), dir)
    const win = BrowserWindow.getAllWindows().find((w) => !w.webContents.getURL().endsWith('#tray'))
    win.webContents.setAudioMuted(true)
    const js = (code) => win.webContents.executeJavaScript(code)
    assert.equal(win.getBounds().width, 360)
    assert.ok(await js("document.body.innerText.includes('WGU PACER')"))
    await js("window.api.trayPanelAction('open')")
    await wait(800)
    assert.equal(win.getBounds().width, 1110)
    assert.ok(await js("!!document.querySelector('nav')"))
    console.log('Restored compact, then opened full size from tray')
    const mini = async () => {
      await js('document.querySelector("button[title*=always-on-top]").click()')
      await wait(700)
      assert.equal(win.getBounds().width, 300)
    }
    await mini()
    await js("window.api.trayPanelAction('focus:review')")
    await wait(800)
    assert.equal(win.getBounds().width, 1110)
    assert.ok(await js("!!document.querySelector('canvas')"))
    assert.ok(JSON.parse(fs.readFileSync(file)).runningBlock)
    assert.ok(fs.readdirSync(join(dir, 'backups')).length)
    console.log('Tray focus, data write and backup verified')
    await js(
      "window.tracks=[]; window.Audio=class extends Audio{constructor(url){super(url);window.tracks.push(this)}};[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Sound studio')).click()"
    )
    await wait(400)
    const press = async (title) => {
      await js(
        `[...document.querySelectorAll('dialog button')].find(b=>b.textContent.trim()===${JSON.stringify(title)}).click()`
      )
      await wait(300)
    }
    await press('Folder')
    await press('Test loop #1.ogg')
    await wait(1250)
    assert.ok(await js('tracks.at(-1).currentTime>0'))
    await press('Replace…')
    await press('Rain')
    assert.equal(
      JSON.parse(fs.readFileSync(file)).settings.replacements.rain,
      'local:Test loop #1.ogg'
    )
    await press('Restore')
    assert.equal(JSON.parse(fs.readFileSync(file)).settings.replacements.rain, undefined)
    await js("document.querySelector('dialog header button').click()")
    console.log('Local playback, replacement and restore verified')
    if (await js('window.api.ocrAvailable()')) {
      const draft = await js(
        `(async()=>{const c=document.createElement('canvas');c.width=650;c.height=180;const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,650,180);g.fillStyle='black';g.font='42px Arial';g.fillText('Screen Time',45,65);g.fillText('4h 12m',45,125);const b=await new Promise(resolve=>c.toBlob(resolve));return window.api.scanImage(new Uint8Array(await b.arrayBuffer()))})()`
      )
      assert.match(draft.text, /Screen Time/i)
      assert.equal(draft.hash.length, 64)
      console.log('Local Tesseract image recognition verified')
    }
    await js('window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))')
    await wait(1200)
    await mini()
    app.quit()
  })
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
