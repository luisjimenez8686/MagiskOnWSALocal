import { GAME_HEIGHT, SCAPE } from '../../game/config'
import type { SceneryMode } from '../../game/Settings'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { ISLAND_LENGTH, mod, type Island } from '../../game/world/Island'
import { drawBand, drawPlane } from '../backgrounds/drawPlane'
import { Fauna } from '../backgrounds/Fauna'
import { scapeSteps, type BakedScape } from './bake'
import { ScapeRenderer } from './ScapeRenderer'
import type { PlaneId } from './scapeKit'

/** En «Solo suelo» se dibuja únicamente esta franja inferior. */
const GROUND_ONLY = 12
/** Paisajes que se guardan ya horneados: las cuatro horas de una isla. */
const KEEP = 4
/** Milisegundos por fotograma que se dedican a hornear mientras se ve otra cosa. */
const IDLE_MS = 5

/** Se pregunta en cada fotograma: cada clave se compone una sola vez. */
const keys = new Map<PlayableBiomeId, Record<DayPhase, string>>()
function keyOf(biome: PlayableBiomeId, phase: DayPhase): string {
  let k = keys.get(biome)
  if (!k) keys.set(biome, (k = { dawn: `${biome}|dawn`, day: `${biome}|day`, dusk: `${biome}|dusk`, night: `${biome}|night` }))
  return k[phase]
}

/**
 * La isla de Expedición, de lejos a cerca: el cielo, los planos del paisaje compuestos con la semilla y los animales del fondo.
 * Cada hora del día se hornea a ratos sin dejar de ver la anterior y luego se funden despacio: como todo está plantado en el
 * mismo sitio a cualquier hora, solo cambia la luz. Es decorativo: nunca entra en el hit-testing.
 */
export class ScapeScene {
  /** (L5·5) Lo que cruza el cielo, detrás de las montañas. */
  behind: ((ctx: CanvasRenderingContext2D, width: number) => void) | null = null
  private readonly cache = new Map<string, BakedScape>()
  private readonly land = new ScapeRenderer()
  private fauna = new Fauna()
  private faunaNext = new Fauna()
  private biome: PlayableBiomeId | null = null
  private phase: DayPhase = 'day'
  private now: BakedScape | null = null
  /** La hora que llega, mientras se funde con la de antes. */
  private next: BakedScape | null = null
  private nextPhase: DayPhase = 'day'
  private mix = 0
  private job: Generator<void, BakedScape> | null = null
  private jobKey = ''
  private last = 0

  /** Hornea durante `ms` (al menos un paso); `true` cuando ya está listo. */
  warm(biome: PlayableBiomeId, phase: DayPhase, ms = IDLE_MS): boolean {
    const key = keyOf(biome, phase)
    if (this.cache.has(key)) return true
    if (!this.job || this.jobKey !== key) {
      this.job = scapeSteps(biome, phase)
      this.jobKey = key
    }
    const until = performance.now() + ms
    do {
      const r = this.job.next()
      if (!r.done) continue
      this.job = null
      this.keep(key, r.value)
      return true
    } while (performance.now() < until)
    return false
  }

  /** ¿Se puede dibujar ya la isla? Mientras se esté en ella, sí: la hora nueva se prepara sin dejar de verla. */
  ready(biome: PlayableBiomeId, phase: DayPhase, ms: number): boolean {
    return (this.now !== null && this.biome === biome) || this.warm(biome, phase, ms)
  }

  /** Hora con la que se ve la isla: cambia a mitad del fundido. */
  shown(biome: PlayableBiomeId, phase: DayPhase): DayPhase {
    if (!this.now || this.biome !== biome) return phase
    return this.next && this.mix >= 0.5 ? this.nextPhase : this.phase
  }

  private keep(key: string, s: BakedScape): void {
    if (this.cache.size >= KEEP) for (const old of this.cache.keys()) {
      this.cache.delete(old)
      break
    }
    this.cache.set(key, s)
  }

