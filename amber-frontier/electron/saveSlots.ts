import fs from 'node:fs'
import path from 'node:path'
import { isSaveSlot, looksLikeSave, MAX_SAVE_BYTES, SAVE_SLOTS, type SaveLoadResult, type SaveSlot, type SaveWriteResult } from '../shared/ipc'

/**
 * (L5·92) Las tres partidas en disco. No usa Electron: recibe la carpeta, así `test:sim` la prueba con archivos de verdad.
 *
 *   saves/slots.json          partida abierta, si ya se migró y desde cuándo está vacía cada ranura
 *   saves/slot1/save.json     partida actual          (igual en slot2 y slot3)
 *   saves/slot1/save.bak.1.json, save.bak.2.json      copias anteriores
 *   saves/slot1/save.tmp.json escritura en curso (solo existe un instante)
 *   saves/archivo/slot2-…/    lo que había en una ranura al vaciarla
 *
 * Escritura atómica: se escribe y se valida `save.tmp.json` (con fsync), se rotan las copias y se renombra a `save.json`. Un
 * cierre brusco en cualquier punto deja siempre al menos un archivo válido. Al cargar, si `save.json` falta o está dañado se
 * recurre al temporal validado y luego a las copias. Las copias rotan como mucho una vez por minuto: el juego guarda cada
 * 10 s, y rotar siempre dejaría las tres con segundos de diferencia.
 *
 * Las partidas de antes de las ranuras (`saves/save.json` y sus copias) se copian a `slot1` la primera vez; los archivos
 * originales no se tocan.
 */
const MAIN = 'save.json'
const TMP = 'save.tmp.json'
const BACKUPS = ['save.bak.1.json', 'save.bak.2.json'] as const
const INDEX = 'slots.json'
export const ARCHIVE_DIR = 'archivo'
const BACKUP_MIN_INTERVAL_MS = 60_000

interface SlotIndex {
  active: SaveSlot
  migrated: boolean
  /** Cuándo se vació cada ranura: lo que Steam Cloud guarde de antes ya no cuenta. */
  cleared: Partial<Record<SaveSlot, number>>
}

export function errorText(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}

/** JSON que se puede leer, de tamaño razonable y con la forma mínima de una partida. */
export function validSave(text: unknown): text is string {
  if (typeof text !== 'string' || text.length === 0 || text.length > MAX_SAVE_BYTES) return false
  try {
    return looksLikeSave(JSON.parse(text) as unknown)
  } catch {
    return false
  }
}

/** Marca temporal de una partida (`lastSavedTimestamp`, o `savedAt` en las antiguas); 0 si no tiene. */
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

function readValid(file: string): string | null {
  try {
    if (!fs.existsSync(file) || fs.statSync(file).size > MAX_SAVE_BYTES) return null
    const text = fs.readFileSync(file, 'utf8')
    return validSave(text) ? text : null
  } catch {
    return null
  }
}

export function writeDurable(file: string, text: string): void {
  const fd = fs.openSync(file, 'w')
  try {
    fs.writeSync(fd, text, 0, 'utf8')
    fs.fsyncSync(fd)
  } finally {
    fs.closeSync(fd)
  }
}

