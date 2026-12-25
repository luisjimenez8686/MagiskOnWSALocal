import { GAME_HEIGHT } from '../../game/config'
import type { SceneryMode } from '../../game/Settings'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { drawBand, drawPlane } from './drawPlane'
import { Fauna } from './Fauna'
import { bakeScene, sceneSteps, type Place, type SceneTiles } from './ProceduralBackgrounds'

/** Parallax de los 4 planos: el lejano casi quieto, el medio a media velocidad, el suelo a 1x y el primer plano más rápido. */
const PARALLAX = { far: 0.15, mid: 0.45, ground: 1, near: 1.3 } as const
/** En «Solo Suelo» se dibuja únicamente esta franja inferior. */
const GROUND_ONLY_HEIGHT = 12

/** Escenarios que se guardan ya horneados (los más recientes). */
const KEEP = 12

/**
 * Dibuja el escenario con parallax. Caché por (lugar, fase, nivel del parque): se hornea solo al cambiar
 * y por frame solo se copian láminas y se dibujan sus piezas animadas (sin asignaciones). Al cambiar la fase del día en el mismo lugar se
 * sigue viendo el escenario anterior mientras el nuevo se hornea a razón de un paso por frame.
 * Es decorativo: nunca entra en el hit-testing.
 */
export class BackgroundRenderer {
  /** (L5·5) Lo que cruza el cielo entre el fondo y el plano medio. */
  behind: ((ctx: CanvasRenderingContext2D, width: number) => void) | null = null
  private readonly cache = new Map<string, SceneTiles>()
  private readonly fauna = new Fauna()
  private lastPlace: Place | null = null
  private lastPhase: DayPhase | null = null
  private lastLevel = 0
  private current: SceneTiles | null = null
  private job: Generator<void, SceneTiles> | null = null
  private jobKey = ''
  private ahead: Generator<void, SceneTiles> | null = null
  private aheadKey = ''

  /** Caché por (lugar, fase, nivel del parque): el horizonte del parque cambia con su nivel (F3·24/28). */
  private tiles(place: Place, phase: DayPhase, parkLevel = 1): SceneTiles {
    const level = place === 'park' ? parkLevel : 0
    if (this.current && place === this.lastPlace && phase === this.lastPhase && level === this.lastLevel) {
      if (this.job) this.advance()
      return this.current
    }
    const same = this.current !== null && place === this.lastPlace
    this.lastPlace = place
    this.lastPhase = phase
    this.lastLevel = level
    this.job = null
    const key = `${place}|${phase}|${level}`
    const hit = this.cache.get(key)
    if (hit) return (this.current = hit)
    if (same && this.current) {
      this.job = sceneSteps(place, phase, level)
      this.jobKey = key
      return this.current
    }
    return this.store(key, bakeScene(place, phase, level))
  }

  private advance(): void {
    const r = this.job?.next()
    if (!r?.done) return
    this.job = null
    this.store(this.jobKey, r.value)
  }

  /** No queda nada por hornear en el lugar que se ve. */
  get settled(): boolean {
    return this.job === null
  }

  /** Hornea paso a paso el lugar al que se va a ir, sin tocar el que se ve; `true` cuando ya está listo. */
  warm(place: Place, phase: DayPhase, parkLevel = 1): boolean {
    const level = place === 'park' ? parkLevel : 0
    const key = `${place}|${phase}|${level}`
    if (this.cache.has(key)) return true
    if (!this.ahead || this.aheadKey !== key) {
      this.ahead = sceneSteps(place, phase, level)
      this.aheadKey = key
    }
    const r = this.ahead.next()
    if (!r.done) return false
    this.ahead = null
    this.keep(key, r.value)
    return true
  }

  private store(key: string, t: SceneTiles): SceneTiles {
    this.keep(key, t)
    return (this.current = t)
  }

  private keep(key: string, t: SceneTiles): void {
    if (this.cache.size >= KEEP) for (const old of this.cache.keys()) {
      this.cache.delete(old)
      break
    }
    this.cache.set(key, t)
  }

  /** `time` mueve el paisaje; con `still` (ahorro de batería) queda quieto. */
  draw(ctx: CanvasRenderingContext2D, place: Place, phase: DayPhase, distance: number, width: number, mode: SceneryMode, opacity: number, parkLevel = 1, time = 0, still = true): void {
    const t = this.tiles(place, phase, parkLevel)
    if (mode === 'ground') {
      const soil = t.ground[0]
      if (!soil) return
      ctx.globalAlpha = opacity
      drawBand(ctx, soil, distance * PARALLAX.ground, width, GAME_HEIGHT - GROUND_ONLY_HEIGHT, GAME_HEIGHT)
      ctx.globalAlpha = 1
      return
    }
    drawPlane(ctx, t.far, distance * PARALLAX.far, width, time, still, opacity)
    this.behind?.(ctx, width)
    const live = mode === 'full'
    if (live) this.fauna.draw(ctx, place, phase, 0, distance * PARALLAX.far, width, still ? 0 : time, opacity)
    drawPlane(ctx, t.mid, distance * PARALLAX.mid, width, time, still, opacity)
    if (live) this.fauna.draw(ctx, place, phase, 1, distance * PARALLAX.mid, width, still ? 0 : time, opacity)
    drawPlane(ctx, t.ground, distance * PARALLAX.ground, width, time, still, opacity)
  }

  /** (F3·24) Primer plano: se dibuja después del equipo y de los dinosaurios. */
  drawNear(ctx: CanvasRenderingContext2D, place: Place, phase: DayPhase, distance: number, width: number, mode: SceneryMode, opacity: number, time = 0, still = true): void {
    if (mode !== 'full') return
    const t = this.current ?? this.tiles(place, phase)
    drawPlane(ctx, t.near, distance * PARALLAX.near, width, time, still, opacity)
  }
}
