import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../game/config'
import type { WeatherKind } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'
import { auroraSheet, boltArt, dustSheet, ECLIPSE, eclipseArt, fogSheet, mineralSheet, VEIL_W } from './WeatherArt'

/** Píxeles de ancho por gota (la densidad no depende del monitor) y tope de gotas. */
const RAIN_SPACING = 7
const RAIN_MAX = 420
const ASH_SPACING = 24
const ASH_MAX = 110
/** (L4·25) Densidad por ancho y tope de cada clima nuevo. */
const SAND_SPACING = 6
const SAND_MAX = 320
const SPORE_SPACING = 20
const SPORE_MAX = 110
const CRYSTAL_SPACING = 17
const CRYSTAL_MAX = 130
const FLASH_STRONG = 'rgba(226,232,255,0.16)'
const FLASH_SOFT = 'rgba(226,232,255,0.07)'
const BOLTS = 3

/** Láminas de cada clima, horneadas al estrenarlo. */
type Baked = 'fog' | 'dust' | 'mineral' | 'aurora' | 'bolt' | 'sun' | 'moon'

/**
 * Clima dentro de la franja de 140 px. Los velos (niebla, polvo, aurora) son láminas en bucle que se deslizan a
 * distinta velocidad; las partículas salen de una fórmula del tiempo y del índice (sin estado ni asignaciones
 * por frame). Nunca dibuja en la franja transparente superior.
 */
export class WeatherRenderer {
  private readonly art = new Map<Baked, readonly HTMLCanvasElement[]>()

  draw(ctx: CanvasRenderingContext2D, kind: WeatherKind, time: number, width: number, opacity: number, phase: DayPhase = 'day'): void {
    if (kind === 'clear') return
    ctx.save()
    ctx.globalAlpha = opacity
    if (kind === 'rain') {
      this.overcast(ctx, width, 'rgba(71, 85, 105, 0.2)')
      this.rain(ctx, time, width)
    } else if (kind === 'storm') this.storm(ctx, time, width)
    else if (kind === 'ash') this.ash(ctx, time, width)
    else if (kind === 'aurora') this.aurora(ctx, time, width, opacity)
    else if (kind === 'sandstorm') this.sandstorm(ctx, time, width)
    else if (kind === 'spores') this.spores(ctx, time, width, opacity)
    else if (kind === 'mineral') this.mineral(ctx, time, width, opacity)
    else if (kind === 'eclipse') this.eclipse(ctx, time, width, opacity, phase)
    else this.fog(ctx, time, width)
    ctx.restore()
  }

  private baked(k: Baked): readonly HTMLCanvasElement[] {
    let l = this.art.get(k)
    if (!l) {
      l = k === 'fog' ? [fogSheet(3, 34), fogSheet(8, 40), fogSheet(5, 30)]
        : k === 'dust' ? [dustSheet(4, 84, true), dustSheet(9, 96, false)]
          : k === 'mineral' ? [mineralSheet(2, 44), mineralSheet(7, 52), mineralSheet(4, 40)]
            : k === 'aurora' ? [auroraSheet(2, 62), auroraSheet(5, 54)]
              : k === 'bolt' ? Array.from({ length: BOLTS }, (_, i) => boltArt(i * 5 + 2))
                : [eclipseArt(k === 'moon')]
      this.art.set(k, l)
    }
    return l
  }

