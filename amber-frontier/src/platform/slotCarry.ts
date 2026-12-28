import { isSaveSlot, type SaveSlot } from '../../shared/ipc'

/**
 * (L5·92) Al abrir otra partida la ventana se recarga entera, para que no quede nada de la anterior. Lo único que cruza es qué
 * ranura se abrió y los ajustes que había: una partida nueva empieza con el mismo idioma, tamaño y sonido.
 */
const KEY = 'amber.slot'

export interface SlotCarry {
  readonly slot: SaveSlot
  readonly settings: unknown
}

export function leaveCarry(storage: Storage, carry: SlotCarry): void {
  try {
    storage.setItem(KEY, JSON.stringify(carry))
  } catch {
    /* sin ese recado, la partida nueva empieza con los ajustes de serie */
  }
}

/** Se lee una sola vez. */
export function takeCarry(storage: Storage): SlotCarry | null {
  try {
    const text = storage.getItem(KEY)
    if (text === null) return null
    storage.removeItem(KEY)
    const v: unknown = JSON.parse(text)
    if (typeof v !== 'object' || v === null) return null
    const { slot, settings } = v as { slot?: unknown; settings?: unknown }
    return isSaveSlot(slot) ? { slot, settings } : null
  } catch {
    return null
  }
}
