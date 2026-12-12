import { GAME_HEIGHT } from '../../game/config'
import type { SceneryMode } from '../../game/Settings'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { bakeScene, TILE_W, type Place, type SceneTiles } from './ProceduralBackgrounds'

/** Parallax de los 3 planos: el lejano casi quieto, el medio a media velocidad y el suelo a 1x. */
const PARALLAX = { far: 0.15, mid: 0.45, ground: 1 } as const
/** En «Solo Suelo» se dibuja únicamente esta franja inferior. */
const GROUND_ONLY_HEIGHT = 12

/**
 * Dibuja el escenario con parallax. Caché por (lugar, fase): se hornea solo al cambiar y por frame
 * hay únicamente drawImage (sin asignaciones). Es decorativo: nunca entra en el hit-testing.
 */
export class BackgroundRenderer {
  private readonly cache = new Map<string, SceneTiles>()
  private lastPlace: Place | null = null
  private lastPhase: DayPhase | null = null
  private current: SceneTiles | null = null

  private tiles(place: Place, phase: DayPhase): SceneTiles {
    if (this.current && place === this.lastPlace && phase === this.lastPhase) return this.current
    this.lastPlace = place
    this.lastPhase = phase
    const key = `${place}|${phase}`
    let t = this.cache.get(key)
    if (!t) {
      t = bakeScene(place, phase)
      this.cache.set(key, t)
    }
    this.current = t
    return t
  }

  draw(ctx: CanvasRenderingContext2D, place: Place, phase: DayPhase, distance: number, width: number, mode: SceneryMode, opacity: number): void {
    const t = this.tiles(place, phase)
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

  private layer(ctx: CanvasRenderingContext2D, img: HTMLCanvasElement, offset: number, width: number, sy: number, sh: number): void {
    const start = -Math.floor(offset % TILE_W)
    for (let x = start; x < width; x += TILE_W) ctx.drawImage(img, 0, sy, TILE_W, sh, x, sy, TILE_W, sh)
  }
}
