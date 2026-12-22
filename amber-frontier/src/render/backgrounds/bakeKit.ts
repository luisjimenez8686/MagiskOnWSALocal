import { SKY_FADE } from '../../game/config'
import type { Motion } from '../Motion'
import { ctx2d } from '../sprites/pixelArt'

/** Piezas comunes del horneado de escenarios (nunca se usan por frame). */
export const TILE_W = 480

/**
 * Cómo se mueve una lámina: quieta; mecida por el viento o por la corriente (con el pie anclado); avanzando
 * por el cielo; respirando luz (haces, reflejos); u ondulando por columnas como una cortina (aurora).
 */
export type Moves = 'still' | 'sway' | 'sea' | 'drift' | 'breath' | 'curtain'

export interface Sheet {
  readonly img: HTMLCanvasElement
  readonly move: Moves
  /** Recorrido (px); en `drift`, velocidad (px/s). */
  readonly amp: number
  /** Desfase, para que nada se mueva a la vez. */
  readonly s: number
  /** Fila anclada y fila que más se mueve (una liana cuelga: su ancla está arriba). */
  readonly root: number
  readonly tip: number
  /** Franja con algo pintado. */
  readonly top: number
  readonly bottom: number
  /** Agua, luces, humo… que van justo encima de esta lámina. */
  readonly life: readonly Motion[]
}

/** (F3·24) 4 planos: lejano (cielo + montes), medio, suelo y primer plano (por delante del equipo). */
export interface SceneTiles {
  readonly far: readonly Sheet[]
  readonly mid: readonly Sheet[]
  readonly ground: readonly Sheet[]
  readonly near: readonly Sheet[]
}

/** Generador determinista: el mismo dibujo en cada horneado. */
export function rngOf(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** El degradado va de alfa 0 (arriba) a 1 en 24 px y sigue opaco: el resto del escenario queda intacto. */
export function fadeTop(c: HTMLCanvasElement): void {
  const ctx = ctx2d(c)
  const g = ctx.createLinearGradient(0, 0, 0, SKY_FADE)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, 'rgba(0,0,0,1)')
  ctx.save()
  ctx.globalCompositeOperation = 'destination-in'
  ctx.fillStyle = g
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.restore()
}
