import { app, dialog, ipcMain, type BrowserWindow, type IpcMainEvent } from 'electron'
import fs from 'node:fs'
import path from 'node:path'
import {
  IpcChannel,
  looksLikeSave,
  MAX_SAVE_BYTES,
  type SaveImportResult,
  type SaveLoadResult,
  type SaveWriteResult,
} from '../shared/ipc'
import { t } from '../src/i18n'
import { steamService } from './steamService'

/**
 * Guardado en archivo: `userData/saves/`, con copia en Steam Cloud (`save.json`) si está activo.
 *
 *   save.json        partida actual
 *   save.bak.1.json  copia anterior
 *   save.bak.2.json  copia más antigua
 *   save.tmp.json    escritura en curso (solo existe un instante)
 *
 * Escritura atómica: se escribe y se valida `save.tmp.json` (con fsync), se rotan las copias y se
 * renombra a `save.json`. Un cierre brusco de Windows en cualquier punto deja siempre al menos un
 * archivo válido. Al cargar, si `save.json` falta o está corrupto se recurre al temporal validado y
 * luego a las copias.
 *
 * Las copias rotan como mucho una vez por minuto: el juego guarda cada 10 s y en cada enemigo
 * derrotado, y rotar en cada escritura dejaría las tres copias con segundos de diferencia.
 */

const MAIN = 'save.json'
const TMP = 'save.tmp.json'
const BAK1 = 'save.bak.1.json'
const BAK2 = 'save.bak.2.json'
const BACKUP_MIN_INTERVAL_MS = 60_000

/** Steam Cloud: como mucho 1 subida cada 30 s (el juego guarda cada 10 s); la última siempre se sube. */
const CLOUD_FILE = 'save.json'
const CLOUD_MIN_INTERVAL_MS = 30_000

let lastRotation = 0
let lastCloudWrite = 0
let cloudPending: string | null = null
let cloudTimer: NodeJS.Timeout | null = null

function flushCloud(): void {
  if (cloudTimer) {
    clearTimeout(cloudTimer)
    cloudTimer = null
  }
  const text = cloudPending
  cloudPending = null
  if (text === null) return
  lastCloudWrite = Date.now()
  if (!steamService.cloudWrite(CLOUD_FILE, text)) console.info('[steam] no se pudo subir el guardado a Steam Cloud')
}

/** Encola la subida a Steam Cloud. `immediate` (cierre, ascensión) la hace al momento. Nunca lanza. */
function queueCloud(text: string, immediate: boolean): void {
  if (!steamService.cloudIsEnabled()) return
  cloudPending = text
  const wait = CLOUD_MIN_INTERVAL_MS - (Date.now() - lastCloudWrite)
  if (immediate || wait <= 0) {
    flushCloud()
    return
  }
  cloudTimer ??= setTimeout(flushCloud, wait)
}

/** Marca temporal de un guardado (`lastSavedTimestamp`, o `savedAt` en los antiguos); 0 si no tiene. */
export function saveTimestamp(text: string): number {
  try {
    const o = JSON.parse(text) as unknown
    if (typeof o !== 'object' || o === null) return 0
    const r = o as Record<string, unknown>
    const ts = r['lastSavedTimestamp'] ?? r['savedAt']
    return typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? ts : 0
  } catch {
    return 0
  }
}

function savesDir(): string {
  const dir = path.join(app.getPath('userData'), 'saves')
  fs.mkdirSync(dir, { recursive: true })
  return dir
}

function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** JSON parseable, de tamaño razonable y con la forma mínima de un guardado. */
function validSave(text: unknown): text is string {
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_SAVE_BYTES) return false
  try {
    return looksLikeSave(JSON.parse(text) as unknown)
  } catch {
    return false
  }
}

function readValid(file: string): string | null {
  try {
    if (!fs.existsSync(file)) return null
    if (fs.statSync(file).size > MAX_SAVE_BYTES) return null
    const text = fs.readFileSync(file, 'utf8')
    return validSave(text) ? text : null
  } catch {
    return null
  }
}

