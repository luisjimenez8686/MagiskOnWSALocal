import { clipboard, ClipboardItem, dialog, ipcMain, nativeImage, type BrowserWindow } from 'electron'
import fs from 'node:fs/promises'
import { IpcChannel, MAX_IMAGE_DATA_URL } from '../shared/ipc'

const PNG_PREFIX = 'data:image/png;base64,'

function toImage(dataUrl: unknown): Electron.NativeImage | null {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith(PNG_PREFIX) || dataUrl.length > MAX_IMAGE_DATA_URL) return null
  const img = nativeImage.createFromDataURL(dataUrl)
  return img.isEmpty() ? null : img
}

function safeName(v: unknown): string {
  const base = typeof v === 'string' ? v.replace(/[^a-zA-Z0-9_\- ]/g, '').slice(0, 60) : ''
  return `${base || 'amber-frontier'}.png`
}

/** Exportación de la Tarjeta RPG: portapapeles y guardar PNG. Solo acepta PNG de nuestra ventana. */
export function registerCardExport(getWindow: () => BrowserWindow | null): void {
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

  ipcMain.handle(IpcChannel.SavePng, async (event, dataUrl: unknown, name: unknown) => {
    const win = getWindow()
    if (!win || event.sender !== win.webContents) return false
    const img = toImage(dataUrl)
    if (!img) return false
    const result = await dialog.showSaveDialog({
      title: 'Guardar Tarjeta RPG',
      defaultPath: safeName(name),
      filters: [{ name: 'Imagen PNG', extensions: ['png'] }],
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
