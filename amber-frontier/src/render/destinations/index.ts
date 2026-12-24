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

/**
 * (L3·ajuste, L4·27) Destino de la expedición al borde derecho, a la escala del equipo (62 px = 1,75 m) y
 * tan largo como pida cada sitio. Los materiales salen del bioma y la luz de la fase del día; se hornea una
 * vez por combinación, un módulo por fotograma, y después solo se copian sus láminas y se mueven sus piezas
 * (hiedras, chispas, ojos en la oscuridad…).
 */
export class DestinationArt {
  private readonly cache = new Map<string, LiveDestination>()
  // El de siempre se devuelve sin construir la clave: `get` se llama en cada frame.
  private kind: DestinationKind | null = null
  private biome: PlayableBiomeId | null = null
  private explored = false
  private phase: DayPhase = 'day'
  private last: LiveDestination | null = null
  private key = ''
  private baking: Baking | null = null
  /** El dibujo anterior del mismo sitio (otra hora, o recién explorado) y desde cuándo le da paso al nuevo. */
  private old: LiveDestination | null = null
  private shown: LiveDestination | null = null
  private since = 0
  private site = ''

  /** Dibujo listo; mientras se hornea, el anterior del mismo sitio (cambio de hora) o ninguno. */
  private get(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): LiveDestination | null {
    if (this.kind !== kind || this.biome !== biome || this.explored !== explored || this.phase !== phase) {
      if (this.kind !== kind || this.biome !== biome) this.last = null
      this.kind = kind
      this.biome = biome
      this.explored = explored
      this.phase = phase
      this.key = `${kind}|${biome}|${explored ? 1 : 0}|${phase}`
      const hit = this.cache.get(this.key)
      if (hit) this.last = hit
      this.baking = hit ? null : destinationSteps(kind, biome, explored, phase)
    }
    if (this.baking) {
      const r = this.baking.next()
      if (r.done) {
        this.baking = null
        this.last = r.value
        if (this.cache.size > 14) this.cache.clear()
        this.cache.set(this.key, r.value)
      }
    }
    return this.last
  }

  /** Hornea por adelantado (una pieza por llamada) lo que está a punto de verse. */
  warm(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): void {
    this.get(kind, biome, explored, phase)
  }

  /** `x`, `y` = esquina superior izquierda; `a` = opacidad. Con `still` (ahorro de batería) queda congelado. Devuelve si había dibujo. */
  draw(ctx: CanvasRenderingContext2D, kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase, x: number, y: number, a: number, time: number, still: boolean): boolean {
    const d = this.get(kind, biome, explored, phase)
    if (!d) {
      this.shown = this.old = null
      return false
    }
    if (d !== this.shown) {
      this.old = this.site === `${kind}|${biome}` ? this.shown : null
      this.site = `${kind}|${biome}`
      this.shown = d
      this.since = time
    }
    const u = (time - this.since) / SWAP
    if (u >= 1 || u < 0) this.old = null
    const t = still ? STILL_AT : time
    const pace = biome === 'coral_lagoon' ? 0.6 : 1
    ctx.translate(x, y)
    // El nuevo aparece sobre el anterior, que se retira después: nunca se transparenta el fondo.
    if (this.old) drawDestinationArt(ctx, this.old, a * Math.min(1, 2 - 2 * u), t, pace)
    drawDestinationArt(ctx, d, this.old ? a * Math.min(1, 2 * u) : a, t, pace)
    ctx.translate(-x, -y)
    return true
  }
}

/** Lo que tarda en pasar de un dibujo a otro del mismo sitio (s). */
const SWAP = 1.2
/** Instante en el que se congela la escena en modo ahorro. */
const STILL_AT = 21.3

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
