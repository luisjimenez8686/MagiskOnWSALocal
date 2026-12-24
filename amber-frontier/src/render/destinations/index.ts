import { DESTINATION } from '../../game/config'
import type { DestinationKind } from '../../game/ExpeditionSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { gradePhase } from '../backgrounds/biomeKit'
import { drawMotions, drawSway, motionAlpha } from '../Motion'
import { caveParts } from './cave'
import { dockParts } from './dock'
import { geodeFront, geodeGem, geodeRock } from './geode'
import { habitatParts } from './habitat'
import { MATS, type Mats } from './kit'
import { nestParts } from './nest'
import { outpostParts } from './outpost'
import { pitParts } from './pit'
import { arenaParts, shaftParts } from './raid'
import { BLEED, Stage, type LiveDestination, type Part } from './Stage'
import { stationParts } from './station'
import { towerParts } from './tower'

type Baking = Generator<void, LiveDestination>

/** Un sitio de la isla (o de una incursión) con su dibujo: el que se ve, el que le da paso y el que se está horneando. */
interface Slot {
  biome: PlayableBiomeId
  explored: boolean
  phase: DayPhase
  key: string
  baking: Baking | null
  shown: LiveDestination | null
  old: LiveDestination | null
  /** Cuándo (s) empezó a verse el dibujo de ahora, y si llegó tarde (entonces aparece con suavidad). */
  since: number
  late: boolean
}

/** Dibujos guardados: las guaridas de la isla, a dos horas del día y exploradas o no. */
const KEEP = 18
/** Lo que tarda en pasar de un dibujo a otro del mismo sitio, y en aparecer si no estaba listo (s). */
const SWAP = 1.2
const APPEAR = 0.4
/** ms por fotograma que se dedican a lo que ya debería verse. */
const BUDGET = 7
/** Instante en el que se congela la escena en modo ahorro. */
const STILL_AT = 21.3

/**
 * (L3·ajuste, L4·27) Las guaridas, a la escala del equipo (62 px = 1,75 m) y tan largas como pida cada sitio. Los
 * materiales salen del bioma y la luz de la fase del día; se hornea una vez por combinación, un módulo por fotograma, y
 * después solo se copian sus láminas y se mueven sus piezas (hiedras, chispas, ojos en la oscuridad…).
 */
export class DestinationArt {
  private readonly cache = new Map<string, LiveDestination>()
  private readonly slots = new Map<DestinationKind, Slot>()

  /** El sitio, tal como tiene que verse ahora. */
  private want(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): Slot {
    let s = this.slots.get(kind)
    if (s && s.biome === biome && s.explored === explored && s.phase === phase) return s
    const key = `${kind}|${biome}|${explored ? 1 : 0}|${phase}`
    if (!s) this.slots.set(kind, (s = { biome, explored, phase, key, baking: null, shown: null, old: null, since: -Infinity, late: false }))
    // En otra isla es otro sitio: nada que ver con el que hubiera.
    if (s.biome !== biome) s.shown = s.old = null
    s.biome = biome
    s.explored = explored
    s.phase = phase
    s.key = key
    s.baking = this.cache.has(key) ? null : destinationSteps(kind, biome, explored, phase)
    return s
  }

  /** Un paso más de lo que le falte por hornear. Devuelve si aún le queda. */
  private bake(s: Slot): boolean {
    const r = s.baking?.next()
    if (!r?.done) return s.baking !== null
    s.baking = null
    if (this.cache.size >= KEEP) for (const k of this.cache.keys()) {
      this.cache.delete(k)
      break
    }
    this.cache.set(s.key, r.value)
    return false
  }

  /** Hornea por adelantado (una pieza por llamada) lo que está a punto de verse. Devuelve si aún le queda. */
  warm(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): boolean {
    return this.bake(this.want(kind, biome, explored, phase))
  }

