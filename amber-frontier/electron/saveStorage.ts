import { app, dialog, ipcMain, type BrowserWindow, type IpcMainEvent } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import { IpcChannel, isSaveSlot, looksLikeSave, MAX_SAVE_BYTES, SAVE_SLOTS, type SaveImportResult, type SaveLoadResult, type SaveSlot, type SaveWriteResult } from '../shared/ipc'
import { t } from '../src/i18n'
import { ARCHIVE_DIR, errorText, SaveSlots, saveTimestamp, validSave, writeDurable } from './saveSlots'
import { steamService } from './steamService'

/**
 * Guardado en archivo: `userData/saves/` con tres ranuras (ver `saveSlots.ts`) y copia de cada una en Steam Cloud, si está
 * activo. Aquí van la nube, los diálogos y el IPC; los archivos, en `SaveSlots`.
 */

/** Nombre en Steam Cloud. La primera ranura conserva el de siempre: es donde ya tenían su partida quienes jugaban antes. */
const CLOUD_FILE: Readonly<Record<SaveSlot, string>> = { 1: 'save.json', 2: 'save.slot2.json', 3: 'save.slot3.json' }
/** Como mucho una subida cada 30 s por partida (el juego guarda cada 10 s); la última siempre se sube. */
const CLOUD_MIN_INTERVAL_MS = 30_000

interface CloudQueue {
  last: number
  pending: string | null
  timer: NodeJS.Timeout | null
}
const newQueue = (): CloudQueue => ({ last: 0, pending: null, timer: null })
const queues: Readonly<Record<SaveSlot, CloudQueue>> = { 1: newQueue(), 2: newQueue(), 3: newQueue() }

let disk: SaveSlots | null = null
const savesDir = (): string => path.join(app.getPath('userData'), 'saves')
const slots = (): SaveSlots => (disk ??= new SaveSlots(savesDir()))

function flushCloud(slot: SaveSlot): void {
  const q = queues[slot]
  if (q.timer) clearTimeout(q.timer)
  q.timer = null
  const text = q.pending
  q.pending = null
  if (text === null) return
  q.last = Date.now()
  if (!steamService.cloudWrite(CLOUD_FILE[slot], text)) console.info('[steam] no se pudo subir el guardado a Steam Cloud')
}

/** Encola la subida a Steam Cloud. `immediate` (al cerrar o al cambiar de partida) la hace al momento. Nunca lanza. */
function queueCloud(slot: SaveSlot, text: string, immediate: boolean): void {
  if (!steamService.cloudIsEnabled()) return
  const q = queues[slot]
  q.pending = text
  const wait = CLOUD_MIN_INTERVAL_MS - (Date.now() - q.last)
  if (immediate || wait <= 0) flushCloud(slot)
  else q.timer ??= setTimeout(() => flushCloud(slot), wait)
}

/**
 * Carga comparando con Steam Cloud: gana la partida más reciente. Si es la de la nube se escribe en local guardando copia, así
 * la local más antigua queda a salvo en `save.bak.1.json`. Solo en la nube (otra computadora) → se descarga. Steam caído o
 * nube no válida → solo local. Nunca pierde datos.
 */
function loadSlot(slot: SaveSlot): SaveLoadResult {
  const local = slots().load(slot)
  if (!steamService.cloudIsEnabled()) return local
  const cloud = steamService.cloudRead(CLOUD_FILE[slot])
  // Una ranura vaciada aquí no vuelve a llenarse con lo que la nube tenía de antes.
  if (!validSave(cloud) || !slots().fresher(slot, saveTimestamp(cloud))) return local
  const localTs = local.data ? saveTimestamp(local.data) : -1
  // Local dañado y sin copias: la nube es válida, se usa (lo dañado pasa a bak.1 y no se pierde).
  if (local.ok && local.data !== null && saveTimestamp(cloud) <= localTs) return local
  const written = slots().write(slot, cloud, true)
  if (!written.ok) console.warn('[steam] la partida de la nube no se pudo copiar en local:', written.error)
  console.info('[steam] cargada la partida de Steam Cloud (más reciente)')
  return { ok: true, slot, data: cloud }
}

function writeSlot(slot: unknown, text: unknown, cloudNow: boolean): SaveWriteResult {
  if (!isSaveSlot(slot)) return { ok: false, error: 'Ranura no válida' }
  const r = slots().write(slot, text)
  if (r.ok) queueCloud(slot, text as string, cloudNow)
  return r
}

