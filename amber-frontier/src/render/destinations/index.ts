import type { DestinationKind } from '../../game/ExpeditionSystem'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { PlayableBiomeId } from '../../game/world/biomes'
import { Painter } from '../art/Painter'
import { gradePhase } from '../backgrounds/biomeKit'
import { H, MATS, W, type Mats } from './kit'
import { dock, dockLights, habitat, habitatLights } from './reef'
import { outpost, outpostLights, pit, pitLights, station, stationLights, tower, towerLights } from './ruins'
import { cave, caveLights, geodeFront, geodeGem, geodeLights, geodeRock, nest, nestLights } from './wild'

/**
 * (L3·ajuste, L4·27) Destino de la expedición al borde derecho, a la escala del equipo (62 px = 1,75 m).
 * Los materiales salen del bioma y la luz de la fase del día; se hornea una vez por combinación y por
 * frame solo se copia el lienzo.
 */
export class DestinationArt {
  private readonly cache = new Map<string, HTMLCanvasElement>()
  // El de siempre se devuelve sin construir la clave: `get` se llama en cada frame.
  private kind: DestinationKind | null = null
  private biome: PlayableBiomeId | null = null
  private explored = false
  private phase: DayPhase = 'day'
  private last: HTMLCanvasElement | null = null

  get(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): HTMLCanvasElement {
    if (this.last && this.kind === kind && this.biome === biome && this.explored === explored && this.phase === phase) return this.last
    this.kind = kind
    this.biome = biome
    this.explored = explored
    this.phase = phase
    this.last = this.lookup(kind, biome, explored, phase)
    return this.last
  }

  private lookup(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): HTMLCanvasElement {
    const key = `${kind}|${biome}|${explored ? 1 : 0}|${phase}`
    const hit = this.cache.get(key)
    if (hit) return hit
    if (this.cache.size > 24) this.cache.clear()
    const c = bakeDestination(kind, biome, explored, phase)
    this.cache.set(key, c)
    return c
  }
}

interface Layer {
  /** Fuerza del tinte de la fase: el ámbar apenas pierde su brillo de noche. */
  readonly k: number
  paint(p: Painter): void
}

function layers(kind: DestinationKind, biome: PlayableBiomeId, m: Mats, explored: boolean): readonly Layer[] {
  const one = (paint: (p: Painter) => void): readonly Layer[] => [{ k: 0.8, paint }]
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

function lights(p: Painter, kind: DestinationKind, biome: PlayableBiomeId, m: Mats, explored: boolean, night: boolean): void {
  if (kind === 'cave') caveLights(p, m, explored)
  else if (kind === 'nest') nestLights(p, explored)
  else if (kind === 'geode') geodeLights(p, explored, night)
  else if (kind === 'outpost') (biome === 'coral_lagoon' ? habitatLights : outpostLights)(p, explored)
  else if (kind === 'pit') pitLights(p, explored)
  else if (kind === 'tower') towerLights(p, explored)
  else if (kind === 'station') stationLights(p, explored)
  else dockLights(p, explored)
}

export function bakeDestination(kind: DestinationKind, biome: PlayableBiomeId, explored: boolean, phase: DayPhase): HTMLCanvasElement {
  const m = MATS[biome]
  const out = new Painter(W, H)
  for (const l of layers(kind, biome, m, explored)) {
    const p = new Painter(W, H)
    l.paint(p)
    // La Sima no conoce el día ni la noche.
    if (biome !== 'geothermal_rift') gradePhase(p, phase, l.k)
    out.over(p)
  }
  lights(out, kind, biome, m, explored, phase === 'night')
  return out.canvas()
}
