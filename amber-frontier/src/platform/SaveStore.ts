import { isSaveSlot, looksLikeSave, MAX_SAVE_BYTES, SAVE_SLOTS, type SaveImportResult, type SaveSlot, type SaveWriteResult, type AmberFrontierApi } from '../../shared/ipc'

/**
 * Almacenamiento del guardado visto desde el renderer.
 *  - Escritorio (Electron): archivos de `userData/saves/slot1..3/` vía IPC, con copias rotativas.
 *    La primera vez migra la partida de `localStorage` y deja una copia en `MIGRATED_BACKUP_SUFFIX`.
 *  - Navegador (modo dev web): `localStorage`, como siempre.
 * La lógica (src/game) no sabe nada de esto: solo recibe y entrega SaveData.
 *
 * (L5·92) Hay tres partidas. Cada escritura dice en qué ranura va, así lo que quede por escribir al cambiar de partida nunca
 * cae en la otra.
 */

export const MIGRATED_BACKUP_SUFFIX = '.migrated_backup'

export interface SaveLoadOutcome {
  /** Texto JSON del guardado, o null si es una partida nueva. */
  text: string | null
  /** Se usó una copia de seguridad porque `save.json` faltaba o estaba corrupto. */
  recovered: boolean
  /** El guardado vino de `localStorage`: hay que escribirlo ya en archivo y respaldar la clave antigua. */
  migratedFromLocal: boolean
  error?: string
}

/** (L5·92) Lo que hay en una ranura: el texto de la partida, null si está libre. */
export interface SlotText {
  readonly slot: SaveSlot
  readonly text: string | null
  /** Hay algo guardado, pero no se puede leer. */
  readonly broken: boolean
}

export interface SaveStore {
  readonly kind: 'file' | 'local'
  /** (L5·92) Ranura de la partida abierta (la fija `load`). */
  readonly slot: SaveSlot
  /** (L5·98) Motivo del último guardado, si falló (null = se guardó bien). */
  readonly failure: string | null
  load(): Promise<SaveLoadOutcome>
  /** Asíncrono y agrupado: como mucho una escritura en vuelo; las intermedias se descartan. */
  write(json: string): void
  /** Bloqueante (cierre de la app, Ascensión, importar). */
  writeNow(json: string): boolean
  /** Tras migrar con éxito: copia la clave antigua de localStorage a `.migrated_backup` y la retira. */
  finishLocalMigration(): void
  exportSave(json: string): Promise<SaveWriteResult>
  importSave(): Promise<SaveImportResult>
  /** (L5·92) Las tres ranuras, elegir la que se abrirá la próxima vez y guardar aparte lo que hay en una. */
  slots(): Promise<SlotText[]>
  select(slot: SaveSlot): Promise<boolean>
  archive(slot: SaveSlot): Promise<boolean>
}

function readLocal(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key)
  } catch {
    return null
  }
}

function writeLocal(storage: Storage, key: string, json: string): boolean {
  try {
    storage.setItem(key, json)
    return true
  } catch {
    return false
  }
}

/** Clave de `localStorage` de cada ranura: la primera conserva la de siempre. */
const slotKey = (key: string, slot: SaveSlot): string => (slot === 1 ? key : `${key}.slot${slot}`)

function exportFileName(): string {
  const d = new Date()
  const p = (n: number): string => String(n).padStart(2, '0')
  return `amber-frontier-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}.json`
}

/** Descarga en el navegador (sin diálogo nativo). */
function browserExport(json: string): Promise<SaveWriteResult> {
  const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = exportFileName()
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return Promise.resolve({ ok: true })
}

/** Selector de archivo del navegador con la misma validación que el proceso principal. */
function browserImport(): Promise<SaveImportResult> {
  return new Promise((resolve) => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json,application/json'
    input.onchange = () => {
      const file = input.files?.[0]
      if (!file) {
        resolve({ ok: false, data: null, canceled: true })
        return
      }
      if (file.size > MAX_SAVE_BYTES) {
        resolve({ ok: false, data: null, error: 'too-big' })
        return
      }
      void file.text().then(
        (text) => {
          let parsed: unknown
          try {
            parsed = JSON.parse(text) as unknown
          } catch {
            resolve({ ok: false, data: null, error: 'not-json' })
            return
          }
          resolve(looksLikeSave(parsed) ? { ok: true, data: text } : { ok: false, data: null, error: 'not-save' })
        },
        () => resolve({ ok: false, data: null, error: 'read-error' }),
      )
    }
    input.click()
  })
}

class FileSaveStore implements SaveStore {
  readonly kind = 'file'
  slot: SaveSlot = 1
  failure: string | null = null
  private inFlight = false
  private pending: string | null = null

  constructor(
    private readonly bridge: AmberFrontierApi,
    private readonly storage: Storage,
    private readonly legacyKey: string,
  ) {}

