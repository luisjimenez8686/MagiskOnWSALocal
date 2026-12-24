import { GAME_HEIGHT, GROUND_Y, TERRAIN } from '../game/config'
import { BIOME_IDS, type BiomeId } from '../game/world/biomes'
import type { DayPhase } from '../game/world/DayNightSystem'
import { TerrainSystem, type TerrainKind, type TerrainSpot } from '../game/world/TerrainSystem'
import { drawMotion, motion, type Motion } from './Motion'
import { CX, JET_H, JET_W, jetArt, SPOT_W, spotArt, type SpotImage } from './terrain/SpotArt'

const KIND_SLOT: Readonly<Record<TerrainKind, number>> = {
  amber: 0, bush: 1, geyser: 2, puddle: 3, tarpit: 4, coral: 5, fissure: 6, bone: 7, hangnest: 8, thermal: 9, blossom: 10, salt: 11,
}
const PHASE_SLOT: Readonly<Record<DayPhase, number>> = { dawn: 0, day: 1, dusk: 2, night: 3 }
/** Boca del géiser. */
const VENT_Y = GROUND_Y - 14
const SPRAY: readonly Motion[] = [
  motion('jet', CX, VENT_Y, 26, 34, '#f4fcff', { s: 1 }), motion('jet', CX, VENT_Y, -26, 34, '#e0f4ff', { s: 4 }),
  motion('jet', CX, VENT_Y, 13, 52, '#f4fcff', { s: 7 }), motion('jet', CX, VENT_Y, -14, 50, '#e0f4ff', { s: 9 }),
]
const POLLEN = 14

/**
 * (F3·27) Hallazgos del camino. Las láminas se hornean la primera vez que aparecen (tipo, bioma, fase y
 * estado); por frame solo se copian, se mecen por franjas y se mueve su vida, sin crear objetos.
 */
export class TerrainRenderer {
  private readonly cache = new Map<number, SpotImage>()
  private readonly jets: HTMLCanvasElement[] = []
  private jetPhase: DayPhase | null = null

  draw(ctx: CanvasRenderingContext2D, spots: readonly TerrainSpot[], biome: BiomeId, time: number, phase: DayPhase, left: number, right: number): void {
    for (const s of spots) {
      if (!s.active) continue
      const x = Math.round(s.x) - CX
      if (x > right || x < left - SPOT_W) continue
      const alt = (s.kind === 'hangnest' && Math.floor(time * 0.6) % 3 === 1) || (s.kind === 'blossom' && Math.sin(time * 1.3) > 0.15)
      const a = this.art(s.kind, s.kind !== 'geyser' && s.kind !== 'puddle' && s.used, biome, phase, alt && !s.used)
      if (s.kind === 'bush') this.bush(ctx, a.img, x, s, time)
      else if (s.kind === 'hangnest') this.pendulum(ctx, a.img, x, time)
      else ctx.drawImage(a.img, x, 0)
      for (const m of a.life) drawMotion(ctx, m, x, time)
      if (s.kind === 'geyser' && TerrainSystem.erupting(s)) this.erupt(ctx, x, s, time, phase)
      if (s.kind === 'blossom' && s.used && s.t < 1.8) this.pollen(ctx, x, s.t)
      ctx.globalAlpha = 1
    }
  }

  private art(kind: TerrainKind, used: boolean, biome: BiomeId, phase: DayPhase, alt: boolean): SpotImage {
    const key = (((BIOME_IDS.indexOf(biome) * 12 + KIND_SLOT[kind]) * 4 + PHASE_SLOT[phase]) * 2 + (used ? 1 : 0)) * 2 + (alt ? 1 : 0)
    let a = this.cache.get(key)
    if (!a) {
      a = spotArt(kind, used, biome, phase, alt)
      this.cache.set(key, a)
    }
    return a
  }

  /** Se agita tras el clic; antes tiembla de vez en cuando porque hay alguien dentro, que además parpadea. */
  private bush(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, s: TerrainSpot, time: number): void {
    const stir = s.used ? (s.t < 0.9 ? Math.sin(s.t * 38) * (1 - s.t / 0.9) * 4 : 0) : Math.floor(time * 1.5) % 4 === 0 ? Math.sin(time * 44) * 1.1 : 0
    const TOP = GROUND_Y - 48
    for (let y = TOP; y < GROUND_Y; y += 6) ctx.drawImage(img, 0, y, SPOT_W, 6, x + Math.round((stir * (GROUND_Y - y)) / 34), y, SPOT_W, 6)
    ctx.drawImage(img, 0, GROUND_Y, SPOT_W, GAME_HEIGHT - GROUND_Y, x, GROUND_Y, SPOT_W, GAME_HEIGHT - GROUND_Y)
    if (s.used || Math.floor(time * 0.7) % 3 === 0 || (time * 0.9) % 1 < 0.06) return
    const look = Math.round(Math.sin(time * 0.8))
    ctx.fillStyle = '#ffd24a'
    ctx.fillRect(x + CX - 5, GROUND_Y - 10, 3, 3)
    ctx.fillRect(x + CX + 2, GROUND_Y - 10, 3, 3)
    ctx.fillStyle = '#1c1830'
    ctx.fillRect(x + CX - 4 + look, GROUND_Y - 10, 1, 3)
    ctx.fillRect(x + CX + 3 + look, GROUND_Y - 10, 1, 3)
  }

  /** Cuelga de la copa: cuanto más abajo, más se mece. */
  private pendulum(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, x: number, time: number): void {
    const low = GROUND_Y - TERRAIN.nestHitH + 24
    const amp = Math.sin(time * 1.1) * 3.4 + Math.sin(time * 2.3) * 0.8
    for (let y = 24; y < low; y += 4) {
      const k = Math.min(1, (y - 24) / (low - 48))
      ctx.drawImage(img, 0, y, SPOT_W, 4, x + Math.round(amp * k * k), y, SPOT_W, 4)
    }
  }

  /** La columna sube, se sostiene y cae; su cabeza de espuma siempre va arriba. */
  private erupt(ctx: CanvasRenderingContext2D, x: number, s: TerrainSpot, time: number, phase: DayPhase): void {
    if (this.jetPhase !== phase) {
      this.jetPhase = phase
      for (let k = 0; k < 3; k++) this.jets[k] = jetArt(k, phase)
    }
    const k = Math.min(1, (s.t - (TERRAIN.geyserEvery - TERRAIN.geyserErupt)) / TERRAIN.geyserErupt)
    const h = Math.round(JET_H * Math.min(1, Math.sin(k * Math.PI) * 1.35))
    const img = this.jets[Math.floor(time * 14) % 3]
    if (!img || h < 4) return
    ctx.drawImage(img, 0, 0, JET_W, h, x + CX - JET_W / 2, VENT_Y - h, JET_W, h)
    for (const m of SPRAY) drawMotion(ctx, m, x, time * 1.4)
  }

  /** Nube de polen que se abre en espiral y se disipa. */
  private pollen(ctx: CanvasRenderingContext2D, x: number, t: number): void {
    const k = t / 1.8
    for (let i = 0; i < POLLEN; i++) {
      const a = i * 2.4 + k * 1.5
      const r = (8 + (i % 5) * 7) * Math.sqrt(k)
      ctx.globalAlpha = (1 - k) * 0.95
      ctx.fillStyle = i % 2 ? '#fde047' : '#fff7d6'
      ctx.fillRect(Math.round(x + CX + Math.cos(a) * r), Math.round(GROUND_Y - 30 + Math.sin(a) * r * 0.6 - k * 16), 2, 2)
    }
  }
}
