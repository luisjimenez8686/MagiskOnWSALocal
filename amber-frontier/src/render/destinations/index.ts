import type { DestinationKind } from '../../game/ExpeditionSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { gradePhase } from '../backgrounds/biomeKit'
import { drawMotions, drawSway, motionAlpha } from '../Motion'
import { MATS, type Mats } from './kit'
import { dock, dockLights, habitat, habitatLights } from './reef'
import { outpost, outpostLights, pit, pitLights, station, stationLights, tower, towerLights } from './ruins'
import { Stage, type LiveDestination } from './Stage'
import { cave, caveLights, geodeFront, geodeGem, geodeLights, geodeRock, nest, nestLights } from './wild'

/**
 * (L3·ajuste, L4·27) Destino de la expedición al borde derecho, a la escala del equipo (62 px = 1,75 m).
 * Los materiales salen del bioma y la luz de la fase del día; se hornea una vez por combinación y por
 * frame solo se copian sus láminas y se mueven sus piezas (hiedras, chispas, ojos en la oscuridad…).
 */
export class DestinationArt {
  private readonly cache = new Map<string, LiveDestination>()
  // El de siempre se devuelve sin construir la clave: `get` se llama en cada frame.
  private kind: DestinationKind | null = null
  private biome: PlayableBiomeId | null = null
  private explored = false
  private phase: DayPhase = 'day'
  private last: LiveDestination | null = null

  private get(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): LiveDestination {
    if (this.last && this.kind === kind && this.biome === biome && this.explored === explored && this.phase === phase) return this.last
    this.kind = kind
    this.biome = biome
    this.explored = explored
    this.phase = phase
    this.last = this.lookup(kind, biome, explored, phase)
    return this.last
  }

  /** `x`, `y` = esquina superior izquierda; `a` = opacidad. Con `still` (ahorro de batería) queda congelado. */
  draw(ctx: CanvasRenderingContext2D, kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase, x: number, y: number, a: number, time: number, still: boolean): void {
    ctx.translate(x, y)
    drawDestinationArt(ctx, this.get(kind, biome, explored, phase), a, still ? STILL_AT : time, biome === 'coral_lagoon' ? 0.6 : 1)
    ctx.translate(-x, -y)
  }

  private lookup(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): LiveDestination {
    const key = `${kind}|${biome}|${explored ? 1 : 0}|${phase}`
    const hit = this.cache.get(key)
    if (hit) return hit
    if (this.cache.size > 24) this.cache.clear()
    const c = bakeDestination(kind, biome, explored, phase)
    this.cache.set(key, c)
    return c
  }
}

/** Instante en el que se congela la escena en modo ahorro. */
const STILL_AT = 21.3

export function drawDestinationArt(ctx: CanvasRenderingContext2D, d: LiveDestination, a: number, time: number, pace = 1): void {
  const t = time * pace
  motionAlpha(a)
  ctx.globalAlpha = a
  for (const l of d.sways) if (l.z === 0) drawSway(ctx, l, 0, t)
  drawMotions(ctx, d.life, 0, 0, t)
  ctx.globalAlpha = a
  ctx.drawImage(d.img, 0, 0)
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
  paint(p: Stage): void
}

function layers(kind: DestinationKind, biome: PlayableBiomeId, m: Mats, explored: boolean): readonly Layer[] {
  const one = (paint: (p: Stage) => void): readonly Layer[] => [{ k: 0.8, paint }]
  switch (kind) {
    case 'cave':
      return one((p) => cave(p, m, biome, explored))
    case 'nest':
      return one((p) => nest(p, m, explored))
    case 'outpost':
      return one((p) => (biome === 'coral_lagoon' ? habitat(p, m, explored) : outpost(p, m, biome, explored)))
    case 'pit':
      return one((p) => pit(p, m, explored))
    case 'tower':
      return one((p) => tower(p, m, explored))
    case 'station':
      return one((p) => station(p, m, explored))
    case 'dock':
      return one((p) => dock(p, m, explored))
    case 'geode':
      return [{ k: 0.8, paint: (p) => geodeRock(p, m) }, { k: 0.22, paint: (p) => geodeGem(p, explored) }, { k: 0.8, paint: (p) => geodeFront(p, m, explored) }]
  }
}

function lights(p: Stage, kind: DestinationKind, biome: PlayableBiomeId, m: Mats, explored: boolean, night: boolean): void {
  if (kind === 'cave') caveLights(p, m, explored)
  else if (kind === 'nest') nestLights(p, explored)
  else if (kind === 'geode') geodeLights(p, explored, night)
  else if (kind === 'outpost') (biome === 'coral_lagoon' ? habitatLights : outpostLights)(p, explored)
  else if (kind === 'pit') pitLights(p, explored)
  else if (kind === 'tower') towerLights(p, explored)
  else if (kind === 'station') stationLights(p, explored)
  else dockLights(p, explored)
}

export function bakeDestination(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): LiveDestination {
  const m = MATS[biome]
  const wet = biome === 'coral_lagoon'
  const out = new Stage(wet)
  for (const l of layers(kind, biome, m, explored)) {
    const p = new Stage(wet)
    l.paint(p)
    // La Sima no conoce el día ni la noche.
    if (biome !== 'geothermal_rift') gradePhase(p, phase, l.k)
    out.over(p)
  }
  lights(out, kind, biome, m, explored, phase === 'night')
  return out.finish()
}
