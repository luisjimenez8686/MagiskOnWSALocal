import { GROUND_Y, LANDMARK } from '../../game/config'
import type { PlayableBiomeId } from '../../game/world/biomes'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { LandmarkKind, LandmarkSpot } from '../../game/world/Landmarks'
import { tint } from '../backgrounds/biomeKit'
import { RECIPES } from '../backgrounds/biomes'
import { drawDestinationArt } from '../destinations'
import { MATS } from '../destinations/kit'
import { BLEED, Stage, type LiveDestination } from '../destinations/Stage'
import { LAND } from './land'
import { SEA } from './sea'

interface Baked {
  readonly kind: LandmarkKind
  readonly biome: PlayableBiomeId
  readonly phase: DayPhase
  art: LiveDestination | null
}

/** Hornea un paraje por pasos: pintarlo, teñirlo como su plano del bioma y separar lo que se mueve. */
export function* landmarkSteps(kind: LandmarkKind, biome: PlayableBiomeId, phase: DayPhase): Generator<void, LiveDestination> {
  const m = MATS[biome]
  const p = new Stage(LANDMARK.span[kind] + BLEED, biome === 'coral_lagoon')
  const parts = (LAND[kind] ?? SEA[kind] ?? (() => []))(m)
  for (const part of parts) {
    p.at(part.x, () => part.paint(p))
    yield
  }
  tint(p, RECIPES[biome], phase, LANDMARK.haze)
  yield
  for (const part of parts) p.at(part.x, () => part.light?.(p, phase === 'night'))
  return p.finish()
}

/** Lo que dura guardado: los que se ven, los siguientes y los de la hora anterior del día. */
const KEEP = 10

/**
 * Los parajes del camino, detrás del equipo y a su misma escala. Se hornean antes de asomar, un paso por fotograma; al
 * cambiar la hora del día se sigue viendo el anterior hasta que está listo el nuevo.
 */
export class LandmarkArt {
  private readonly cache: Baked[] = []
  private baking: Generator<void, LiveDestination> | null = null
  private into: Baked | null = null

  private find(kind: LandmarkKind, biome: PlayableBiomeId, phase: DayPhase): Baked | null {
    for (const b of this.cache) if (b.kind === kind && b.biome === biome && b.phase === phase) return b
    return null
  }

  /** Cualquier versión ya pintada, sea la hora que sea. */
  private any(kind: LandmarkKind, biome: PlayableBiomeId): Baked | null {
    for (let i = this.cache.length - 1; i >= 0; i--) {
      const b = this.cache[i]
      if (b && b.art && b.kind === kind && b.biome === biome) return b
    }
    return null
  }

  /** Avanza un paso de lo que falte por pintar. */
  step(spots: readonly LandmarkSpot[], biome: PlayableBiomeId, phase: DayPhase): void {
    if (this.baking && this.into) {
      const r = this.baking.next()
      if (!r.done) return
      this.into.art = r.value
      this.baking = this.into = null
      return
    }
    for (const s of spots) {
      if (!s.active || this.find(s.kind, biome, phase)) continue
      const b: Baked = { kind: s.kind, biome, phase, art: null }
      if (this.cache.length >= KEEP) this.cache.shift()
      this.cache.push(b)
      this.into = b
      this.baking = landmarkSteps(s.kind, biome, phase)
      return
    }
  }

  draw(ctx: CanvasRenderingContext2D, spots: readonly LandmarkSpot[], biome: PlayableBiomeId, phase: DayPhase, width: number, alpha: number, time: number, still: boolean): void {
    this.step(spots, biome, phase)
    for (const s of spots) {
      if (!s.active || s.x > width + BLEED || s.x + s.w + BLEED < 0) continue
      const now = this.find(s.kind, biome, phase)
      const art = now?.art ?? this.any(s.kind, biome)?.art
      if (!art) continue
      const x = Math.round(s.x)
      const y = GROUND_Y - art.img.height + 1
      ctx.translate(x, y)
      drawDestinationArt(ctx, art, s.fade * alpha, still ? 21.3 : time + s.serial * 3.7, biome === 'coral_lagoon' ? 0.6 : 1)
      ctx.translate(-x, -y)
    }
  }
}
