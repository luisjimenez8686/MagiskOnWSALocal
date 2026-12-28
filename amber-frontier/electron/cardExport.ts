import { app, clipboard, ClipboardItem, dialog, ipcMain, nativeImage, type BrowserWindow } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { IpcChannel, isShotKind, MAX_IMAGE_DATA_URL } from '../shared/ipc'
import { t } from '../src/i18n'

const PNG_PREFIX = 'data:image/png;base64,'

function toImage(dataUrl: unknown): Electron.NativeImage | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PNG_PREFIX) || dataUrl.length > MAX_IMAGE_DATA_URL) return null
  const img = nativeImage.createFromDataURL(dataUrl)
  return img.isEmpty() ? null : img
}

/** Nombre propuesto por la página, sin extensión ni nada que no sean letras, números y guiones. */
function safeName(v: unknown): string {
  const base = typeof v === 'string' ? v.replace(/\.png$/i, '').replace(/[^a-zA-Z0-9_\- ]/g, '').slice(0, 60) : ''
  return base || 'amber-frontier'
}

/** (L5·77) Carpeta de las postales hechas con el atajo, dentro de Imágenes. */
const SHOT_DIR = 'Amber Frontier'
/** Copias que se prueban si ya hay una postal del mismo segundo. */
const SHOT_TRIES = 20

/** `postal-2026-05-04-093012.png`: hora local, sin nada que venga de la página. */
function shotName(base: string, d: Date, n: number): string {
  const p = (v: number): string => String(v).padStart(2, '0')
  const stamp = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
  return `${base}-${stamp}${n > 0 ? `-${n + 1}` : ''}.png`
}

/** Escribe sin pisar nunca un archivo que ya exista (`wx`). */
async function writeShot(png: Buffer, base: string): Promise<boolean> {
  const dir = path.join(app.getPath('pictures'), SHOT_DIR)
  const now = new Date()
  try {
    await fs.mkdir(dir, { recursive: true })
    for (let n = 0; n < SHOT_TRIES; n++) {
      try {
        await fs.writeFile(path.join(dir, shotName(base, now, n)), png, { flag: 'wx' })
        return true
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'EEXIST') return false
      }
    }
  } catch {
    // Sin carpeta de Imágenes o sin permiso: se avisa en la página.
  }
  return false
}

/** Exportación de la Tarjeta RPG: portapapeles y guardar PNG. Solo acepta PNG de nuestra ventana. */
export function registerCardExport(getWindow: () => BrowserWindow | null, streaming: () => boolean): void {
  ipcMain.handle(IpcChannel.CopyImage, async (event, dataUrl: unknown) => {
    const win = getWindow()
    if (!win || event.sender !== win.webContents) return false
    const img = toImage(dataUrl)
    if (!img) return false
    try {
      // API asíncrona del portapapeles (Electron 45+): imagen PNG como Blob.
      const png = new Blob([new Uint8Array(img.toPNG())], { type: 'image/png' })
      await clipboard.write([new ClipboardItem({ 'image/png': png })])
      return true
    } catch {
      return false
    }
  })

  ipcMain.handle(IpcChannel.SaveShot, async (event, dataUrl: unknown, kind: unknown) => {
    const win = getWindow()
    if (!win || event.sender !== win.webContents) return false
    const img = toImage(dataUrl)
    return img ? writeShot(img.toPNG(), isShotKind(kind) ? kind : 'postal') : false
  })

  ipcMain.handle(IpcChannel.SavePng, async (event, dataUrl: unknown, name: unknown) => {
    const win = getWindow()
    if (!win || event.sender !== win.webContents) return false
    const img = toImage(dataUrl)
    if (!img) return false
    // (L5·95) En directo no se abre una ventana del sistema, que enseñaría las carpetas: va a Imágenes sin preguntar.
    if (streaming()) return writeShot(img.toPNG(), safeName(name))
    const result = await dialog.showSaveDialog({
      title: t('save.dialogPng'),
      defaultPath: `${safeName(name)}.png`,
      filters: [{ name: 'PNG', extensions: ['png'] }],
    })
    if (result.canceled || !result.filePath) return false
    try {
      await fs.writeFile(result.filePath, img.toPNG())
      return true
    } catch {
      return false
    }
  })
}
