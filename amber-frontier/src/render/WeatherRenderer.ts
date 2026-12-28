import { GAME_HEIGHT, GROUND_Y, SKY_FADE } from '../game/config'
import { isSea, type BiomeId, type WeatherKind } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'
import { soft } from './softLight'
import { auroraSheet, BOLT_H, BOLT_W, boltArt, cloudGlow, dustSheet, ECLIPSE, eclipseArt, fogSheet, GLOW_W, goldMotes, mineralSheet, MOTE, sandStream, stormDeck, VEIL_W, type BoltArt } from './WeatherArt'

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
/** (L4·45) Rayos: cuántos distintos hay, cada cuánto cae uno y su guion (s): guía, descarga, réplica y rescoldo. */
const BOLTS = 5
const BOLT_EVERY = 9
const BOLT_LEADER = 0.16
const BOLT_STROKE = 0.3
const BOLT_RETURN = 0.44
const BOLT_END = 0.95
/** Relámpago lejano, dentro de las nubes: periodo y duración. */
const SHEET_EVERY = 3.7
const SHEET_SECONDS = 0.7
/** (L4·45) Arena suelta de las Dunas y motas doradas del atardecer: densidad por ancho y tope. */
const DRIFT_SPACING = 9
const DRIFT_MAX = 200
const GOLD_SPACING = 13
const GOLD_MAX = 140

/** Láminas de cada clima, horneadas al estrenarlo. */
type Baked = 'fog' | 'dust' | 'mineral' | 'aurora' | 'sun' | 'moon' | 'deck' | 'glow' | 'stream' | 'gold'

/**
 * Clima dentro de la franja de 140 px. Los velos (niebla, polvo, aurora) son láminas en bucle que se deslizan a
 * distinta velocidad; las partículas salen de una fórmula del tiempo y del índice (sin estado ni asignaciones
 * por frame). Nunca dibuja en la franja transparente superior.
 */
export class WeatherRenderer {
  private readonly art = new Map<Baked, readonly HTMLCanvasElement[]>()
  private readonly bolts: (BoltArt | undefined)[] = []

  /**
   * (L4·45) Aire del lugar, haga el tiempo que haga: arena que corre en las Dunas y polvo dorado al atardecer.
   * `biome` es null en el Parque. Bajo el agua no hay nada de esto.
   */
  ambience(ctx: CanvasRenderingContext2D, biome: BiomeId | null, kind: WeatherKind, phase: DayPhase, time: number, width: number, opacity: number): void {
    if (isSea(biome)) return
    const wet = kind === 'rain' || kind === 'storm'
    const sand = biome === 'ochre_dunes' && kind !== 'sandstorm' && !wet
    const gold = phase === 'dusk' && !wet && kind !== 'sandstorm' && kind !== 'ash'
    if (!sand && !gold) return
    ctx.save()
    if (sand) this.drift(ctx, time, width, opacity)
    if (gold) this.gold(ctx, time, width, opacity)
    ctx.restore()
  }

  /** Viento a rachas: culebras de arena a ras de suelo y granos sueltos en horizontal. */
  private drift(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number): void {
    const gust = 0.5 + 0.5 * Math.sin(time * 0.42) * Math.sin(time * 0.17 + 1)
    const l = this.baked('stream')
    ctx.globalAlpha = opacity * (0.45 + gust * 0.55)
    this.slide(ctx, l[0], time * 88, GROUND_Y - 15, width)
    ctx.globalAlpha = opacity * (0.35 + gust * 0.65)
    this.slide(ctx, l[1], time * 136 + 150, GROUND_Y - 3, width)
    ctx.globalAlpha = opacity
    const n = Math.min(DRIFT_MAX, Math.ceil(width / DRIFT_SPACING))
    const span = GROUND_Y - SKY_FADE - 18
    for (let i = 0; i < n; i++) {
      const near = i % 3 === 0
      const x = width + 12 - ((i * 173.3 + time * ((near ? 250 : 165) + (i % 5) * 17)) % (width + 24))
      // La mayoría vuela bajo; unos pocos suben con la racha.
      const lift = ((i * 47.9) % 100) / 100
      const y = GROUND_Y - 4 - lift * lift * span * (0.55 + gust * 0.45) + Math.sin(time * 1.8 + i) * 3
      // Cabeza clara y estela tostada, para que se lea igual sobre el cielo que sobre la arena.
      ctx.fillStyle = near ? 'rgba(176, 108, 50, 0.6)' : 'rgba(196, 130, 66, 0.45)'
      ctx.fillRect((x | 0) + 2, y | 0, near ? 8 : 4, 1)
      ctx.fillStyle = near ? 'rgba(255, 244, 212, 0.98)' : 'rgba(248, 208, 144, 0.9)'
      ctx.fillRect(x | 0, y | 0, near ? 3 : 2, 1)
    }
  }

