import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../game/config'
import type { WeatherKind } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'
import { oval } from './sprites/hdDraw'

/** Píxeles de ancho por gota (la densidad no depende del monitor) y tope de gotas. */
const RAIN_SPACING = 7
const RAIN_MAX = 420
const ASH_FLAKES = 30
/** (L4·25) Densidad por ancho y tope de cada clima nuevo. */
const SAND_SPACING = 6
const SAND_MAX = 320
const SPORE_SPACING = 20
const SPORE_MAX = 110
const CRYSTAL_SPACING = 17
const CRYSTAL_MAX = 130
const FOG_BANDS = 3
const FLASH_STRONG = 'rgba(226,232,255,0.16)'
const FLASH_SOFT = 'rgba(226,232,255,0.07)'

/**
 * Clima dentro de la franja de 140 px: lluvia tropical, niebla y ceniza suave. Las posiciones salen
 * de una fórmula del tiempo y del índice (sin estado ni asignaciones por frame). Nunca dibuja en la
 * franja transparente superior.
 */
export class WeatherRenderer {
  draw(ctx: CanvasRenderingContext2D, kind: WeatherKind, time: number, width: number, opacity: number, phase: DayPhase = 'day'): void {
    if (kind === 'clear') return
    ctx.save()
    ctx.globalAlpha = opacity
    if (kind === 'rain') {
      this.overcast(ctx, width, 'rgba(71, 85, 105, 0.2)')
      this.rain(ctx, time, width)
    } else if (kind === 'storm') this.storm(ctx, time, width)
    else if (kind === 'ash') this.ash(ctx, time, width)
    else if (kind === 'aurora') this.aurora(ctx, time, width)
    else if (kind === 'sandstorm') this.sandstorm(ctx, time, width)
    else if (kind === 'spores') this.spores(ctx, time, width, opacity)
    else if (kind === 'mineral') this.mineral(ctx, time, width, opacity)
    else if (kind === 'eclipse') this.eclipse(ctx, time, width, opacity, phase)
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

  /** (L4·25) Tormenta de Arena: velo ocre, bandas de polvo que ondulan y granos casi horizontales. */
  private sandstorm(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    this.overcast(ctx, width, 'rgba(180, 108, 46, 0.3)')
    for (let b = 0; b < 4; b++) {
      ctx.fillStyle = b % 2 === 0 ? 'rgba(240, 190, 118, 0.2)' : 'rgba(150, 88, 38, 0.16)'
      for (let x = 0; x < width; x += 6) {
        const q = x + time * (90 + b * 45)
        const y = 44 + b * 19 + Math.sin(q * 0.013 + b * 2) * 8 + Math.sin(q * 0.041) * 3
        ctx.fillRect(x, y | 0, 6, (9 + Math.sin(q * 0.022 + b) * 6) | 0)
      }
    }
    const grains = Math.min(SAND_MAX, Math.ceil(width / SAND_SPACING))
    const span = GAME_HEIGHT - SKY_FADE - 4
    for (let near = 0; near < 2; near++) {
      ctx.fillStyle = near === 1 ? 'rgba(255, 226, 170, 0.9)' : 'rgba(196, 132, 66, 0.75)'
      for (let i = near; i < grains; i += 2) {
        const speed = (near === 1 ? 420 : 260) + (i % 7) * 18
        const x = width - ((i * 173.3 + time * speed) % (width + 40))
        const y = SKY_FADE + ((i * 47.9 + time * 14 + Math.sin(time * 2 + i) * 4) % span)
        ctx.fillRect(x | 0, y | 0, near === 1 ? 7 : 4, 1)
      }
    }
  }

  /** (L4·25) Esporas luminosas: caen despacio, cada una con su halo que respira. */
  private spores(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number): void {
    this.overcast(ctx, width, 'rgba(13, 88, 82, 0.16)')
    const n = Math.min(SPORE_MAX, Math.ceil(width / SPORE_SPACING))
    const span = GROUND_Y - SKY_FADE
    for (let i = 0; i < n; i++) {
      const fall = (i * 37.7 + time * (9 + (i % 5) * 2)) % span
      const x = ((((i * 131.3 + Math.sin(time * 0.7 + i) * 16 + time * 4) % width) + width) % width) | 0
      const y = (SKY_FADE + fall) | 0
      const g = 0.5 + 0.5 * Math.sin(time * 2 + i * 1.7)
      const warm = i % 4 === 0
      ctx.globalAlpha = opacity * (0.18 + g * 0.2)
      ctx.fillStyle = warm ? '#fde047' : '#2dd4bf'
      ctx.fillRect(x - 2, y - 1, 5, 3)
      ctx.fillRect(x - 1, y - 2, 3, 5)
      ctx.globalAlpha = opacity
      ctx.fillStyle = warm ? '#fef9c3' : '#ccfbf1'
      ctx.fillRect(x, y, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1)
    }
    ctx.globalAlpha = opacity
  }

  /** (L4·25) Viento Mineral: cintas de polvo violeta y cristales que centellean. */
  private mineral(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number): void {
    this.overcast(ctx, width, 'rgba(109, 40, 140, 0.15)')
    for (let b = 0; b < 3; b++) {
      ctx.fillStyle = b === 1 ? 'rgba(240, 171, 252, 0.2)' : 'rgba(167, 139, 250, 0.2)'
      for (let x = 0; x < width; x += 4) {
        const q = x - time * (34 + b * 16)
        const y = 52 + b * 21 + Math.sin(q * 0.017 + b * 1.7) * 11
        const h = 3 + Math.sin(q * 0.035 + b) * 2.5
        if (h > 1) ctx.fillRect(x, y | 0, 4, h | 0)
      }
    }
    const n = Math.min(CRYSTAL_MAX, Math.ceil(width / CRYSTAL_SPACING))
    for (let i = 0; i < n; i++) {
      const x = ((i * 89.7 + time * (46 + (i % 5) * 9)) % (width + 10)) | 0
      const y = (SKY_FADE + 6 + ((i * 53 + Math.sin(time * 1.2 + i) * 7) % 90)) | 0
      const tw = Math.sin(time * 5 + i * 2.3)
      ctx.globalAlpha = opacity * (tw > 0.7 ? 1 : 0.65)
      ctx.fillStyle = i % 3 === 0 ? '#fdf4ff' : i % 3 === 1 ? '#e879f9' : '#c4b5fd'
      ctx.fillRect(x, y, 2, 1)
      if (tw > 0.7) {
        ctx.fillRect(x - 1, y, 4, 1)
        ctx.fillRect(x, y - 1, 1, 3)
      }
    }
    ctx.globalAlpha = opacity
  }

  /** (L4·25) Eclipse Breve: penumbra y disco negro con corona (de noche, luna cobriza). */
  private eclipse(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number, phase: DayPhase): void {
    const night = phase === 'night'
    this.overcast(ctx, width, night ? 'rgba(60, 10, 20, 0.28)' : 'rgba(18, 12, 52, 0.52)')
    const x = Math.round(width * 0.7)
    const y = 47
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.4)
    ctx.globalAlpha = opacity * (0.12 + pulse * 0.05)
    oval(ctx, x, y, 27, 21, night ? '#f87171' : '#fde68a')
    ctx.globalAlpha = opacity * 0.24
    oval(ctx, x, y, 19, 17, night ? '#fb923c' : '#fff7d6')
    ctx.globalAlpha = opacity
    if (night) {
      oval(ctx, x, y, 11, 11, '#7c2d12')
      oval(ctx, x - 1, y - 1, 10, 10, '#c2512c')
      oval(ctx, x - 4, y - 3, 3, 2, '#e07b4c')
      oval(ctx, x + 4, y + 3, 2, 2, '#9a3412')
      return
    }
    // Rayos de la corona: giran muy despacio.
    ctx.fillStyle = '#fff3c4'
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + time * 0.05
      const len = 15 + (i % 2) * 5 + Math.sin(time * 1.3 + i) * 2
      for (let r = 13; r < len; r += 2) ctx.fillRect((x + Math.cos(a) * r) | 0, (y + Math.sin(a) * r) | 0, 1, 1)
    }
    oval(ctx, x, y, 12, 12, '#fff7d6')
    oval(ctx, x, y, 11, 11, '#0b0a1c')
    // Anillo de diamante.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x + 8, y - 9, 3, 3)
    if (pulse > 0.6) {
      ctx.fillRect(x + 5, y - 8, 9, 1)
      ctx.fillRect(x + 9, y - 12, 1, 9)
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
