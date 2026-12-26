/**
 * (L5·10) Los cuatro pedestales de la plaza: cada pieza se gana una vez (el Trofeo S de los Inspectores, la fuente de
 * ámbar, la maqueta de las catorce islas y la campana de contención) y se coloca en el pedestal que se quiera. Solo adornan.
 * Lógica pura; se guarda en la sección `honour` y sobrevive a la Nueva Reserva.
 */
import { PEDESTAL } from '../config'
import { asRec } from '../ExpeditionSystem'

export const PIECE_IDS = ['trophy', 'fountain', 'model', 'bell'] as const
export type PieceId = (typeof PIECE_IDS)[number]

export interface HonourState {
  /** Piezas ganadas, en el orden en que llegaron. */
  earned: PieceId[]
  /** Qué hay en cada pedestal, de izquierda a derecha. */
  slots: (PieceId | null)[]
}

/** Lo que mide el mundo para cada pieza (objeto reutilizado). */
export type PieceFacts = Record<PieceId, number>
export const newPieceFacts = (): PieceFacts => ({ trophy: 0, fountain: 0, model: 0, bell: 0 })

export const newHonour = (): HonourState => ({ earned: [], slots: Array.from({ length: PEDESTAL.slots }, () => null) })

/** Las que se acaban de ganar (ya apuntadas). */
export function earnPieces(s: HonourState, f: PieceFacts, out: PieceId[]): readonly PieceId[] {
  out.length = 0
  for (const id of PIECE_IDS) if (f[id] >= PEDESTAL.goal[id] && !s.earned.includes(id)) {
    s.earned.push(id)
    out.push(id)
  }
  return out
}

/**
 * Coloca una pieza ganada en un pedestal. Si estaba en otro, se cambia de sitio con la que hubiera; si ya estaba en ese,
 * se retira. Devuelve si algo cambió.
 */
export function placePiece(s: HonourState, id: PieceId, slot: number): boolean {
  if (!Number.isInteger(slot) || slot < 0 || slot >= s.slots.length || !s.earned.includes(id)) return false
  const from = s.slots.indexOf(id)
  if (from === slot) {
    s.slots[slot] = null
    return true
  }
  const there = s.slots[slot] ?? null
  s.slots[slot] = id
  if (from >= 0) s.slots[from] = there
  return true
}

/** ¿Hay alguna pieza puesta? Con la primera, la plaza se ensancha para los cuatro pedestales. */
export const anyPiece = (slots: readonly (PieceId | null)[]): boolean => {
  for (const p of slots) if (p !== null) return true
  return false
}

const pieceOf = (v: unknown): PieceId | null => PIECE_IDS.find((id) => id === v) ?? null

/** Cada pieza una sola vez, solo las conocidas y ningún pedestal con lo que no se ha ganado. Sin la sección, null. */
export function parseHonour(raw: unknown): HonourState | null {
  if (raw === undefined) return null
  const s = newHonour()
  const o = asRec(raw)
  if (Array.isArray(o['earned'])) for (const v of o['earned'] as unknown[]) {
    const id = pieceOf(v)
    if (id && !s.earned.includes(id)) s.earned.push(id)
  }
  const slots = Array.isArray(o['slots']) ? o['slots'] : []
  for (let i = 0; i < s.slots.length; i++) {
    const id = pieceOf(slots[i])
    if (id && s.earned.includes(id) && !s.slots.includes(id)) s.slots[i] = id
  }
  return s
}
