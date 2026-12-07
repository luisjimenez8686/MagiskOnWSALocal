import type { PlayableRegionId } from '../world/RegionRegistry'

/**
 * Bastión vivo (solo datos y reglas; el dibujo vive en src/render/bastion/): trofeos de los Jefes de
 * Región, llama de la racha y paseo de las mascotas desbloqueadas. Nada se guarda: todo se deriva
 * del progreso que ya existe.
 */

/** Orden de los 6 trofeos (bit i = región i): hacha orca, cráneo de trol, cuerno carmesí, cristal de hielo, colmillo de leviatán, corona rota. */
export const TROPHY_REGIONS: readonly PlayableRegionId[] = ['forest', 'catacombs', 'volcano', 'tundra', 'abyssal_coast', 'astral_citadel']

/** Máscara de 6 bits con los Jefes de Región vencidos al menos una vez. */
export function bossTrophiesMask(bossDefeated: (r: PlayableRegionId) => boolean): number {
  let mask = 0
  TROPHY_REGIONS.forEach((r, i) => {
    if (bossDefeated(r)) mask |= 1 << i
  })
  return mask
}

/** Escalones de la llama de racha: 0 brasas · 1–6 naranja · 7–13 azul · 14–29 violeta · 30+ dorada. */
export function streakFlameTier(streak: number): 0 | 1 | 2 | 3 | 4 {
  if (streak <= 0) return 0
  if (streak < 7) return 1
  if (streak < 14) return 2
  if (streak < 30) return 3
  return 4
}

export const BASTION_LIFE = {
  /** Huecos de paseo (fracción del ancho de la ventana): a la vista, entre los edificios. */
  petSlots: [
    [0.36, 0.48],
    [0.62, 0.71],
    [0.67, 0.86],
    [0.8, 0.97],
  ] as const,
  /** Velocidad de paseo (px/s). */
  petSpeed: 14,
  /** Pausa en cada extremo (s) para olfatear o mirar alrededor. */
  petPause: 1.6,
  maxWalkers: 4,
} as const

/**
 * Posición de una mascota que pasea por su hueco: ida y vuelta con pausas en los extremos.
 * Devuelve x en px, si camina y hacia dónde mira. Sin asignaciones (escribe en `out`).
 */
export function petWalk(
  slot: number,
  time: number,
  width: number,
  out: { x: number; walking: boolean; left: boolean },
): void {
  const range = BASTION_LIFE.petSlots[slot % BASTION_LIFE.petSlots.length] ?? BASTION_LIFE.petSlots[0]
  const a = range[0] * width
  const b = range[1] * width
  const travel = Math.max(1, (b - a) / BASTION_LIFE.petSpeed)
  const pause = BASTION_LIFE.petPause
  const period = (travel + pause) * 2
  // Desfase por hueco para que no se muevan al unísono.
  const k = (time + slot * 3.7) % period
  if (k < travel) {
    out.x = a + (b - a) * (k / travel)
    out.walking = true
    out.left = false
  } else if (k < travel + pause) {
    out.x = b
    out.walking = false
    out.left = false
  } else if (k < travel * 2 + pause) {
    out.x = b - (b - a) * ((k - travel - pause) / travel)
    out.walking = true
    out.left = true
  } else {
    out.x = a
    out.walking = false
    out.left = true
  }
}
