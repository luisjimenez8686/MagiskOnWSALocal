import { GAME_HEIGHT, GROUND_Y } from '../game/config'
import type { BiomeId } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'
import { density } from './screen'
import { fill } from './sprites/hdDraw'

/** Parallax del plano medio (el mismo de BackgroundRenderer). */
const MID = 0.45
const STAR_ROWS = 34

/**
 * (L4·22 y 23) Fenómenos que abarcan toda la pantalla y no caben en una lámina: la estrella fugaz de las
 * Dunas y el Salar, el Mar de Estrellas y el espejo de sal. Lo demás (hongos, flores, vapor, fauna) vive en
 * la receta de cada bioma. Todo sale de fórmulas del tiempo: sin estado ni asignaciones por frame.
 */
export class BiomeLifeRenderer {
  drawBack(ctx: CanvasRenderingContext2D, biome: BiomeId, phase: DayPhase, time: number, distance: number, width: number): void {
    if (phase !== 'night') return
    if (biome === 'ochre_dunes' || biome === 'mirror_salt') this.shootingStar(ctx, time, width)
    if (biome === 'mirror_salt') this.seaOfStars(ctx, time, distance, width)
  }

  /**
   * (L4) Espejo del Salar: copia invertida y achatada de lo que hay sobre el suelo, para que el equipo y los
   * dinosaurios se reflejen bajo sus pies. Una sola copia del propio lienzo por frame.
   */
  drawMirror(ctx: CanvasRenderingContext2D, width: number, opacity: number): void {
    const h = GAME_HEIGHT - GROUND_Y - 1
    const k = density(ctx)
    ctx.save()
    ctx.setTransform(k, 0, 0, -k, 0, GAME_HEIGHT * k)
    ctx.globalAlpha = 0.34 * opacity
    ctx.drawImage(ctx.canvas, 0, (GROUND_Y - 46) * k, width * k, 46 * k, 0, 0, width, h)
    ctx.restore()
  }

  /** Una estrella fugaz cada ~6 s, con cola que se apaga. */
  private shootingStar(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    const c = time % 6
    if (c > 0.8) return
    const seed = Math.floor(time / 6)
    const x = ((seed * 463) % Math.max(1, width - 160)) + 120 - c * 130
    const y = 27 + ((seed * 17) % 18) + c * 30
    for (let k = 0; k < 18; k++) {
      ctx.globalAlpha = (1 - k / 18) * (1 - c / 0.8)
      fill(ctx, x + k * 2.6, y - k * 0.6, k < 2 ? 3 : 2, k < 2 ? 2 : 1, k < 3 ? '#ffffff' : k < 9 ? '#c7d2fe' : '#8b9cf0')
    }
    ctx.globalAlpha = 1
  }

  /** Mar de Estrellas: el suelo del Salar devuelve el cielo; cada estrella tiembla en el agua. */
  private seaOfStars(ctx: CanvasRenderingContext2D, time: number, distance: number, width: number): void {
    const n = Math.min(120, Math.ceil(width / STAR_ROWS) * 3)
    for (let i = 0; i < n; i++) {
      const tw = Math.sin(time * 1.3 + i * 1.9)
      if (tw < -0.3) continue
      const y = 106 + ((i * 23) % 32)
      const near = y > GROUND_Y - 4
      const x = ((((i * 211 - distance * (near ? 1 : MID)) % width) + width) % width) | 0
      ctx.globalAlpha = 0.45 + tw * 0.4
      ctx.fillStyle = i % 5 === 0 ? '#f5d0fe' : i % 3 === 0 ? '#a5f3fc' : '#ffffff'
      ctx.fillRect(x, y, 1, near ? 2 : 1)
      if (tw > 0.7) ctx.fillRect(x - 1, y, 3, 1)
    }
    ctx.globalAlpha = 1
  }
}