function exportName(): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `amber-frontier-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
}

const REJECTED = 'Origen no permitido'

/** IPC del guardado. Solo atiende a nuestra propia ventana. */
export function registerSaveStorage(getWindow: () => BrowserWindow | null): void {
  const fromOverlay = (event: { sender: Electron.WebContents }): boolean => {
    const win = getWindow()
    return win !== null && !win.isDestroyed() && event.sender === win.webContents
  }

  ipcMain.handle(IpcChannel.SaveLoad, (event): SaveLoadResult => (fromOverlay(event) ? loadSlot(slots().active) : { ok: false, slot: 1, data: null, error: REJECTED }))
  ipcMain.handle(IpcChannel.SaveWrite, (event, slot: unknown, text: unknown): SaveWriteResult => (fromOverlay(event) ? writeSlot(slot, text, false) : { ok: false, error: REJECTED }))
  ipcMain.on(IpcChannel.SaveWriteSync, (event: IpcMainEvent, slot: unknown, text: unknown) => {
    event.returnValue = fromOverlay(event) ? writeSlot(slot, text, true) : { ok: false, error: REJECTED }
  })

  // (L5·92) Las tres partidas: verlas, cambiar de una a otra y dejar libre una ranura.
  ipcMain.handle(IpcChannel.SaveSlots, (event): SaveLoadResult[] => (fromOverlay(event) ? SAVE_SLOTS.map(loadSlot) : []))
  ipcMain.handle(IpcChannel.SaveSelect, (event, slot: unknown): boolean => fromOverlay(event) && isSaveSlot(slot) && slots().select(slot))
  ipcMain.handle(IpcChannel.SaveArchive, (event, slot: unknown): boolean => {
    if (!fromOverlay(event) || !isSaveSlot(slot) || !slots().archive(slot)) return false
    if (slot !== slots().active) {
      const q = queues[slot]
      if (q.timer) clearTimeout(q.timer)
      q.timer = q.pending = null
      steamService.cloudDelete(CLOUD_FILE[slot])
    }
    return true
  })

  // Al salir, lo que quede en cola sube a la nube.
  app.on('before-quit', () => SAVE_SLOTS.forEach(flushCloud))

  ipcMain.handle(IpcChannel.SaveExport, async (event, text: unknown): Promise<SaveWriteResult> => {
    if (!fromOverlay(event)) return { ok: false, error: REJECTED }
    if (!validSave(text)) return { ok: false, error: 'Guardado no válido' }
    const result = await dialog.showSaveDialog({
      title: t('save.dialogExport'),
      defaultPath: path.join(app.getPath('documents'), exportName()),
      filters: [{ name: t('save.fileFilter'), extensions: ['json'] }],
    })
    if (result.canceled || !result.filePath) return { ok: false, canceled: true }
    try {
      writeDurable(result.filePath, text)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: errorText(e) }
    }
  })

  ipcMain.handle(IpcChannel.SaveImport, async (event): Promise<SaveImportResult> => {
    if (!fromOverlay(event)) return { ok: false, data: null, error: REJECTED }
    // Si hay partidas archivadas, se empieza a buscar por ellas.
    const kept = path.join(savesDir(), ARCHIVE_DIR)
    const result = await dialog.showOpenDialog({
      title: t('save.dialogImport'),
      properties: ['openFile'],
      filters: [{ name: t('save.fileFilter'), extensions: ['json'] }],
      ...(fs.existsSync(kept) ? { defaultPath: kept } : {}),
    })
    const file = result.filePaths[0]
    if (result.canceled || !file) return { ok: false, data: null, canceled: true }
    try {
      if (fs.statSync(file).size > MAX_SAVE_BYTES) return { ok: false, data: null, error: 'El archivo es demasiado grande' }
      const text = fs.readFileSync(file, 'utf8')
      let parsed: unknown
      try {
        parsed = JSON.parse(text) as unknown
      } catch {
        return { ok: false, data: null, error: 'El archivo no es un JSON válido' }
      }
      if (!looksLikeSave(parsed)) return { ok: false, data: null, error: 'El archivo no es una partida de Amber Frontier' }
      return { ok: true, data: text }
    } catch (e) {
      return { ok: false, data: null, error: errorText(e) }
    }
  })
}