  /** `x`, `y` = esquina superior izquierda; `a` = opacidad. Con `still` (ahorro de batería) queda congelado. Devuelve si había dibujo. */
  draw(ctx: CanvasRenderingContext2D, kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase, x: number, y: number, a: number, time: number, still: boolean): boolean {
    const s = this.want(kind, biome, explored, phase)
    if (s.baking) {
      // Con otro dibujo del mismo sitio a la vista no hay prisa; si no hay ninguno, se acaba cuanto antes.
      const until = performance.now() + (s.shown ? 0 : BUDGET)
      while (this.bake(s) && performance.now() < until);
    }
    const now = this.cache.get(s.key)
    if (now && now !== s.shown) {
      s.old = s.shown
      s.shown = now
      s.since = time
    }
    const d = s.shown
    if (!d) {
      s.late = true
      return false
    }
    const u = (time - s.since) / SWAP
    if (u >= 1 || u < 0) {
      s.old = null
      s.late = false
    }
    const t = still ? STILL_AT : time
    const pace = biome === 'coral_lagoon' ? 0.6 : 1
    ctx.translate(x, y)
    // El nuevo aparece sobre el anterior, que se retira después: nunca se transparenta el fondo.
    if (s.old) drawDestinationArt(ctx, s.old, a * Math.min(1, 2 - 2 * u), t, pace)
    drawDestinationArt(ctx, d, s.old ? a * Math.min(1, 2 * u) : s.late ? a * Math.min(1, (u * SWAP) / APPEAR) : a, t, pace)
    ctx.translate(-x, -y)
    return true
  }
}

export function drawDestinationArt(ctx: CanvasRenderingContext2D, d: LiveDestination, a: number, time: number, pace = 1): void {
  const t = time * pace
  motionAlpha(a)
  ctx.globalAlpha = a
  for (const l of d.sways) if (l.z === 0) drawSway(ctx, l, 0, t)
  drawMotions(ctx, d.life, 0, 0, t)
  ctx.globalAlpha = a
  ctx.drawImage(d.img, -BLEED, 0)
  for (const l of d.sways) if (l.z === 1) drawSway(ctx, l, 0, t)
  drawMotions(ctx, d.life, 1, 0, t)
  ctx.globalAlpha = a
  for (const l of d.sways) if (l.z === 2) drawSway(ctx, l, 0, t)
  drawMotions(ctx, d.life, 2, 0, t)
  motionAlpha(1)
  ctx.globalAlpha = 1
}

interface Layer {
  /** Fuerza del tinte de la fase: el ámbar apenas pierde su brillo de noche. */
  readonly k: number
  readonly parts: readonly Part[]
}

function layers(kind: DestinationKind, biome: PlayableBiomeId, m: Mats, explored: boolean): readonly Layer[] {
  const one = (parts: readonly Part[]): readonly Layer[] => [{ k: 0.8, parts }]
  switch (kind) {
    case 'cave':
      return one(caveParts(m, biome, explored))
    case 'nest':
      return one(nestParts(m, explored))
    case 'outpost':
      return one(biome === 'coral_lagoon' ? habitatParts(m, explored) : outpostParts(m, biome, explored))
    case 'pit':
      return one(pitParts(m, explored))
    case 'tower':
      return one(towerParts(m, explored))
    case 'station':
      return one(stationParts(m, explored))
    case 'dock':
      return one(dockParts(m, explored))
    case 'arena':
      return one(arenaParts(m))
    case 'shaft':
      return one(shaftParts(m))
    case 'geode':
      return [{ k: 0.8, parts: geodeRock(m) }, { k: 0.22, parts: geodeGem(explored) }, { k: 0.8, parts: geodeFront(m, explored) }]
  }
}

/** Hornea un destino módulo a módulo; el valor final es el dibujo listo. */
export function* destinationSteps(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): Baking {
  const m = MATS[biome]
  const wet = biome === 'coral_lagoon'
  const w = DESTINATION.span[kind]
  const plan = layers(kind, biome, m, explored)
  let out: Stage | null = null
  for (const l of plan) {
    const p = new Stage(w, wet)
    for (const part of l.parts) {
      p.at(part.x, () => part.paint(p))
      yield
    }
    // La Sima no conoce el día ni la noche.
    if (biome !== 'geothermal_rift') gradePhase(p, phase, l.k)
    if (out) out.over(p)
    else out = p
    yield
  }
  const all = out ?? new Stage(w, wet)
  const night = phase === 'night'
  for (const l of plan) for (const part of l.parts) all.at(part.x, () => part.light?.(all, night))
  yield
  return all.finish()
}