function writeDurable(file: string, text: string): void {
  const fd = fs.openSync(file, 'w')
  try {
    fs.writeSync(fd, text, 0, 'utf8')
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

function loadLocalSave(): SaveLoadResult {
  try {
    const dir = savesDir()
    const main = path.join(dir, MAIN)
    const mainExists = fs.existsSync(main)
    const fromMain = readValid(main)
    if (fromMain) return { ok: true, data: fromMain }
    // Cierre entre «rotar» y «renombrar»: el temporal ya estaba validado y es lo más reciente.
    if (!mainExists) {
      const fromTmp = readValid(path.join(dir, TMP))
      if (fromTmp) return { ok: true, data: fromTmp }
    }
    for (const bak of [BAK1, BAK2]) {
      const text = readValid(path.join(dir, bak))
      if (text) return { ok: true, data: text, recoveredFromBackup: true }
    }
    if (!mainExists) return { ok: true, data: null }
    return { ok: false, data: null, error: 'save.json está corrupto y no hay copias válidas' }
  } catch (e) {
    return { ok: false, data: null, error: errorText(e) }
  }
}

/**
 * Carga comparando con Steam Cloud: gana la partida más reciente. Si es la de la nube se escribe en
 * local forzando la rotación, así la local más antigua queda a salvo en `save.bak.1.json`. Solo en
 * la nube (PC nuevo) → se descarga. Steam caído o nube inválida → solo local. Nunca pierde datos.
 */
export function loadSave(): SaveLoadResult {
  const local = loadLocalSave()
  if (!steamService.cloudIsEnabled()) return local
  const cloud = steamService.cloudRead(CLOUD_FILE)
  if (!validSave(cloud)) return local
  const localTs = local.data ? saveTimestamp(local.data) : -1
  // Local corrupto sin copias: la nube es válida, se usa (lo corrupto se rota a bak.1 y no se pierde).
  if (!local.ok || local.data === null || saveTimestamp(cloud) > localTs) {
    const written = writeSave(cloud, { forceRotate: true, skipCloud: true })
    if (!written.ok) console.warn('[steam] la partida de la nube no se pudo copiar en local:', written.error)
    console.info('[steam] cargada la partida de Steam Cloud (más reciente)')
    return { ok: true, data: cloud }
  }
  return local
}

interface WriteOptions {
  /** Rota las copias aunque no haya pasado el minuto (al adoptar la partida de la nube). */
  forceRotate?: boolean
  /** No subir a Steam Cloud. */
  skipCloud?: boolean
  /** Subir a la nube al momento (escritura síncrona de cierre). */
  cloudNow?: boolean
}

export function writeSave(text: unknown, opts: WriteOptions = {}): SaveWriteResult {
  if (!validSave(text)) return { ok: false, error: 'Guardado inválido' }
  try {
    const dir = savesDir()
    const main = path.join(dir, MAIN)
    const tmp = path.join(dir, TMP)
    writeDurable(tmp, text)
    // Validar lo escrito antes de tocar nada más.
    if (readValid(tmp) !== text) return { ok: false, error: 'La verificación del archivo temporal falló' }
    const now = Date.now()
    if ((opts.forceRotate === true || now - lastRotation >= BACKUP_MIN_INTERVAL_MS) && fs.existsSync(main)) {
      const bak1 = path.join(dir, BAK1)
      if (fs.existsSync(bak1)) fs.renameSync(bak1, path.join(dir, BAK2))
      fs.renameSync(main, bak1)
      lastRotation = now
    }
    fs.renameSync(tmp, main)
    if (opts.skipCloud !== true) queueCloud(text, opts.cloudNow === true)
    return { ok: true }
  } catch (e) {
    return { ok: false, error: errorText(e) }
  }
}

function exportName(): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `amber-frontier-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
}

/** IPC del guardado. Solo atiende a nuestra propia ventana. */
export function registerSaveStorage(getWindow: () => BrowserWindow | null): void {
  const fromOverlay = (event: { sender: Electron.WebContents }): boolean => {
    const win = getWindow()
    return win !== null && !win.isDestroyed() && event.sender === win.webContents
  }

  ipcMain.handle(IpcChannel.SaveLoad, (event): SaveLoadResult => {
    if (!fromOverlay(event)) return { ok: false, data: null, error: 'Origen no permitido' }
    return loadSave()
  })

  ipcMain.handle(IpcChannel.SaveWrite, (event, text: unknown): SaveWriteResult => {
    if (!fromOverlay(event)) return { ok: false, error: 'Origen no permitido' }
    return writeSave(text)
  })

  ipcMain.on(IpcChannel.SaveWriteSync, (event: IpcMainEvent, text: unknown) => {
    const result: SaveWriteResult = fromOverlay(event) ? writeSave(text, { cloudNow: true }) : { ok: false, error: 'Origen no permitido' }
    event.returnValue = result
  })

  // Al salir, lo que quede en cola sube a la nube.
  app.on('before-quit', flushCloud)

  ipcMain.handle(IpcChannel.SaveExport, async (event, text: unknown): Promise<SaveWriteResult> => {
    if (!fromOverlay(event)) return { ok: false, error: 'Origen no permitido' }
    if (!validSave(text)) return { ok: false, error: 'Guardado inválido' }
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
    if (!fromOverlay(event)) return { ok: false, data: null, error: 'Origen no permitido' }
    const result = await dialog.showOpenDialog({
      title: t('save.dialogImport'),
      properties: ['openFile'],
      filters: [{ name: t('save.fileFilter'), extensions: ['json'] }],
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
