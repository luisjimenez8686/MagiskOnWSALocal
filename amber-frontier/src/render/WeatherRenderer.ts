import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../game/config'
import type { WeatherKind } from '../game/world/biomes'

const RAIN_DROPS = 45
const ASH_FLAKES = 30
const FOG_BANDS = 3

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
    if (kind === 'rain') this.rain(ctx, time, width)
    else if (kind === 'ash') this.ash(ctx, time, width)
    else this.fog(ctx, time, width)
    ctx.restore()
  }

  private rain(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    ctx.fillStyle = 'rgba(186, 230, 253, 0.75)'
    const span = GROUND_Y - SKY_FADE
    for (let i = 0; i < RAIN_DROPS; i++) {
      const seed = (i * 7919) % 1000
      const x = (seed * 13.37 + time * 40) % (width + 40) - 20
      const y = SKY_FADE + ((seed * 3.1 + time * 220) % span)
      ctx.fillRect(x | 0, y | 0, 1, 5)
      ctx.fillRect((x | 0) - 1, (y | 0) + 5, 1, 1)
    }
    // Salpicaduras en el suelo.
    ctx.fillStyle = 'rgba(224, 242, 254, 0.6)'
    for (let i = 0; i < 12; i++) {
      const x = ((i * 977 + Math.floor(time * 6) * 131) % width) | 0
      ctx.fillRect(x, GROUND_Y - 1, 2, 1)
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