  async load(): Promise<SaveLoadOutcome> {
    const r = await this.bridge.loadSave()
    this.slot = r.slot
    if (r.data !== null) return { text: r.data, recovered: r.recoveredFromBackup === true, migratedFromLocal: false }
    const legacy = readLocal(this.storage, slotKey(this.legacyKey, this.slot))
    if (legacy) {
      // Sin archivo (primera vez con esta versión) o archivo irrecuperable: la partida de localStorage manda.
      return { text: legacy, recovered: !r.ok, migratedFromLocal: true, ...(r.error ? { error: r.error } : {}) }
    }
    return { text: null, recovered: false, migratedFromLocal: false, ...(r.error ? { error: r.error } : {}) }
  }

  write(json: string): void {
    this.pending = json
    if (!this.inFlight) void this.flush()
  }

  private async flush(): Promise<void> {
    this.inFlight = true
    try {
      while (this.pending !== null) {
        const json = this.pending
        this.pending = null
        const r = await this.bridge.writeSave(this.slot, json)
        if (r.ok) this.failure = null
        else this.emergency(json, r.error)
      }
    } finally {
      this.inFlight = false
    }
  }

  writeNow(json: string): boolean {
    // Las escrituras asíncronas ya enviadas llegan antes al proceso principal (mismo canal IPC, en orden).
    this.pending = null
    const r = this.bridge.writeSaveSync(this.slot, json)
    if (r.ok) this.failure = null
    else this.emergency(json, r.error)
    return r.ok
  }

  /** Si el disco falla, al menos la partida queda en localStorage hasta el siguiente guardado bueno. */
  private emergency(json: string, error: string | undefined): void {
    this.failure = error ?? 'unknown'
    console.warn('[guardado] no se pudo escribir save.json:', error ?? 'desconocido')
    writeLocal(this.storage, slotKey(this.legacyKey, this.slot), json)
  }

  finishLocalMigration(): void {
    const key = slotKey(this.legacyKey, this.slot)
    const legacy = readLocal(this.storage, key)
    if (!legacy) return
    // Nunca borrar sin respaldo: primero la copia, y solo si se escribió, se retira la clave antigua.
    if (writeLocal(this.storage, key + MIGRATED_BACKUP_SUFFIX, legacy)) {
      try {
        this.storage.removeItem(key)
      } catch {
        /* sin storage disponible */
      }
    }
  }

  exportSave(json: string): Promise<SaveWriteResult> {
    return this.bridge.exportSave(json)
  }

  importSave(): Promise<SaveImportResult> {
    return this.bridge.importSave()
  }

  async slots(): Promise<SlotText[]> {
    const all = await this.bridge.saveSlots()
    return all.map((r) => ({ slot: r.slot, text: r.data, broken: !r.ok }))
  }

  select(slot: SaveSlot): Promise<boolean> {
    return this.bridge.selectSlot(slot)
  }

  archive(slot: SaveSlot): Promise<boolean> {
    return this.bridge.archiveSlot(slot)
  }
}

class LocalSaveStore implements SaveStore {
  readonly kind = 'local'
  slot: SaveSlot = 1
  failure: string | null = null

  constructor(
    private readonly storage: Storage,
    private readonly key: string,
  ) {}

  load(): Promise<SaveLoadOutcome> {
    const n = Number(readLocal(this.storage, `${this.key}.active`))
    this.slot = isSaveSlot(n) ? n : 1
    return Promise.resolve({ text: readLocal(this.storage, slotKey(this.key, this.slot)), recovered: false, migratedFromLocal: false })
  }

  write(json: string): void {
    this.writeNow(json)
  }

  writeNow(json: string): boolean {
    const ok = writeLocal(this.storage, slotKey(this.key, this.slot), json)
    this.failure = ok ? null : 'storage'
    return ok
  }

  slots(): Promise<SlotText[]> {
    return Promise.resolve(SAVE_SLOTS.map((slot) => ({ slot, text: readLocal(this.storage, slotKey(this.key, slot)), broken: false })))
  }

  select(slot: SaveSlot): Promise<boolean> {
    return Promise.resolve(writeLocal(this.storage, `${this.key}.active`, String(slot)))
  }

  /** En el navegador se guarda en otra clave, con la fecha. */
  archive(slot: SaveSlot): Promise<boolean> {
    const key = slotKey(this.key, slot)
    const text = readLocal(this.storage, key)
    if (text === null) return Promise.resolve(true)
    if (!writeLocal(this.storage, `${this.key}.archive.${slot}.${Date.now()}`, text)) return Promise.resolve(false)
    if (slot !== this.slot) this.storage.removeItem(key)
    return Promise.resolve(true)
  }

  finishLocalMigration(): void {
    /* ya está en localStorage */
  }

  exportSave(json: string): Promise<SaveWriteResult> {
    return browserExport(json)
  }

  importSave(): Promise<SaveImportResult> {
    return browserImport()
  }
}

/** Archivo si hay Electron con la API de guardado; si no (navegador), localStorage. */
export function createSaveStore(bridge: AmberFrontierApi | undefined, storage: Storage, key: string): SaveStore {
  if (bridge && typeof bridge.loadSave === 'function' && typeof bridge.writeSaveSync === 'function') {
    return new FileSaveStore(bridge, storage, key)
  }
  return new LocalSaveStore(storage, key)
}