  /** Motas doradas que flotan al trasluz: suben despacio, se mecen y titilan. */
  private gold(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number): void {
    const img = this.baked('gold')[0]
    if (!img) return
    ctx.globalCompositeOperation = 'lighter'
    const n = Math.min(GOLD_MAX, Math.ceil(width / GOLD_SPACING))
    const span = GROUND_Y - SKY_FADE - 10
    for (let i = 0; i < n; i++) {
      const size = i % 5 === 0 ? 2 : i % 2 === 0 ? 1 : 0
      const x = ((((i * 137.5 + time * (3 + (i % 4) * 1.6) + Math.sin(time * 0.5 + i * 1.9) * 9) % (width + MOTE)) + width) % (width + MOTE)) - MOTE
      const y = GROUND_Y - 2 - ((i * 53.3 + time * (2.4 + (i % 5) * 0.9)) % span) + Math.sin(time * 0.8 + i) * 3
      // Nace y muere apagada, y entre medias titila.
      const life = 1 - Math.abs((GROUND_Y - 2 - y) / span - 0.45) * 1.7
      const a = Math.min(1, life * 2.2) * (0.62 + 0.38 * Math.sin(time * (1.1 + (i % 3) * 0.5) + i * 2.4))
      if (a <= 0.05) continue
      ctx.globalAlpha = opacity * a
      ctx.drawImage(img, size * MOTE, 0, MOTE, MOTE, x | 0, (y | 0) - (MOTE >> 1), MOTE, MOTE)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = opacity
  }

  /** (L5·80) Con batería: la mitad de lluvia, una sola capa de nubes y sin relámpagos lejanos. */
  light = false

  draw(ctx: CanvasRenderingContext2D, kind: WeatherKind, time: number, width: number, opacity: number, phase: DayPhase = 'day'): void {
    if (kind === 'clear') return
    ctx.save()
    ctx.globalAlpha = opacity
    if (kind === 'rain') {
      this.overcast(ctx, width, 'rgba(71, 85, 105, 0.2)')
      this.rain(ctx, time, width)
    } else if (kind === 'storm') this.storm(ctx, time, width, opacity)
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
              : k === 'deck' ? [stormDeck(3, 46), stormDeck(8, 36)]
                : k === 'glow' ? [cloudGlow()]
                  : k === 'stream' ? [sandStream(4, 14), sandStream(9, 18)]
                    : k === 'gold' ? [goldMotes()]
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

  private rain(ctx: CanvasRenderingContext2D, time: number, width: number, slant = 0.16): void {
    const span = GROUND_Y - SKY_FADE
    const drops = Math.min(RAIN_MAX, Math.ceil(width / RAIN_SPACING))
    const step = this.light ? 4 : 2
    // Lluvia lejana (tenue, corta, lenta) y cercana (larga, rápida): dos pasadas de un solo color.
    for (let near = 0; near < 2; near++) {
      ctx.fillStyle = near === 1 ? 'rgba(232, 244, 255, 0.85)' : 'rgba(96, 133, 170, 0.6)'
      const speed = near === 1 ? 300 : 190
      const len = near === 1 ? 6 : 4
      for (let i = near; i < drops; i += step) {
        const fall = (i * 61.7 + time * speed) % span
        // Cada gota cae en diagonal: x depende de su altura.
        const x = ((i * RAIN_SPACING + ((i * 7919) % 11) + 12 - fall * slant) % width + width) % width
        ctx.fillRect(x | 0, (SKY_FADE + fall) | 0, 1, len)
        ctx.fillRect((x | 0) - 1, ((SKY_FADE + fall) | 0) + len, 1, 2)
        // Con viento, la gota se tumba.
        if (slant > 0.3) ctx.fillRect((x | 0) - 2, ((SKY_FADE + fall) | 0) + len + 2, 1, 2)
      }
    }
    // Salpicaduras en el suelo: corona que se abre y onda que se apaga.
    const splashes = Math.ceil(width / (this.light ? 60 : 26))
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

  /**
   * Tormenta (L4·45): techo de nubarrones, relámpagos lejanos que lo encienden por dentro y, cada ~9 s, un rayo
   * que baja tanteando, descarga con todas sus ramas, repite más flojo y deja un rescoldo. La claridad se pinta
   * solo sobre lo ya dibujado, así que la franja transparente de arriba nunca destella.
   */
  private storm(ctx: CanvasRenderingContext2D, time: number, width: number, opacity: number): void {
    this.overcast(ctx, width, 'rgba(44, 56, 80, 0.36)')
    const n = Math.floor(time / BOLT_EVERY)
    const t = time - n * BOLT_EVERY
    const bx = (n * 389 + 60) % Math.max(1, width - BOLT_W)
    ctx.globalCompositeOperation = 'source-atop'
    const deck = this.baked('deck')
    this.slide(ctx, deck[0], time * 9, SKY_FADE - 14, width)
    if (!this.light) this.slide(ctx, deck[1], -time * 5 + 190, SKY_FADE - 12, width)
    const glow = this.baked('glow')[0]
    if (glow) {
      const s = Math.floor(time / SHEET_EVERY)
      const u = (time - s * SHEET_EVERY) / SHEET_SECONDS
      if (u < 1 && !this.light && !soft.still) {
        // Dos latidos, el segundo más tenue.
        ctx.globalAlpha = opacity * soft.bolt * Math.abs(Math.sin(u * Math.PI * 2)) * (u < 0.5 ? 0.8 : 0.45)
        ctx.drawImage(glow, ((s * 617 + 150) % (width + GLOW_W)) - GLOW_W / 2, SKY_FADE - 10)
      }
      if (t < BOLT_END && !soft.still) {
        const k = soft.bolt * (t < BOLT_LEADER ? 0.25 : t < BOLT_STROKE ? 1 : 1 - (t - BOLT_STROKE) / (BOLT_END - BOLT_STROKE))
        ctx.globalAlpha = opacity * k
        ctx.drawImage(glow, Math.round(bx + BOLT_W / 2 - GLOW_W / 2), SKY_FADE - 12)
        // Claridad general, muy suave.
        ctx.globalAlpha = opacity * k * 0.13
        ctx.fillStyle = '#e2e8ff'
        ctx.fillRect(0, SKY_FADE, width, GAME_HEIGHT - SKY_FADE)
      }
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = opacity
    if (soft.still) {
      // (L5·96) Con menos movimiento la tormenta es solo lluvia y nubes: nada destella.
    } else if (t < BOLT_END) {
      const i = n % BOLTS
      const b = (this.bolts[i] ??= boltArt(i * 5 + 2))
      const y = SKY_FADE + 2
      if (t < BOLT_LEADER) {
        // La guía baja a saltos.
        const h = Math.ceil(((Math.floor((t / BOLT_LEADER) * 5) + 1) / 5) * BOLT_H)
        ctx.drawImage(b.leader, 0, 0, BOLT_W, h, bx, y, BOLT_W, h)
      } else if (soft.on) {
        // (L5·75) De noche en la oficina no hay descarga blanca: solo el rescoldo, que asoma y se apaga.
        const u = (t - BOLT_LEADER) / (BOLT_END - BOLT_LEADER)
        ctx.globalAlpha = opacity * Math.min(1, u * 5) * (1 - u) * 0.6
        ctx.drawImage(b.ember, bx, y)
        ctx.globalAlpha = opacity
      } else if (t < BOLT_STROKE) ctx.drawImage(b.stroke, bx, y)
      else {
        const f = t < BOLT_RETURN ? 0.6 : 1 - (t - BOLT_RETURN) / (BOLT_END - BOLT_RETURN)
        ctx.globalAlpha = opacity * f
        ctx.drawImage(t < BOLT_RETURN && t > BOLT_STROKE + 0.06 ? b.stroke : b.ember, bx, y)
        ctx.globalAlpha = opacity
      }
    } else if (t > BOLT_EVERY - 1) this.bolts[(n + 1) % BOLTS] ??= boltArt(((n + 1) % BOLTS) * 5 + 2)
    const slant = 0.34 + 0.12 * Math.sin(time * 0.6)
    this.rain(ctx, time, width, slant)
    if (!this.light) this.rain(ctx, time + 3.7, width, slant)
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
