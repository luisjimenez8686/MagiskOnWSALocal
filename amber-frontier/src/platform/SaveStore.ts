import { looksLikeSave, MAX_SAVE_BYTES, type SaveImportResult, type SaveWriteResult, type AmberFrontierApi } from '../../shared/ipc'

/**
 * Almacenamiento del guardado visto desde el renderer.
 *  - Escritorio (Electron): archivo `userData/saves/save.json` vía IPC, con copias rotativas.
 *    La primera vez migra la partida de `localStorage` y deja una copia en `MIGRATED_BACKUP_SUFFIX`.
 *  - Navegador (modo dev web): `localStorage`, como siempre.
 * La lógica (src/game) no sabe nada de esto: solo recibe y entrega SaveData.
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

export interface SaveStore {
  readonly kind: 'file' | 'local'
  load(): Promise<SaveLoadOutcome>
  /** Asíncrono y agrupado: como mucho una escritura en vuelo; las intermedias se descartan. */
  write(json: string): void
  /** Bloqueante (cierre de la app, Ascensión, importar). */
  writeNow(json: string): boolean
  /** Tras migrar con éxito: copia la clave antigua de localStorage a `.migrated_backup` y la retira. */
  finishLocalMigration(): void
  exportSave(json: string): Promise<SaveWriteResult>
  importSave(): Promise<SaveImportResult>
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
  private inFlight = false
  private pending: string | null = null

  constructor(
    private readonly bridge: AmberFrontierApi,
    private readonly storage: Storage,
    private readonly legacyKey: string,
  ) {}

  async load(): Promise<SaveLoadOutcome> {
    const r = await this.bridge.loadSave()
    if (r.data !== null) return { text: r.data, recovered: r.recoveredFromBackup === true, migratedFromLocal: false }
    const legacy = readLocal(this.storage, this.legacyKey)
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
        const r = await this.bridge.writeSave(json)
        if (!r.ok) this.emergency(json, r.error)
      }
    } finally {
      this.inFlight = false
    }
  }

  writeNow(json: string): boolean {
    // Las escrituras asíncronas ya enviadas llegan antes al proceso principal (mismo canal IPC, en orden).
    this.pending = null
    const r = this.bridge.writeSaveSync(json)
    if (!r.ok) this.emergency(json, r.error)
    return r.ok
  }

  /** Si el disco falla, al menos la partida queda en localStorage hasta el siguiente guardado bueno. */
  private emergency(json: string, error: string | undefined): void {
    console.warn('[guardado] no se pudo escribir save.json:', error ?? 'desconocido')
    writeLocal(this.storage, this.legacyKey, json)
  }

  finishLocalMigration(): void {
    const legacy = readLocal(this.storage, this.legacyKey)
    if (!legacy) return
    // Nunca borrar sin respaldo: primero la copia, y solo si se escribió, se retira la clave antigua.
    if (writeLocal(this.storage, this.legacyKey + MIGRATED_BACKUP_SUFFIX, legacy)) {
      try {
        this.storage.removeItem(this.legacyKey)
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
}

class LocalSaveStore implements SaveStore {
  readonly kind = 'local'

  constructor(
    private readonly storage: Storage,
    private readonly key: string,
  ) {}

  load(): Promise<SaveLoadOutcome> {
    return Promise.resolve({ text: readLocal(this.storage, this.key), recovered: false, migratedFromLocal: false })
  }

  write(json: string): void {
    writeLocal(this.storage, this.key, json)
  }

  writeNow(json: string): boolean {
    return writeLocal(this.storage, this.key, json)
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
