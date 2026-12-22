import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../game/config'
import type { WeatherKind } from '../game/world/biomes'

/** Píxeles de ancho por gota (la densidad no depende del monitor) y tope de gotas. */
const RAIN_SPACING = 7
const RAIN_MAX = 420
const ASH_FLAKES = 30
const FOG_BANDS = 3
const FLASH_STRONG = 'rgba(226,232,255,0.16)'
const FLASH_SOFT = 'rgba(226,232,255,0.07)'

/**
 * Clima dentro de la franja de 140 px: lluvia tropical, niebla y ceniza suave. Las posiciones salen
 * de una fórmula del tiempo y del índice (sin estado ni asignaciones por frame). Nunca dibuja en la
 * franja transparente superior.
 */
export class WeatherRenderer {
  draw(ctx: CanvasRenderingContext2D, kind: WeatherKind, time: number, width: number, opacity: number): void {
    if (kind === 'clear') return
    ctx.save()
    ctx.globalAlpha = opacity
    if (kind === 'rain') {
      this.overcast(ctx, width, 'rgba(71, 85, 105, 0.2)')
      this.rain(ctx, time, width)
    } else if (kind === 'storm') this.storm(ctx, time, width)
    else if (kind === 'ash') this.ash(ctx, time, width)
    else if (kind === 'aurora') this.aurora(ctx, time, width)
    else this.fog(ctx, time, width)
    ctx.restore()
  }

  private rain(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    const span = GROUND_Y - SKY_FADE
    const drops = Math.min(RAIN_MAX, Math.ceil(width / RAIN_SPACING))
    // Lluvia lejana (tenue, corta, lenta) y cercana (larga, rápida): dos pasadas de un solo color.
    for (let near = 0; near < 2; near++) {
      ctx.fillStyle = near === 1 ? 'rgba(232, 244, 255, 0.85)' : 'rgba(96, 133, 170, 0.6)'
      const speed = near === 1 ? 300 : 190
      const len = near === 1 ? 6 : 4
      for (let i = near; i < drops; i += 2) {
        const fall = (i * 61.7 + time * speed) % span
        // Cada gota cae en diagonal: x depende de su altura.
        const x = ((i * RAIN_SPACING + ((i * 7919) % 11) + 12 - fall * 0.16) % width + width) % width
        ctx.fillRect(x | 0, (SKY_FADE + fall) | 0, 1, len)
        ctx.fillRect((x | 0) - 1, ((SKY_FADE + fall) | 0) + len, 1, 2)
      }
    }
    // Salpicaduras en el suelo.
    ctx.fillStyle = 'rgba(224, 242, 254, 0.75)'
    const splashes = Math.ceil(width / 40)
    for (let i = 0; i < splashes; i++) {
      const x = ((i * 977 + Math.floor(time * 6) * 131) % width) | 0
      ctx.fillRect(x, GROUND_Y + (i % 3), 3, 1)
      ctx.fillRect(x + 1, GROUND_Y + (i % 3) - 2, 1, 1)
    }
  }

  /** Cielo encapotado: velo gris solo sobre lo ya pintado (respeta el desvanecido superior de la franja). */
  private overcast(ctx: CanvasRenderingContext2D, width: number, color: string): void {
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, width, GAME_HEIGHT)
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Tormenta: lluvia más densa y un relámpago suave cada ~9 s (sin destellos fuertes). */
  private storm(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    this.overcast(ctx, width, 'rgba(51, 65, 85, 0.32)')
    this.rain(ctx, time, width)
    this.rain(ctx, time + 3.7, width)
    const cycle = time % 9
    if (cycle < 0.35) {
      ctx.fillStyle = cycle < 0.12 ? FLASH_STRONG : FLASH_SOFT
      ctx.fillRect(0, SKY_FADE, width, GAME_HEIGHT - SKY_FADE)
      // Rayo quebrado en una x que cambia con cada ciclo.
      const x0 = ((Math.floor(time / 9) * 389) % Math.max(1, width - 80)) + 40
      ctx.fillStyle = '#fef9c3'
      let x = x0
      for (let y = SKY_FADE; y < 84; y += 6) {
        ctx.fillRect(x, y, 1, 6)
        x += ((y * 7) % 5) - 2
      }
    }
  }

  /** Aurora boreal: cintas verdes y violetas ondulando en la parte alta del cielo. */
  private aurora(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    for (let band = 0; band < 2; band++) {
      ctx.fillStyle = band === 0 ? 'rgba(52, 211, 153, 0.28)' : 'rgba(167, 139, 250, 0.22)'
      for (let x = 0; x < width; x += 3) {
        const y = SKY_FADE + 6 + band * 10 + Math.sin(x * 0.012 + time * 0.5 + band) * 6 + Math.sin(x * 0.031 - time * 0.3) * 3
        const h = 10 + Math.sin(x * 0.02 + time * 0.8 + band * 2) * 5
        ctx.fillRect(x, y | 0, 3, h | 0)
      }
    }
  }

  private ash(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    ctx.fillStyle = 'rgba(214, 211, 209, 0.8)'
    const span = GROUND_Y - SKY_FADE
    for (let i = 0; i < ASH_FLAKES; i++) {
      const seed = (i * 4049) % 997
      const x = (seed * 5.3 - time * 12 + Math.sin(time + i) * 6) % width
      const y = SKY_FADE + ((seed * 1.7 + time * 14) % span)
      ctx.fillRect((x < 0 ? x + width : x) | 0, y | 0, 2, 1)
    }
  }

  private fog(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    for (let i = 0; i < FOG_BANDS; i++) {
      const y = 70 + i * 16
      const x = ((time * (6 + i * 3)) % width) - width
      ctx.fillStyle = i === 1 ? 'rgba(241, 245, 249, 0.22)' : 'rgba(226, 232, 240, 0.16)'
      ctx.fillRect(x | 0, y, width * 2, 10)
    }
    ctx.fillStyle = 'rgba(241, 245, 249, 0.1)'
    ctx.fillRect(0, SKY_FADE, width, GAME_HEIGHT - SKY_FADE)
  }
}
