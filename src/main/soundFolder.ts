import { app, dialog, ipcMain, shell } from 'electron'
import { basename, join } from 'path'
import { readFile, readdir, writeFile } from 'fs/promises'
import { pathToFileURL } from 'url'

// Keep this Mac's folder reference out of the synced plan. Never accept paths from the renderer.
export function registerSoundFolder(): void {
  const config = join(app.getPath('userData'), 'sound-folder.json')
  ipcMain.handle('sounds:folder', async (_e, action: string) => {
    let folder: string = await readFile(config, 'utf8')
      .then((s) => JSON.parse(s))
      .catch(() => '')
    if (action === 'choose') {
      const selection = await dialog.showOpenDialog({
        title: 'Choose your sound folder',
        properties: ['openDirectory']
      })
      if (selection.canceled) return null
      folder = selection.filePaths[0]
    }
    if (action === 'forget') folder = ''
    if (action === 'show' && folder && (await shell.openPath(folder)))
      throw Error('Cannot open folder')
    const tracks = folder
      ? (await readdir(folder, { withFileTypes: true }))
          .filter(
            (f) =>
              f.isFile() && !f.name.startsWith('.') && /\.(mp3|wav|ogg|flac|m4a)$/i.test(f.name)
          )
          .map((f) => ({ name: f.name, url: pathToFileURL(join(folder, f.name)).href }))
          .sort((a, b) => a.name.localeCompare(b.name))
      : []
    if (action === 'choose' || action === 'forget') await writeFile(config, JSON.stringify(folder))
    return { name: basename(folder), tracks }
  })
}
