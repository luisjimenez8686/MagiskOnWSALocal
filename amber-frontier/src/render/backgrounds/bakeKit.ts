import { SKY_FADE } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { oval } from '../sprites/hdDraw'
import { ctx2d, type Ctx2D } from '../sprites/pixelArt'

/** Piezas comunes del horneado de escenarios (nunca se usan por frame). */
export const TILE_W = 480

/** (F3·24) 4 planos: lejano (cielo + montes), medio, suelo y primer plano (por delante del equipo). */
export interface SceneTiles {
  far: HTMLCanvasElement
  mid: HTMLCanvasElement
  ground: HTMLCanvasElement
  near: HTMLCanvasElement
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

/** Dibuja `fn` en x y en x±TILE_W para que lo que cruce el borde del tile envuelva sin costura. */
export function wrap(fn: (ox: number) => void): void {
  fn(0)
  fn(-TILE_W)
  fn(TILE_W)
}

/** Halo suave (3 capas) para una luz; se pinta después del contorno. */
export function halo(ctx: Ctx2D, x: number, y: number, rx: number, ry: number, c: string, a: number): void {
  ctx.save()
  for (let k = 3; k >= 1; k--) {
    ctx.globalAlpha = a * (0.45 / k)
    oval(ctx, x, y, rx * (0.6 + k * 0.35), ry * (0.6 + k * 0.35), c)
  }
  ctx.restore()
}

/** Tinte que se aplica (source-atop) sobre montes y decorados para la fase. */
const TINT: Readonly<Record<DayPhase, { color: string; alpha: number } | null>> = {
  dawn: { color: '#f9a8d4', alpha: 0.16 },
  day: null,
  dusk: { color: '#c2410c', alpha: 0.28 },
  night: { color: '#0f1d4a', alpha: 0.55 },
}

export function tint(c: HTMLCanvasElement, phase: DayPhase, strength = 1): void {
  const t = TINT[phase]
  if (!t) return
  const ctx = ctx2d(c)
  ctx.save()
  ctx.globalCompositeOperation = 'source-atop'
  ctx.globalAlpha = t.alpha * strength
  ctx.fillStyle = t.color
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.restore()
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
