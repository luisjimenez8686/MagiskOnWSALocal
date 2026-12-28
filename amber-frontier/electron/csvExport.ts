import { dialog, ipcMain, type BrowserWindow } from 'electron'
import fs from 'node:fs/promises'
import { parseCsvRows, toCsv } from '../shared/csv'
import { IpcChannel } from '../shared/ipc'
import { t } from '../src/i18n'

/**
 * (L5·79) Diario de enfoque a `.csv`. La página manda solo celdas de texto; aquí se comprueban, se protegen contra fórmulas y
 * se escriben donde elija quien juega. Solo acepta mensajes de nuestra ventana.
 */
export function registerCsvExport(getWindow: () => BrowserWindow | null): void {
  ipcMain.handle(IpcChannel.ExportCsv, async (event, value: unknown) => {
    const win = getWindow()
    if (!win || event.sender !== win.webContents) return false
    const rows = parseCsvRows(value)
    if (!rows) return false
    const r = await dialog.showSaveDialog({ title: t('save.dialogCsv'), defaultPath: 'amber-frontier-focus.csv', filters: [{ name: 'CSV', extensions: ['csv'] }] })
    if (r.canceled || !r.filePath) return false
    try {
      await fs.writeFile(r.filePath, toCsv(rows), 'utf8')
      return true
    } catch {
      return false
    }
  })
}
