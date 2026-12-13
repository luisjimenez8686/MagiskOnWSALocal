import { asRec, posInt } from '../ExpeditionSystem'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'

/**
 * (F5·41) Guardarropa cosmético: paleta del chaleco (8) y ocultar el sombrero, por especialista.
 * Solo estética; se guarda aparte del equipo y sobrevive a la Nueva Reserva.
 */
export const PALETTE_COUNT = 8

export interface Cosmetic {
  palette: number
  hideHat: boolean
}

export type WardrobeState = Record<SpecialistId, Cosmetic>

export function newWardrobe(): WardrobeState {
  const w = {} as WardrobeState
  for (const id of SPECIALIST_IDS) w[id] = { palette: 0, hideHat: false }
  return w
}

export function parseWardrobe(raw: unknown): WardrobeState {
  const base = newWardrobe()
  const o = asRec(raw)
  for (const id of SPECIALIST_IDS) {
    const c = asRec(o[id])
    base[id].palette = posInt(c['palette'], 0, 0, PALETTE_COUNT - 1)
    base[id].hideHat = c['hideHat'] === true
  }
  return base
}
