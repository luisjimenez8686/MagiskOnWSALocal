import { GROUND_Y, LANDMARK, WONDER } from '../../game/config'
import { isSea, type PlayableBiomeId } from '../../game/world/biomes'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { isWonder, type LandmarkKind, type WonderKind } from '../../game/world/Landmarks'
import { tint } from '../backgrounds/biomeKit'
import { RECIPES } from '../backgrounds/biomes'
import { drawDestinationArt } from '../destinations'
import { MATS } from '../destinations/kit'
import { BLEED, Stage, type LiveDestination } from '../destinations/Stage'
import { LAND } from './land'
import { SEA } from './sea'
import { warmGrand } from '../MotionGrand'
import { FORK_ART, type ForkArt } from './forks'
import { SITES, type SiteKind } from './sites'
import { WONDER_ART } from './wonders'

/** Lo que hay clavado en la isla: un paraje, su maravilla, uno de sus sitios fijos (el embarcadero) o un desvío del camino. */
export type ScenicKind = LandmarkKind | WonderKind | SiteKind | ForkArt
export interface ScenicSpot {
  readonly active: boolean
  readonly kind: ScenicKind
  /** Borde izquierdo en pantalla y ancho (px). */
  readonly x: number
  readonly w: number
  readonly serial: number
}

interface Baked {
  readonly kind: ScenicKind
  readonly biome: PlayableBiomeId
  readonly phase: DayPhase
  art: LiveDestination | null
  /** 0–1: si se termina de pintar cuando ya está a la vista, entra con suavidad. */
  fade: number
}

/** Hornea un paraje por pasos: pintarlo, teñirlo como su plano del bioma y separar lo que se mueve. */
export function* landmarkSteps(kind: ScenicKind, biome: PlayableBiomeId, phase: DayPhase): Generator<void, LiveDestination> {
  const m = MATS[biome]
  const wet = isSea(biome)
  const site = kind in SITES ? SITES[kind as SiteKind] : kind in FORK_ART ? FORK_ART[kind as ForkArt] : null
  const great = !site && isWonder(kind as LandmarkKind | WonderKind)
  const p = great ? new Stage(WONDER.span, wet, WONDER.height) : new Stage(site ? site.span : LANDMARK.span[kind as LandmarkKind], wet)
  const parts = site ? site.parts(m, biome) : great ? WONDER_ART[kind as WonderKind](m) : (LAND[kind as LandmarkKind] ?? SEA[kind as LandmarkKind] ?? (() => []))(m)
  for (const part of parts) {
    p.at(part.x, () => part.paint(p))
    yield
  }
  tint(p, RECIPES[biome], phase, great ? WONDER.haze : LANDMARK.haze)
  yield
  for (const part of parts) if (part.light) {
    p.at(part.x, () => part.light?.(p, phase === 'night'))
    if (great) yield
  }
  if (great) {
    const live = yield* p.finishSteps()
    for (const m of live.life) if (warmGrand(m)) yield
    return live
  }
  return p.finish()
}

/** Los que se guardan: todos los de la isla a dos horas del día, y los de la isla de la que se viene. */
const KEEP = 40
/** Tiempo (ms) que se dedica por fotograma si lo que falta ya está a la vista, y lo que tarda en aparecer (s). */
const BUDGET = 7
const FADE = 0.4

/**
 * Los parajes del camino, detrás del equipo y a su misma escala. Se hornean antes de asomar, un paso por fotograma; al
 * cambiar la hora del día se sigue viendo el anterior hasta que está listo el nuevo.
 */
export class LandmarkArt {
  private readonly cache: Baked[] = []
  private baking: Generator<void, LiveDestination> | null = null
  private into: Baked | null = null

  private last = 0

  private find(kind: ScenicKind, biome: PlayableBiomeId, phase: DayPhase): Baked | null {
    for (const b of this.cache) if (b.kind === kind && b.biome === biome && b.phase === phase) return b
    return null
  }

  /** Cualquier versión ya pintada, sea la hora que sea. */
  private any(kind: ScenicKind, biome: PlayableBiomeId): Baked | null {
    for (let i = this.cache.length - 1; i >= 0; i--) {
      const b = this.cache[i]
      if (b && b.art && b.kind === kind && b.biome === biome) return b
    }
    return null
  }

  /** Avanza un paso de lo que falte por pintar; lo que ya debería verse va primero y más deprisa. `rest` = lo demás de la isla, para cuando no haya nada mejor que hacer. */
  step(fixed: readonly ScenicSpot[], spots: readonly ScenicSpot[], biome: PlayableBiomeId, phase: DayPhase, left: number, right: number, rest: readonly ScenicKind[] | null): void {
    const until = performance.now() + BUDGET
    do {
      if (!this.baking || !this.into) {
        const s = this.pending(fixed, biome, phase, left, right) ?? this.pending(spots, biome, phase, left, right) ?? this.pending(spots, biome, phase, -Infinity, Infinity) ?? this.pending(fixed, biome, phase, -Infinity, Infinity)
        const kind = s?.kind ?? rest?.find((k) => !this.find(k, biome, phase))
        if (kind === undefined) return
        const b: Baked = { kind, biome, phase, art: null, fade: 0 }
        if (this.cache.length >= KEEP) this.cache.shift()
        this.cache.push(b)
        this.into = b
        this.baking = landmarkSteps(kind, biome, phase)
      }
      const r = this.baking.next()
      if (r.done) {
        this.into.art = r.value
        this.baking = this.into = null
      }
    } while (performance.now() < until && this.bare(fixed, biome, left, right) + this.bare(spots, biome, left, right) > 0)
  }

  private pending(spots: readonly ScenicSpot[], biome: PlayableBiomeId, phase: DayPhase, left: number, right: number): ScenicSpot | null {
    for (const s of spots) if (s.active && s.x < right + BLEED && s.x + s.w + BLEED > left && !this.find(s.kind, biome, phase)) return s
    return null
  }

  /** Cuántos de los que se ven no tienen aún ningún dibujo. */
  private bare(spots: readonly ScenicSpot[], biome: PlayableBiomeId, left: number, right: number): number {
    let n = 0
    for (const s of spots) if (s.active && s.x < right + BLEED && s.x + s.w + BLEED > left && !this.any(s.kind, biome)) n++
    return n
  }

  draw(ctx: CanvasRenderingContext2D, spots: readonly ScenicSpot[], biome: PlayableBiomeId, phase: DayPhase, left: number, right: number, alpha: number, time: number, still: boolean): void {
    const dt = Math.max(0, Math.min(0.1, time - this.last))
    if (time !== this.last) for (const b of this.cache) if (b.art && b.fade < 1) b.fade = Math.min(1, b.fade + dt / FADE)
    this.last = time
    for (const s of spots) {
      if (!s.active || s.x > right + BLEED || s.x + s.w + BLEED < left) continue
      const now = this.find(s.kind, biome, phase)
      const b = now?.art ? now : this.any(s.kind, biome)
      const art = b?.art
      if (!art) continue
      const x = Math.round(s.x)
      const y = GROUND_Y - art.img.height + 1
      ctx.translate(x, y)
      drawDestinationArt(ctx, art, b.fade * alpha, still ? 21.3 : time + s.serial * 3.7, isSea(biome) ? 0.6 : 1)
      ctx.translate(-x, -y)
    }
  }
}