  /** Lámina en bucle a lo ancho, desplazada `off` px. */
  private slide(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement | undefined, off: number, y: number, width: number): void {
    if (!img) return
    for (let x = -Math.round(((off % VEIL_W) + VEIL_W) % VEIL_W); x < width; x += VEIL_W) ctx.drawImage(img, x, Math.round(y))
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
    // Salpicaduras en el suelo: corona que se abre y onda que se apaga.
    const splashes = Math.ceil(width / 26)
    for (let i = 0; i < splashes; i++) {
      const t = time * 2.6 + i * 0.37
      const p = t % 1
      const x = ((i * 977 + Math.floor(t) * 131) % width) | 0
      const y = GROUND_Y + 1 + ((i * 5) % 12)
      const r = 1 + Math.round(p * 3)
      ctx.fillStyle = p < 0.5 ? 'rgba(240, 250, 255, 0.85)' : 'rgba(200, 226, 246, 0.45)'
      ctx.fillRect(x - r, y, 1, 1)
      ctx.fillRect(x + r, y, 1, 1)
      if (p < 0.5) {
        ctx.fillRect(x - r + 1, y - 1 - Math.round(p * 4), 1, 1)
        ctx.fillRect(x + r - 1, y - 2 - Math.round(p * 3), 1, 1)
        ctx.fillRect(x, y - 1, 1, 1)
      } else ctx.fillRect(x - r + 1, y + 1, r * 2 - 1, 1)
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
    const cycle = time % 9
    if (cycle < 0.35) {
      ctx.fillStyle = cycle < 0.12 ? FLASH_STRONG : FLASH_SOFT
      ctx.fillRect(0, SKY_FADE, width, GAME_HEIGHT - SKY_FADE)
      // Rayo ramificado en una x que cambia con cada ciclo.
      const n = Math.floor(time / 9)
      const img = this.baked('bolt')[n % BOLTS]
      if (img) ctx.drawImage(img, (n * 389) % Math.max(1, width - 90), SKY_FADE)
    }
    this.rain(ctx, time, width)
    this.rain(ctx, time + 3.7, width)
  }

  /** Aurora boreal: dos cortinas de rayos que se cruzan y respiran en la parte alta del cielo. */
  private aurora(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number): void {
    const l = this.baked('aurora')
    ctx.globalCompositeOperation = 'lighter'
    for (let i = 0; i < 2; i++) {
      ctx.globalAlpha = opacity * (0.62 + 0.3 * Math.sin(time * 0.45 + i * 2.2))
      this.slide(ctx, l[i], time * (i ? -5 : 7) + i * 140, SKY_FADE - 4 + i * 9 + Math.sin(time * 0.3 + i) * 3, width)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = opacity
  }

  /** (L4·25) Tormenta de Arena: murallas de polvo que ruedan y granos casi horizontales. */
  private sandstorm(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    this.overcast(ctx, width, 'rgba(180, 108, 46, 0.28)')
    const l = this.baked('dust')
    this.slide(ctx, l[0], time * 70, 30 + Math.sin(time * 0.5) * 3, width)
    this.slide(ctx, l[1], time * 150 + 120, 40 + Math.sin(time * 0.8 + 2) * 4, width)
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

  /** (L4·25) Esporas luminosas: caen despacio, cada una con su halo que respira y su penacho. */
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
      ctx.globalAlpha = opacity * (0.1 + g * 0.14)
      ctx.fillStyle = warm ? '#fde047' : '#2dd4bf'
      ctx.fillRect(x - 3, y - 1, 7, 3)
      ctx.fillRect(x - 1, y - 3, 3, 7)
      ctx.fillRect(x - 2, y - 2, 5, 5)
      ctx.globalAlpha = opacity
      ctx.fillStyle = warm ? '#fef9c3' : '#ccfbf1'
      ctx.fillRect(x, y, 1, 1)
      if (i % 3 === 0) {
        // Vilano: tallo y corona de filamentos.
        ctx.fillRect(x, y - 1, 1, 2)
        ctx.globalAlpha = opacity * 0.7
        ctx.fillRect(x - 1, y - 2, 1, 1)
        ctx.fillRect(x + 1, y - 2, 1, 1)
        ctx.fillRect(x, y - 3, 1, 1)
      }
    }
    ctx.globalAlpha = opacity
  }

  /** (L4·25) Viento Mineral: cintas de polvo violeta y cristales que centellean. */
  private mineral(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number): void {
    this.overcast(ctx, width, 'rgba(109, 40, 140, 0.15)')
    const l = this.baked('mineral')
    for (let b = 0; b < 3; b++) this.slide(ctx, l[b], -time * (34 + b * 16) + b * 130, 34 + b * 23 + Math.sin(time * 0.6 + b * 2) * 4, width)
    const n = Math.min(CRYSTAL_MAX, Math.ceil(width / CRYSTAL_SPACING))
    for (let i = 0; i < n; i++) {
      const x = ((i * 89.7 + time * (46 + (i % 5) * 9)) % (width + 10)) | 0
      const y = (SKY_FADE + 6 + ((i * 53 + Math.sin(time * 1.2 + i) * 7) % 90)) | 0
      const tw = Math.sin(time * 5 + i * 2.3)
      ctx.globalAlpha = opacity * (tw > 0.7 ? 1 : 0.65)
      ctx.fillStyle = i % 3 === 0 ? '#fdf4ff' : i % 3 === 1 ? '#e879f9' : '#c4b5fd'
      ctx.fillRect(x, y, 2, 1)
      if (i % 4 === 0) ctx.fillRect(x + 1, y - 1, 1, 3)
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
    const y = 51
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.4)
    const img = this.baked(night ? 'moon' : 'sun')[0]
    if (!img) return
    ctx.globalAlpha = opacity * (0.82 + pulse * 0.18)
    ctx.drawImage(img, x - ECLIPSE / 2, y - ECLIPSE / 2)
    ctx.globalAlpha = opacity
    if (night) return
    // Anillo de diamante.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x + 8, y - 10, 3, 3)
    if (pulse > 0.6) {
      ctx.fillRect(x + 5, y - 9, 9, 1)
      ctx.fillRect(x + 9, y - 13, 1, 9)
    }
  }

  /** Ceniza: copos de tres tamaños que se mecen al caer, unos claros y otros aún encendidos. */
  private ash(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    this.overcast(ctx, width, 'rgba(70, 58, 66, 0.12)')
    const span = GROUND_Y - SKY_FADE
    const n = Math.min(ASH_MAX, Math.ceil(width / ASH_SPACING))
    for (let i = 0; i < n; i++) {
      const v = 9 + (i % 5) * 3
      const x = ((((i * 143.7 - time * (8 + (i % 3) * 4) + Math.sin(time * 0.9 + i) * 9) % width) + width) % width) | 0
      const y = (SKY_FADE + ((i * 47.3 + time * v) % span)) | 0
      ctx.fillStyle = i % 9 === 0 ? 'rgba(255, 168, 84, 0.95)' : i % 3 === 0 ? 'rgba(238, 234, 232, 0.9)' : 'rgba(176, 168, 172, 0.8)'
      const turn = Math.floor(time * 2 + i) % 2
      if (i % 4 === 0) {
        ctx.fillRect(x, y, 3, 1)
        ctx.fillRect(x + turn, y - 1, 2, 1)
      } else ctx.fillRect(x, y, turn ? 2 : 1, turn ? 1 : 2)
    }
  }

  private fog(ctx: CanvasRenderingContext2D, time: number, width: number): void {
    ctx.fillStyle = 'rgba(228, 238, 246, 0.12)'
    ctx.fillRect(0, SKY_FADE, width, GAME_HEIGHT - SKY_FADE)
    const l = this.baked('fog')
    for (let i = 0; i < 3; i++) this.slide(ctx, l[i], time * (6 + i * 4) * (i === 1 ? -1 : 1) + i * 150, 62 + i * 19 + Math.sin(time * 0.35 + i * 2) * 2, width)
  }
}
