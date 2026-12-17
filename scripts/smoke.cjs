const { app, BrowserWindow, ipcMain, session } = require('electron')
const { mkdtempSync } = require('node:fs')
const { tmpdir } = require('node:os')
const { join, resolve } = require('node:path')
const bundle = process.env.PACER_TEST_BUNDLE ?? '.'
const assert = require('node:assert/strict')
app.setPath('userData', mkdtempSync(join(tmpdir(), 'pacer-test-')))
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
app
  .whenReady()
  .then(async () => {
    session.defaultSession.webRequest.onBeforeRequest({ urls: ['https://*/*'] }, (_, done) =>
      done({ cancel: true })
    )
    const win = new BrowserWindow({
      show: false,
      width: 1320,
      height: 860,
      frame: false,
      webPreferences: {
        backgroundThrottling: false,
        preload: resolve(bundle, 'out/preload/index.js'),
        sandbox: false
      }
    })
    win.webContents.setAudioMuted(true)
    let saved = null
    let mode = 'normal'
    const errors = []
    win.webContents.on('console-message', (_e, d) => {
      if (d.level === 'error' && !d.message.includes('ERR_BLOCKED')) errors.push(d.message)
    })
    ipcMain.handle('data:load', () => saved)
    ipcMain.handle('data:save', (_, v) => {
      saved = v
    })
    ipcMain.handle('window:mode', () => mode)
    ipcMain.handle('window:set-mode', (_, v) => {
      mode = v
      win.setSize(...{ normal: [1320, 860], mini: [300, 150], compact: [360, 640] }[mode])
    })
    ipcMain.handle('notify', () => undefined)
    ipcMain.handle('inbox:next', (_, seen) =>
      seen.includes('foo')
        ? null
        : {
            key: 'foo',
            hash: 'bar',
            name: 'example.png',
            text: 'Oatmeal\nCalories 300\nProtein 12g',
            duplicate: false
          }
    )
    ipcMain.handle('sounds:folder', () => ({ name: '', tracks: [] }))
    let scanCount = 0
    ipcMain.handle('ocr:scan', () => {
      scanCount++
      return {
        text: scanCount === 1 ? 'Screen Time 4h 12m' : 'Time Asleep 7h 20m',
        hash: scanCount === 1 ? 'first' : 'second'
      }
    })
    ipcMain.handle('ocr:available', () => true)
    const js = (code) => win.webContents.executeJavaScript(code)
    const click = async (text) => {
      await js(
        `[...document.querySelectorAll('button,summary')].find(x=>x.textContent.trim()===${JSON.stringify(text)}).click()`
      )
      await wait(950)
    }
    await win.loadFile(resolve(bundle, 'out/renderer/index.html'))
    await wait(1300)
    assert.ok(saved)
    saved.youtube.playlistUrl = 'PL1234567890'
    saved.settings.ambientSound = 'off'
    saved.settings.inbox = true
    saved.books = [{ id: 'one', title: 'Test book', status: 'reading', pages: 240 }]
    await win.loadFile(resolve(bundle, 'out/renderer/index.html'))
    await wait(1200)
    assert.ok(await js('document.body.innerText.includes("example.png")'))
    assert.deepEqual(saved.nutrition, {})
    await click('Add food entry')
    assert.equal(Object.values(saved.nutrition)[0][0].calories, 300)
    assert.ok(saved.settings.processed.includes('bar'))
    const { format, subDays } = require('date-fns')
    const date = (d) => format(subDays(new Date(), d), 'yyyy-MM-dd')
    await js(`(async()=>{
      const c=document.createElement('canvas');c.width=350;c.height=170
      const g=c.getContext('2d');g.fillStyle='white';g.fillRect(0,0,350,170);g.fillStyle='black';g.font='26px Arial';g.fillText('Screen Time',25,60);g.fillText('4h 12m',25,110)
      const blob=await new Promise(resolve=>c.toBlob(resolve))
      const list=new DataTransfer()
      for(const name of ['phone.png','sleep.png'])list.items.add(new File([blob],name,{type:'image/png'}))
      const el=document.querySelector('input[aria-label="Choose screenshots"]')
      el.files=list.files
      el.dispatchEvent(new Event('change',{bubbles:true}))
    })()`)
    await wait(550)
    assert.ok(await js("document.body.innerText.includes('2 to review')"))
    if (process.env.PACER_CAPTURE)
      require('node:fs').writeFileSync(
        join(process.env.PACER_CAPTURE, 'Inbox.png'),
        (await win.webContents.capturePage()).toPNG()
      )
    await click('Save daily total')
    assert.equal(saved.measurements[date(0)].screenMinutes, 252)
    assert.ok(await js("document.body.innerText.includes('sleep.png')"))
    await click('Save daily total')
    assert.equal(saved.measurements[date(0)].sleepMinutes, 440)
    assert.equal(saved.measurements[date(0)].screenMinutes, 252)
    assert.deepEqual(saved.settings.processed.slice(-2), ['first', 'second'])
    await js(
      `(async()=>{const dt=new DataTransfer();dt.items.add(new File([await new Promise(r=>document.createElement('canvas').toBlob(r))],'duplicate.png',{type:'image/png'}));window.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt}))})()`
    )
    await wait(400)
    assert.ok(await js("document.body.innerText.includes('already been reviewed')"))
    await click('Skip image')
    assert.equal(saved.measurements[date(0)].sleepMinutes, 440)
    saved.measurements = {}
    for (let i = 1; i < 26; i++) {
      saved.measurements[date(i)] = {
        sleepMinutes: 330 + ((i * 13) % 160),
        screenMinutes: (i * 23) % 300,
        activeKcal: 201 + ((i * 27) % 410),
        ...(i % 2 ? { fastMinutes: 660 + i * 7 } : {})
      }
    }
    for (const d of [1, 2, 4, 6, 9]) {
      saved.workouts[date(d)] = d % 2 ? ['Core', 'Legs'] : ['Chest', 'Triceps']
      saved.workoutMeta[date(d)] = {
        minutes: 20 + d * 6,
        sets: [{ id: 'a' + d, name: 'Bench press', reps: 10, weight: 105 - d, unit: 'lb' }]
      }
      saved.nutrition[date(d)] = [
        {
          id: 'b' + d,
          name: 'Lunch',
          calories: 1100 + 120 * d,
          protein: 100 + d,
          carbs: 120,
          fat: 40
        }
      ]
    }
    await win.loadFile(resolve(bundle, 'out/renderer/index.html'))
    await wait(1200)
    for (const label of process.env.STUDIO_ONLY
      ? []
      : [
          'Courses',
          'Journal',
          'Calendar',
          'Insights',
          'Settings',
          'Today',
          'Reading',
          'Study',
          'Workouts',
          'Nutrition',
          'All',
          'Compact',
          'Study playlist',
          'Mini'
        ]) {
      await click(label)
      const text = await js('document.body.innerText')
      assert.ok(text.length > 10, label)
      console.log(
        label,
        await js('[innerWidth,innerHeight,document.body.scrollWidth]'),
        text.slice(0, 30).replaceAll('\n', ' ')
      )
      const capture = async () => {
        if (process.env.PACER_CAPTURE)
          require('node:fs').writeFileSync(
            join(process.env.PACER_CAPTURE, label + '.png'),
            (await win.webContents.capturePage()).toPNG()
          )
      }
      if (label === 'Courses') {
        await click('Adjust schedule')
        const hours = saved.settings.weeklyHours
        await js(
          `(()=>{const el=document.querySelector('main input[type=range]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'50');el.dispatchEvent(new Event('input',{bubbles:true}))})()`
        )
        await wait(250)
        assert.equal(saved.settings.weeklyHours, hours)
        await capture()
        await click('Discard')
      }
      if (label === 'Journal') {
        await js(
          `(()=>{const el=document.querySelector('main textarea');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Morning study worked well');el.dispatchEvent(new Event('input',{bubbles:true}))})()`
        )
        await wait(200)
        await click('Save note')
        assert.equal(saved.settings.journal[0].text, 'Morning study worked well')
        await click('Add recall question')
        await js(
          `(()=>{const el=document.querySelector('input[placeholder^="What question"]');Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,'What worked?');el.dispatchEvent(new Event('input',{bubbles:true}))})()`
        )
        await wait(150)
        await click('Queue for review')
        await click('Practice recall')
        assert.ok(!(await js("document.body.innerText.includes('Morning study worked well')")))
        await click('Reveal original')
        assert.ok(await js("document.body.innerText.includes('Morning study worked well')"))
        await click('Review in 3d')
        await click('Back to journal')
        await capture()
      }
      if (label === 'Today') {
        assert.ok(
          await js(
            `(()=>{const l=document.querySelector('main svg line[x1="170"]');if(!l)return false;const p=new DOMPoint(170,178);const a=p.matrixTransform(l.getScreenCTM()),b=p.matrixTransform(l.ownerSVGElement.getScreenCTM());return Math.hypot(a.x-b.x,a.y-b.y)<1})()`
          )
        )
        await click('Log pages')
        await js(
          `document.querySelector('input[aria-label="Current page for Test book"]').scrollIntoView({block:'center'})`
        )
        await wait(300)
        if (process.env.PACER_CAPTURE)
          require('node:fs').writeFileSync(
            join(process.env.PACER_CAPTURE, 'Reading.png'),
            (await win.webContents.capturePage()).toPNG()
          )
        await js("document.querySelector('main').scrollTop=0")
        assert.equal(saved.books[0].page, 10)
        assert.equal(saved.books[0].readingLog[date(0)], 10)
      }
      if (label === 'Reading') {
        assert.equal(await js('document.querySelectorAll(".daybar").length'), 14)
        assert.ok(text.includes('10 pages'))
        await js("document.querySelector('main').scrollTop=220")
        await wait(300)
        await capture()
      }
      if (label === 'Study') {
        await js('document.querySelector("main").scrollTop=220')
        await click('Edit week')
        assert.equal(
          await js('document.querySelectorAll("input[aria-label$=\'planned minutes\']").length'),
          7
        )
        await click('Done')
        await click('Plan remaining hours')
        assert.ok(!saved.settings.plans)
        await capture()
        await click('Save plan')
        assert.ok(saved.settings.plans[date(0)])
        await click('15m')
        await click('Start 15m')
        assert.equal(saved.runningBlock.durationMs, 900000)
        await js('window.realTime=Date.now; Date.now=()=>window.realTime()+62000; true')
        await wait(400)
        assert.ok(await js('/\\d+:\\d+:\\d+ [/]/.test(document.body.innerText)'))
        win.webContents.send('tray:action', 'stop-timer')
        await wait(350)
        await js('Date.now=window.realTime; true')
        await click('Study · Reflect on last block')
        await js(`document.querySelector('button[aria-label="Energy 4"]').click()`)
        await js(
          `(()=>{const el=document.querySelector('textarea[placeholder="What helped? Where to resume?"]');Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'Start with the last section');el.dispatchEvent(new Event('input',{bubbles:true}))})()`
        )
        await wait(300)
        if (process.env.PACER_CAPTURE)
          require('node:fs').writeFileSync(
            join(process.env.PACER_CAPTURE, 'Focus.png'),
            (await win.webContents.capturePage()).toPNG()
          )
        await click('Save reflection')
        assert.equal(saved.sessions.at(-1).energy, 4)
        assert.equal(saved.sessions.at(-1).reflection, 'Start with the last section')
        await js('window.dispatchEvent(new KeyboardEvent("keydown",{key:"Escape"}))')
        await wait(1100)
      }
      if (label === 'Insights') {
        assert.equal(
          await js('document.querySelectorAll("button[aria-label^=Activity]").length'),
          28
        )
        await js('document.querySelectorAll("button[aria-label^=Activity]")[26].click()')
        await wait(250)
        assert.ok(await js('document.body.innerText.includes("1,220 kcal")'))
        if (process.env.PACER_CAPTURE)
          require('node:fs').writeFileSync(
            join(process.env.PACER_CAPTURE, 'Patterns.png'),
            (await win.webContents.capturePage()).toPNG()
          )
        await click('Phone')
        await click('14 days')
        assert.equal(
          await js('document.querySelectorAll("button[aria-label^=Activity]").length'),
          14
        )
        await click('Open day')
        assert.ok(await js('document.body.innerText.includes("Phone (min)")'))
      }
      if (label === 'Calendar') {
        assert.ok(text.includes('300 kcal'))
        await click('Week')
        await click('Month')
        await js("document.querySelector('main [role=button]').click()")
        await wait(300)
        assert.ok(await js("document.body.innerText.includes('Study blocks')"))
        await js(
          "[...document.querySelectorAll('main button')].find(b=>b.textContent.trim()==='Today').click()"
        )
        await wait(300)
        await click('30m')
        assert.equal(saved.sessions.at(-1).minutes, 30)
      }
      if (label === 'Settings') await click('Today cards and weekly goals')
      if (label === 'Nutrition' || label === 'Workouts') {
        assert.ok(text.includes('Scan screenshot'))
        await click('Import CSV / XML')
        assert.ok(await js("!!document.querySelector('input[type=file]')"))
        assert.equal(await js('document.querySelectorAll(".daybar").length'), 7)
        await js("document.querySelector('main').scrollTop=220")
        await wait(350)
        if (process.env.PACER_CAPTURE)
          require('node:fs').writeFileSync(
            join(process.env.PACER_CAPTURE, label + '.png'),
            (await win.webContents.capturePage()).toPNG()
          )
        await click('28 days')
        assert.equal(await js('document.querySelectorAll(".daybar").length'), 28)
        await js("document.querySelectorAll('.daybar')[26].click()")
        await wait(250)
        assert.equal(
          await js("document.querySelectorAll('.daybar')[26].getAttribute('aria-pressed')"),
          'true'
        )
        if (label === 'Nutrition') {
          await click('↻ Lunch')
          await click('1.5×')
          assert.ok(await js('document.body.innerText.includes("After adding")'))
          await click('Add')
          assert.equal(saved.nutrition[date(1)].at(-1).calories, 1830)
          assert.equal(saved.nutrition[date(0)].length, 1)
        } else {
          await click('Cardio')
          assert.ok(saved.workouts[date(1)].includes('Cardio'))
          assert.ok(!saved.workouts[date(0)])
        }
        await click('7 days')
      }
      if (label === 'Workouts') {
        await js(
          "document.querySelector('button[aria-expanded] strong')?.closest('button')?.click()"
        )
        await js("document.querySelector('input[name=hours]').value='7'")
        await click('Save total')
        assert.equal(saved.measurements[date(0)].sleepMinutes, 420)
        await js(
          "[...document.querySelectorAll('main button')].find(b=>b.textContent.startsWith('Fasting')).click()"
        )
        await js(
          "document.querySelector('input[name=start]').value='" +
            format(new Date(Date.now() - 7200000), "yyyy-MM-dd'T'HH:mm") +
            "'"
        )
        await click('Start fast')
        await click('End and log today')
        assert.ok(saved.measurements[date(0)].fastMinutes >= 120)
        await js('document.querySelector("main details summary").click()')
        assert.ok(await js('document.body.innerText.includes("Add set")'))
      }
      if (label === 'Study playlist') {
        assert.ok(text.includes('today') && text.includes('week'))
        assert.ok(
          await js('document.querySelector("iframe").getBoundingClientRect().bottom<=innerHeight')
        )
      }
    }
    win.webContents.send('tray:action', 'window:normal')
    win.setSize(1320, 860)
    await wait(650)
    win.webContents.send('tray:action', 'start-focus')
    await wait(900)
    assert.equal(saved.runningBlock.status, 'running')
    assert.ok(await js('!!document.querySelector("canvas")'))
    await js(
      "[...document.querySelectorAll('button')].find(b=>b.textContent.includes('Sound studio')).click()"
    )
    await wait(400)
    await js(
      "[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith('Rain canopy')).click()"
    )
    await wait(1200)
    assert.equal(saved.settings.ambientSound, 'rain')
    assert.equal(saved.settings.layer, 'forest')
    await js(
      'window.tracks=[]; window.Audio=class extends Audio{constructor(url){super(url);window.tracks.push(this)}};true'
    )
    for (const title of [
      'First light',
      'Open air',
      'Coastal fire',
      'Quiet café',
      'Woodland dusk'
    ]) {
      await js(
        `[...document.querySelectorAll('dialog .studio-row')].find(b=>b.textContent.startsWith('${title}')).click()`
      )
      await wait(1450)
      const played = await js('tracks.map(t=>[t.src,t.currentTime,t.error?.message])')
      assert.ok(played.at(-1)?.[1] > 0, JSON.stringify(played))
    }
    assert.equal(await js('tracks.length'), 6)
    await js('document.querySelector(\'dialog button[aria-label="Mute studio"]\').click()')
    await wait(300)
    assert.equal(saved.settings.ambientVolume, 0)
    await js('document.querySelector(\'dialog button[aria-label="Unmute studio"]\').click()')
    await wait(350)
    assert.ok(saved.settings.ambientVolume > 0)
    if (process.env.PACER_CAPTURE)
      require('node:fs').writeFileSync(
        join(process.env.PACER_CAPTURE, 'Studio.png'),
        (await win.webContents.capturePage()).toPNG()
      )
    win.setSize(360, 640)
    await wait(450)
    assert.ok(await js("document.querySelector('dialog').scrollWidth<=360"))
    if (process.env.PACER_CAPTURE)
      require('node:fs').writeFileSync(
        join(process.env.PACER_CAPTURE, 'Narrow.png'),
        (await win.webContents.capturePage()).toPNG()
      )
    await js("document.querySelector('dialog header button').click()")
    await wait(200)
    assert.ok(await js("!document.querySelector('dialog')"))
    assert.deepEqual(errors, [])
    app.exit(0)
  })
  .catch((error) => {
    console.error(error)
    app.exit(1)
  })
