// Render the production graphs offline, with no audio device or user data.
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
const ts = require('typescript')
const os = require('node:os')
const path = require('node:path')
app.setPath('userData', fs.mkdtempSync(path.join(os.tmpdir(), 'pacer-audio-')))
app
  .whenReady()
  .then(async () => {
    const win = new BrowserWindow({ show: false })
    await win.loadURL('about:blank')
    const js = ts.transpileModule(fs.readFileSync('src/renderer/src/lib/ambient.ts', 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
    }).outputText
    const result = await win.webContents.executeJavaScript(`(async()=>{
const rows=[]
for(const kind of ['rain','forest','night','cafe','fire','ocean','drone']){
const sr=44100
const ctx=new OfflineAudioContext(2,sr*7,sr)
const resume=ctx.resume.bind(ctx)
ctx.resume=()=>Promise.resolve()
const AudioContext=function(){return ctx}
let pending
function setTimeout(cb){pending=cb}
function clearTimeout(){pending=null}
const exports={}
${js}
exports.ambient.play(kind,1)
pending()
const fade=ctx.suspend(3).then(()=>{exports.ambient.play(kind==='rain'?'forest':'rain',1);return resume()})
const change=ctx.suspend(3.72).then(()=>{pending();return resume()})
const output=await ctx.startRendering()
await Promise.all([fade,change])
function peak(a,b){
let max=0
for(let i=0;i<2;i++){
const samples=output.getChannelData(i)
for(let j=Math.floor(a*sr);j<b*sr;j++)max=Math.max(max,Math.abs(samples[j]))
}
return +max.toFixed(5)
}
rows.push({kind,start:peak(0,.08),steady:peak(2,3),switch:peak(3.7,3.79),after:peak(6,7),peak:peak(0,7)})
}
return rows})()`)
    console.table(result)
    if (
      result.some((r) => !(r.peak < 1 && r.steady > 0 && r.start < r.steady && r.switch < r.after))
    )
      throw Error('Audio envelope out of range')
    const dir = 'src/renderer/src/assets/audio'
    const levels = []
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.ogg'))) {
      const base64 = fs.readFileSync(path.join(dir, file)).toString('base64')
      const stats = await win.webContents.executeJavaScript(`(async()=>{
        const ctx=new OfflineAudioContext(2,1,44100)
        const buf=await ctx.decodeAudioData(Uint8Array.fromBase64('${base64}').buffer)
        let peak=0,sum=0
        for(let c=0;c<buf.numberOfChannels;c++){
          const samples=buf.getChannelData(c)
          for(let i=0;i<samples.length;i++){const v=samples[i];sum+=v*v;peak=Math.max(peak,Math.abs(v))}
        }
        return {duration:Math.round(buf.duration),peak:peak.toFixed(4),rms:Math.sqrt(sum/(buf.length*buf.numberOfChannels)).toFixed(4)}
      })()`)
      if (!(stats.duration > 1 && +stats.rms > 0)) throw Error('Empty recording ' + file)
      levels.push({ file, ...stats })
    }
    console.table(levels)
    app.exit(0)
  })
  .catch((e) => {
    console.error(e)
    app.exit(1)
  })
