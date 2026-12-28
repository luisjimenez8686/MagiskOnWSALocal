import { dialog, ipcMain, type BrowserWindow } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { IpcChannel, MAX_MUSIC_FILE_BYTES, MUSIC_EXTENSIONS } from '../shared/ipc'
import { t } from '../src/i18n'

function isAudioPath(p: unknown): p is string {
  if (typeof p !== 'string' || p.length === 0 || p.length > 1024 || !path.isAbsolute(p)) return false
  const ext = path.extname(p).slice(1).toLowerCase()
  return (MUSIC_EXTENSIONS as readonly string[]).includes(ext)
}

/**
 * Música local: elegir archivos con el diálogo nativo y leerlos para el renderer (que los reproduce
 * como Blob URL; así no hace falta `file://` ni relajar la seguridad). Solo atiende a nuestra ventana,
 * solo audio .mp3/.ogg/.wav y como máximo 80 MB por archivo. Si el archivo ya no existe → null.
 */
export function registerMusicFiles(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle(IpcChannel.MusicPickFiles, async (event) => {
    const win = getWindow()
    if (!win || event.sender !== win.webContents) return []
    const result = await dialog.showOpenDialog(win, {
      title: t('save.dialogMusic'),
      properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Audio', extensions: [...MUSIC_EXTENSIONS] }],
    })
    if (result.canceled) return []
    return result.filePaths.filter(isAudioPath)
  })

  ipcMain.handle(IpcChannel.MusicReadFile, async (event, filePath: unknown) => {
    const win = getWindow()
    if (!win || event.sender !== win.webContents || !isAudioPath(filePath)) return null
    try {
      const stat = await fs.stat(filePath)
      if (!stat.isFile() || stat.size > MAX_MUSIC_FILE_BYTES) return null
      const buf = await fs.readFile(filePath)
      return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength)
    } catch {
      return null
    }
  })
}