  /** Pone al día qué se ve: la isla a la que se llega o la hora que cambia. */
  private step(biome: PlayableBiomeId, phase: DayPhase, time: number): BakedScape | null {
    const dt = Math.max(0, Math.min(0.1, time - this.last))
    // Si hacía rato que no se veía, aparece ya con su hora: el fundido es para quien está mirando.
    const back = Math.abs(time - this.last) > 1 && this.phase !== phase && this.cache.has(keyOf(biome, phase))
    this.last = time
    if (this.biome !== biome || !this.now || back) {
      this.warm(biome, phase, Infinity)
      this.now = this.cache.get(keyOf(biome, phase)) ?? null
      this.next = null
      this.biome = biome
      this.phase = phase
      return this.now
    }
    if (this.next) {
      this.mix += dt / SCAPE.turn
      if (this.mix >= 1) {
        this.now = this.next
        this.phase = this.nextPhase
        this.next = null
        const f = this.fauna
        this.fauna = this.faunaNext
        this.faunaNext = f
      }
    } else if (phase !== this.phase && this.warm(biome, phase)) {
      this.next = this.cache.get(keyOf(biome, phase)) ?? null
      this.nextPhase = phase
      this.mix = 0
    }
    return this.now
  }

  /** `distance` = px del mundo en el borde izquierdo. `time` mueve el paisaje; con `still` (ahorro de batería) queda quieto. */
  draw(ctx: CanvasRenderingContext2D, isle: Island, phase: DayPhase, distance: number, width: number, mode: SceneryMode, opacity: number, time: number, still: boolean): void {
    const now = this.step(isle.biome, phase, time)
    if (!now) return
    const { next } = this
    const k = next ? this.mix * this.mix * (3 - 2 * this.mix) : 0
    if (mode === 'ground') {
      this.soil(ctx, now, distance, width, opacity)
      if (next) this.soil(ctx, next, distance, width, opacity * k)
      return
    }
    const at = mod(distance, ISLAND_LENGTH) * SCAPE.plane.far
    drawPlane(ctx, now.sky, at, width, time, still, opacity, opacity * (1 - k))
    if (next) drawPlane(ctx, next.sky, at, width, time, still, opacity * k)
    this.behind?.(ctx, width)
    this.plane(ctx, 'far', now, k, isle, distance, width, time, still, opacity)
    this.plane(ctx, 'hills', now, k, isle, distance, width, time, still, opacity)
    if (mode === 'full') this.herds(ctx, 0, SCAPE.plane.hills, isle, distance, width, still ? 0 : time, opacity, k)
    this.plane(ctx, 'mid', now, k, isle, distance, width, time, still, opacity)
    if (mode === 'full') this.herds(ctx, 1, SCAPE.plane.mid, isle, distance, width, still ? 0 : time, opacity, k)
    this.plane(ctx, 'ground', now, k, isle, distance, width, time, still, opacity)
  }

  /** Primer plano: se dibuja después del equipo y de los dinosaurios. */
  drawNear(ctx: CanvasRenderingContext2D, isle: Island, distance: number, width: number, mode: SceneryMode, opacity: number, time: number, still: boolean): void {
    if (mode !== 'full' || !this.now || this.biome !== isle.biome) return
    this.plane(ctx, 'near', this.now, this.next ? this.mix * this.mix * (3 - 2 * this.mix) : 0, isle, distance, width, time, still, opacity)
  }

  private plane(ctx: CanvasRenderingContext2D, only: PlaneId, now: BakedScape, k: number, isle: Island, distance: number, width: number, time: number, still: boolean, opacity: number): void {
    this.land.draw(ctx, now.layers, only, isle, distance, width, time, still, opacity, this.next?.layers ?? null, k)
  }

  private herds(ctx: CanvasRenderingContext2D, plane: 0 | 1, speed: number, isle: Island, distance: number, width: number, time: number, opacity: number, k: number): void {
    const at = distance * speed
    this.fauna.draw(ctx, isle.biome, this.phase, plane, at, width, time, opacity)
    if (this.next) this.faunaNext.draw(ctx, isle.biome, this.nextPhase, plane, at, width, time, opacity * k)
  }

  private soil(ctx: CanvasRenderingContext2D, s: BakedScape, distance: number, width: number, opacity: number): void {
    const sheet = s.layers.find((l) => l.layer.plane === 'ground')?.base[0]
    if (!sheet) return
    ctx.globalAlpha = opacity
    drawBand(ctx, sheet, distance, width, GAME_HEIGHT - GROUND_ONLY, GAME_HEIGHT)
    ctx.globalAlpha = 1
  }
}
