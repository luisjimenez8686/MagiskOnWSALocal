import { GAME_HEIGHT } from '../../game/config'
import type { SceneryMode } from '../../game/Settings'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { bakeScene, sceneSteps, TILE_W, type Place, type SceneTiles } from './ProceduralBackgrounds'

/** Parallax de los 4 planos: el lejano casi quieto, el medio a media velocidad, el suelo a 1x y el primer plano más rápido. */
const PARALLAX = { far: 0.15, mid: 0.45, ground: 1, near: 1.3 } as const
/** En «Solo Suelo» se dibuja únicamente esta franja inferior. */
const GROUND_ONLY_HEIGHT = 12
/** Alto de la banda del primer plano. */
const NEAR_HEIGHT = 18

/** Escenarios que se guardan ya horneados (los más recientes). */
const KEEP = 12

/**
 * Dibuja el escenario con parallax. Caché por (lugar, fase, nivel del parque): se hornea solo al cambiar
 * y por frame hay únicamente drawImage (sin asignaciones). Al cambiar la fase del día en el mismo lugar se
 * sigue viendo el escenario anterior mientras el nuevo se hornea a razón de un paso por frame.
 * Es decorativo: nunca entra en el hit-testing.
 */
export class BackgroundRenderer {
  private readonly cache = new Map<string, SceneTiles>()
  private lastPlace: Place | null = null
  private lastPhase: DayPhase | null = null
  private lastLevel = 0
  private current: SceneTiles | null = null
  private job: Generator<void, SceneTiles> | null = null
  private jobKey = ''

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
      this.job = sceneSteps(place, phase, Math.max(1, level))
      this.jobKey = key
      return this.current
    }
    return this.store(key, bakeScene(place, phase, Math.max(1, level)))
  }

  private advance(): void {
    const r = this.job?.next()
    if (!r?.done) return
    this.job = null
    this.store(this.jobKey, r.value)
  }

  private store(key: string, t: SceneTiles): SceneTiles {
    if (this.cache.size >= KEEP) for (const old of this.cache.keys()) {
      this.cache.delete(old)
      break
    }
    this.cache.set(key, t)
    return (this.current = t)
  }

  draw(ctx: CanvasRenderingContext2D, place: Place, phase: DayPhase, distance: number, width: number, mode: SceneryMode, opacity: number, parkLevel = 1): void {
    const t = this.tiles(place, phase, parkLevel)
    ctx.save()
    ctx.globalAlpha = opacity
    if (mode === 'ground') {
      const y = GAME_HEIGHT - GROUND_ONLY_HEIGHT
      this.layer(ctx, t.ground, distance * PARALLAX.ground, width, y, GROUND_ONLY_HEIGHT)
    } else {
      this.layer(ctx, t.far, distance * PARALLAX.far, width, 0, GAME_HEIGHT)
      this.layer(ctx, t.mid, distance * PARALLAX.mid, width, 0, GAME_HEIGHT)
      this.layer(ctx, t.ground, distance * PARALLAX.ground, width, 0, GAME_HEIGHT)
    }
    ctx.restore()
  }

  /** (F3·24) Primer plano: se dibuja después del equipo y de los dinosaurios. */
  drawNear(ctx: CanvasRenderingContext2D, place: Place, phase: DayPhase, distance: number, width: number, mode: SceneryMode, opacity: number): void {
    if (mode !== 'full') return
    const t = this.current ?? this.tiles(place, phase)
    ctx.save()
    ctx.globalAlpha = opacity
    this.layer(ctx, t.near, distance * PARALLAX.near, width, GAME_HEIGHT - NEAR_HEIGHT, NEAR_HEIGHT)
    ctx.restore()
  }

  private layer(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, offset: number, width: number, sy: number, sh: number): void {
    const start = -Math.floor(offset % TILE_W)
    for (let x = start; x < width; x += TILE_W) ctx.drawImage(img, 0, sy, TILE_W, sh, x, sy, TILE_W, sh)
  }
}
