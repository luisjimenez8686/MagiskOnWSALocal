import { ENDGAME, GRANTS } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { packKey } from '../packs/packKey'
import { SPECIALIST_IDS, type SpecialistId, type SpecialistState } from '../SpecialistSystem'
import { shownTier } from './Calibration'

/**
 * (F5·41) Guardarropa cosmético: paleta del chaleco (8) y ocultar el sombrero, por especialista.
 * Solo estética; se guarda aparte del equipo y sobrevive a la Nueva Reserva.
 */
export const PALETTE_COUNT = 8
/** (L3·31) Las 8 normales + 4 exclusivas de la Tienda de Medallas (índices 8–11)… */
export const SHOP_PALETTES_END = PALETTE_COUNT + ENDGAME.exclusivePalettes
/** …y (L4·73) 5 de las Subvenciones Científicas (índices 12–16). */
export const TOTAL_PALETTES = SHOP_PALETTES_END + GRANTS.palettes

export interface Cosmetic {
  palette: number
  hideHat: boolean
  /** (L2·46) Tier visual elegido (0–5) o -1 = el del equipo real. Solo estética. */
  look: number
  /** Mayor tier de equipo alcanzado alguna vez (desbloquea los tiers visuales; sobrevive a la Nueva Reserva). */
  best: number
  /** (L5·10) Uniforme de un paquete (`paquete/pieza`), o ''. Con él, `palette` va detrás de las del juego. */
  pack: string
}

/** Piezas de equipo que se dibujan (sin asignar: un objeto de trabajo por especialista). */
export interface ShownGear {
  gear: number
  outfit: number
  gadget: number
}

const scratch: ShownGear = { gear: 0, outfit: 0, gadget: 0 }

/**
 * (L2·46) Equipo visible: el real o el tier visual elegido en todas las piezas. Reutiliza un objeto.
 * (L5·30) Los sellos de la calibración se suman al nivel 5: solo se ven con ese aspecto.
 */
export function shownGear(m: Pick<SpecialistState, 'gear' | 'cal'>, c: Cosmetic): ShownGear {
  const v = c.look < 0 ? -1 : Math.min(c.look, c.best)
  scratch.gear = shownTier(v < 0 ? m.gear.gear : v, m.cal.gear)
  scratch.outfit = shownTier(v < 0 ? m.gear.outfit : v, m.cal.outfit)
  scratch.gadget = shownTier(v < 0 ? m.gear.gadget : v, m.cal.gadget)
  return scratch
}

/** (L2·46) Paletas desbloqueadas: 2 de inicio, +1 por estrella de reputación y +1 cada 6 logros. */
export function palettesUnlocked(stars: number, achievements: number): number {
  return Math.min(PALETTE_COUNT, 2 + Math.max(0, Math.floor(stars)) + Math.floor(achievements / 6))
}

export type WardrobeState = Record<SpecialistId, Cosmetic>

export function newWardrobe(): WardrobeState {
  const w = {} as WardrobeState
  for (const id of SPECIALIST_IDS) w[id] = { palette: 0, hideHat: false, look: -1, best: 0, pack: '' }
  return w
}

/** Lo que se guarda: el número de un uniforme de paquete solo vale en esta sesión, así que viaja su referencia. */
export function plainWardrobe(w: WardrobeState): WardrobeState {
  const out = {} as WardrobeState
  for (const id of SPECIALIST_IDS) out[id] = { ...w[id], palette: w[id].palette < TOTAL_PALETTES ? w[id].palette : 0 }
  return out
}

export function parseWardrobe(raw: unknown): WardrobeState {
  const base = newWardrobe()
  const o = asRec(raw)
  for (const id of SPECIALIST_IDS) {
    const c = asRec(o[id])
    base[id].palette = posInt(c['palette'], 0, 0, TOTAL_PALETTES - 1)
    base[id].hideHat = c['hideHat'] === true
    base[id].pack = packKey(c['pack'])
    base[id].best = posInt(c['best'], 0, 0, 5)
    const look = c['look']
    base[id].look = typeof look === 'number' && Number.isInteger(look) && look >= 0 && look <= 5 ? look : -1
  }
  return base
}
