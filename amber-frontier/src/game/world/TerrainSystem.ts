import { TERRAIN } from '../config'
import { pick, randRange, type Rng } from '../types'
import type { BiomeId } from './biomes'

/** (F3·27) Elemento interactivo del terreno. */
export type TerrainKind = 'amber' | 'bush' | 'geyser' | 'puddle' | 'tarpit' | 'coral' | 'fissure' | 'bone' | 'hangnest' | 'thermal' | 'blossom' | 'salt'

export interface TerrainSpot {
  active: boolean
  kind: TerrainKind
  /** Posición en pantalla (se desplaza con la marcha). */
  x: number
  /** Ya recogido (veta apagada, matorral agitado, géiser provocado). */
  used: boolean
  /** Reloj propio: sacudida del matorral o ciclo del géiser. */
  t: number
}

export type TerrainOutcome = { type: Exclude<TerrainKind, 'puddle'>; x: number }

/** Qué puede aparecer en cada bioma (los charcos solo cuando llueve, fuera del agua). */
const KINDS: Readonly<Record<BiomeId, readonly TerrainKind[]>> = {
  fern_valley: ['bush', 'bush', 'amber'],
  amber_canyon: ['amber', 'amber', 'bush'],
  // (L2·6) Pozo burbujeante en la Marisma, coral brillante en la Laguna, fisura de basalto en los Picos.
  tar_marsh: ['tarpit', 'tarpit', 'bush', 'amber'],
  frost_plateau: ['bush', 'geyser', 'geyser'],
  coral_lagoon: ['coral'],
  ash_peaks: ['fissure', 'fissure', 'geyser', 'amber'],
  // (L3·27) Sima: géiseres de vapor, fisuras de magma y vetas de ámbar.
  geothermal_rift: ['geyser', 'fissure', 'amber', 'amber'],
  // (L4·26) Hueso Semienterrado, Nido Colgante, Magnolia Gigante, Fuente Termomineral y Cristal de Sal.
  ochre_dunes: ['bone', 'bone', 'amber'],
  primordial_canopy: ['hangnest', 'hangnest', 'bush'],
  magnolia_vale: ['blossom', 'blossom', 'bush'],
  permian_basin: ['thermal', 'thermal', 'fissure', 'amber'],
  mirror_salt: ['salt', 'salt', 'amber'],
}

/**
 * Vetas de ámbar, matorrales que se agitan, géiseres y charcos que reflejan el cielo tras la lluvia.
 * Pool fijo y reciclado (sin asignaciones). Lógica pura: el render solo lee `spots`.
 */
export class TerrainSystem {
  readonly spots: readonly TerrainSpot[] = Array.from({ length: TERRAIN.max }, () => ({ active: false, kind: 'bush' as TerrainKind, x: 0, used: false, t: 0 }))
  private gap: number = TERRAIN.gapMin * 0.5
  private readonly out: TerrainOutcome[] = []

  constructor(private readonly rng: Rng) {}

  /** `step`: px recorridos este frame. */
  update(dt: number, step: number, width: number, biome: BiomeId, raining: boolean): void {
    for (const s of this.spots) {
      if (!s.active) continue
      s.x -= step
      s.t += dt
      if (s.kind === 'geyser' && s.t >= TERRAIN.geyserEvery) {
        s.t -= TERRAIN.geyserEvery
        s.used = false
      }
      if (s.x < -80) s.active = false
    }
    if (step <= 0) return
    this.gap -= step
    if (this.gap > 0) return
    this.gap = randRange(this.rng, TERRAIN.gapMin, TERRAIN.gapMax)
    const options = KINDS[biome]
    if (options.length === 0) return
    const kind: TerrainKind = raining && biome !== 'coral_lagoon' && this.rng() < 0.5 ? 'puddle' : pick(this.rng, options)
    for (const s of this.spots) {
      if (s.active) continue
      s.active = true
      s.kind = kind
      s.x = width + 60
      s.used = kind === 'puddle'
      s.t = 0
      return
    }
  }

  /** ¿El géiser está en erupción? */
  static erupting(s: TerrainSpot): boolean {
    return s.kind === 'geyser' && s.t >= TERRAIN.geyserEvery - TERRAIN.geyserErupt
  }

  clickable(s: TerrainSpot): boolean {
    return s.active && !s.used && s.kind !== 'puddle'
  }

  click(s: TerrainSpot): readonly TerrainOutcome[] {
    this.out.length = 0
    if (!this.clickable(s) || s.kind === 'puddle') return this.out
    s.used = true
    // Géiser: erupción provocada ahora; se recarga al terminar el ciclo.
    s.t = s.kind === 'geyser' ? TERRAIN.geyserEvery - TERRAIN.geyserErupt : 0
    this.out.push({ type: s.kind, x: Math.round(s.x) })
    return this.out
  }

  clear(): void {
    for (const s of this.spots) s.active = false
  }
}
