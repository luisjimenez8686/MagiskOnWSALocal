import { MINE, PX_PER_METRE, SKY } from '../config'

/**
 * Los niveles de una isla, como los botones de un ascensor: la superficie es el 0, cada galería de la mina va hacia abajo
 * (−1, −2…) y cada altura del cielo hacia arriba (+1, +2…). Lógica pura, compartida por carteles, barras y avisos.
 */

/** Galería (0…) → nivel (−1…). */
export const mineLevel = (gallery: number): number => -gallery - 1

/** Cómo se escribe un nivel en un cartel. */
export function levelText(n: number): string {
  return n === 0 ? '0' : n > 0 ? `+${n}` : `−${-n}`
}

/** Zona de una galería: cada dos niveles cambia el terreno. */
export type MineZone = (typeof MINE.zones)[number]
export const zoneOf = (gallery: number): MineZone => MINE.zones[Math.max(0, Math.min(MINE.zones.length - 1, Math.floor(gallery / MINE.perZone)))] ?? 'roots'

/** Altura del cielo (0…) → nivel (+1…). */
export const skyLevel = (tier: number): number => tier + 1
/** Paisaje de una altura del cielo. */
export type SkyZone = (typeof SKY.zones)[number]
export const skyZoneOf = (tier: number): SkyZone => SKY.zones[Math.max(0, Math.min(SKY.levels - 1, tier))] ?? 'jungle'
/** A cuántos px sobre la isla se pisa en cada altura, y en metros. */
export const skyY = (tier: number): number => SKY.base + SKY.step * tier
export const skyMetres = (tier: number): number => Math.round(skyY(tier) / PX_PER_METRE)