/** `2026-12-28-101502`, para el nombre de lo archivado. */
function stamp(now: number): string {
  const d = new Date(now)
  const p = (n: number): string => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}`
}

export class SaveSlots {
  private readonly rotated = new Map<SaveSlot, number>()
  private index: SlotIndex | null = null

  /** `root` es la carpeta `saves/`; se crea si falta. */
  constructor(private readonly root: string) {}

  dirOf(slot: SaveSlot): string {
    return path.join(this.root, `slot${slot}`)
  }

  get active(): SaveSlot {
    return this.ready().active
  }

  /** ¿Vale todavía lo que hay en la nube, o es de antes de vaciar la ranura? */
  fresher(slot: SaveSlot, timestamp: number): boolean {
    return timestamp > (this.ready().cleared[slot] ?? -1)
  }

  select(slot: SaveSlot): boolean {
    const index = this.ready()
    const before = index.active
    index.active = slot
    if (this.saveIndex()) return true
    index.active = before
    return false
  }

  load(slot: SaveSlot): SaveLoadResult {
    try {
      // Si no se pudo traer la partida de antes, se lee de donde está.
      const dir = slot === 1 && !this.ready().migrated ? this.root : this.dirOf(slot)
      const main = path.join(dir, MAIN)
      const mainExists = fs.existsSync(main)
      const fromMain = readValid(main)
      if (fromMain) return { ok: true, slot, data: fromMain }
      // Cierre entre «rotar» y «renombrar»: el temporal ya estaba validado y es lo más reciente.
      if (!mainExists) {
        const fromTmp = readValid(path.join(dir, TMP))
        if (fromTmp) return { ok: true, slot, data: fromTmp }
      }
      for (const bak of BACKUPS) {
        const text = readValid(path.join(dir, bak))
        if (text) return { ok: true, slot, data: text, recoveredFromBackup: true }
      }
      if (!mainExists) return { ok: true, slot, data: null }
      return { ok: false, slot, data: null, error: 'save.json está dañado y no hay copias válidas' }
    } catch (e) {
      return { ok: false, slot, data: null, error: errorText(e) }
    }
  }

  /** `rotate`: guarda copia de lo que había aunque no haya pasado el minuto (al adoptar la partida de la nube). */
  write(slot: SaveSlot, text: unknown, rotate = false, now = Date.now()): SaveWriteResult {
    if (!validSave(text)) return { ok: false, error: 'Guardado no válido' }
    try {
      this.ready()
      const dir = this.dirOf(slot)
      fs.mkdirSync(dir, { recursive: true })
      const main = path.join(dir, MAIN)
      const tmp = path.join(dir, TMP)
      writeDurable(tmp, text)
      // Se comprueba lo escrito antes de tocar nada más.
      if (readValid(tmp) !== text) return { ok: false, error: 'La comprobación del archivo temporal falló' }
      if ((rotate || now - (this.rotated.get(slot) ?? 0) >= BACKUP_MIN_INTERVAL_MS) && fs.existsSync(main)) {
        const bak1 = path.join(dir, BACKUPS[0])
        if (fs.existsSync(bak1)) fs.renameSync(bak1, path.join(dir, BACKUPS[1]))
        fs.renameSync(main, bak1)
        this.rotated.set(slot, now)
      }
      fs.renameSync(tmp, main)
      return { ok: true }
    } catch (e) {
      return { ok: false, error: errorText(e) }
    }
  }

  /**
   * Guarda aparte lo que hay en una ranura. La que no está abierta queda vacía; de la abierta solo se saca una copia, porque
   * el juego sigue escribiendo en ella. Nada se borra nunca.
   */
  archive(slot: SaveSlot, now = Date.now()): boolean {
    try {
      const index = this.ready()
      const dir = this.dirOf(slot)
      if (!fs.existsSync(dir)) return true
      const home = path.join(this.root, ARCHIVE_DIR)
      fs.mkdirSync(home, { recursive: true })
      const base = `slot${slot}-${stamp(now)}`
      let to = path.join(home, base)
      for (let i = 2; fs.existsSync(to); i++) to = path.join(home, `${base}-${i}`)
      if (slot === index.active) {
        fs.cpSync(dir, to, { recursive: true })
        return true
      }
      fs.renameSync(dir, to)
      this.rotated.delete(slot)
      index.cleared[slot] = now
      return this.saveIndex()
    } catch (e) {
      console.warn('[guardado] no se pudo archivar la ranura:', errorText(e))
      return false
    }
  }

  /** Lee el índice y, la primera vez, trae la partida de antes de las ranuras. */
  private ready(): SlotIndex {
    if (this.index) return this.index
    fs.mkdirSync(this.root, { recursive: true })
    const index = this.readIndex()
    this.index = index
    if (!index.migrated && this.adoptOld()) {
      index.migrated = true
      this.saveIndex()
    }
    return index
  }

  private readIndex(): SlotIndex {
    const fallback = (): SlotIndex => ({ active: 1, migrated: SAVE_SLOTS.some((s) => this.hasFiles(s)), cleared: {} })
    try {
      const file = path.join(this.root, INDEX)
      if (!fs.existsSync(file)) return fallback()
      const raw = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown
      if (typeof raw !== 'object' || raw === null) return fallback()
      const o = raw as Record<string, unknown>
      const cleared: Partial<Record<SaveSlot, number>> = {}
      const c = o['cleared']
      if (typeof c === 'object' && c !== null) {
        for (const s of SAVE_SLOTS) {
          const at = (c as Record<string, unknown>)[String(s)]
          if (typeof at === 'number' && Number.isFinite(at) && at > 0) cleared[s] = at
        }
      }
      return { active: isSaveSlot(o['active']) ? o['active'] : 1, migrated: o['migrated'] === true || SAVE_SLOTS.some((s) => this.hasFiles(s)), cleared }
    } catch {
      return fallback()
    }
  }

  private hasFiles(slot: SaveSlot): boolean {
    return [MAIN, TMP, ...BACKUPS].some((f) => fs.existsSync(path.join(this.dirOf(slot), f)))
  }

  private saveIndex(): boolean {
    if (!this.index) return false
    try {
      const file = path.join(this.root, INDEX)
      writeDurable(`${file}.tmp`, JSON.stringify(this.index))
      fs.renameSync(`${file}.tmp`, file)
      return true
    } catch (e) {
      console.warn('[guardado] no se pudo escribir el índice de partidas:', errorText(e))
      return false
    }
  }

  /**
   * Copia a `slot1` la partida de antes de las ranuras, con sus copias, y deja los originales donde están. Se prepara en una
   * carpeta aparte y se cambia de nombre al final: si algo se interrumpe, se vuelve a intentar al abrir. Devuelve si no queda
   * nada por traer.
   */
  private adoptOld(): boolean {
    const old = [MAIN, TMP, ...BACKUPS].filter((f) => fs.existsSync(path.join(this.root, f)))
    if (old.length === 0) return true
    const dir = this.dirOf(1)
    const moving = `${dir}.nuevo`
    try {
      fs.mkdirSync(moving, { recursive: true })
      for (const f of old) fs.copyFileSync(path.join(this.root, f), path.join(moving, f))
      if (fs.existsSync(dir)) fs.rmdirSync(dir)
      fs.renameSync(moving, dir)
      return true
    } catch (e) {
      console.warn('[guardado] no se pudo pasar la partida a la primera ranura:', errorText(e))
      return false
    }
  }
}
