import { ISLAND, TERRAIN } from '../config'
import type { BiomeId } from './biomes'
import { around, ISLAND_LENGTH, type Island } from './Island'

/** (F3·27) Elemento interactivo del terreno. */
export type TerrainKind = 'amber' | 'bush' | 'geyser' | 'puddle' | 'tarpit' | 'coral' | 'fissure' | 'bone' | 'hangnest' | 'thermal' | 'blossom' | 'salt'

export interface TerrainSpot {
  /** Está cerca de lo que se ve. */
  active: boolean
  readonly kind: TerrainKind
  /** Posición en pantalla (con la vista en el equipo). */
  x: number
  /** Ya recogido (veta apagada, matorral agitado, géiser provocado). */
  used: boolean
  /** Reloj propio: sacudida del matorral o ciclo del géiser. */
  t: number
}

export type TerrainOutcome = { type: Exclude<TerrainKind, 'puddle'>; x: number }

/** Qué hay en cada bioma, más repetido lo más propio (los charcos, aparte: solo se ven cuando llueve, fuera del agua). */
export const TERRAIN_KINDS: Readonly<Record<BiomeId, readonly TerrainKind[]>> = {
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
  golden_grove: ['bush', 'bush', 'amber'],
  twilight_deep: ['coral'],
}

/**
 * Vetas de ámbar, matorrales que se agitan, géiseres y charcos que reflejan el cielo tras la lluvia, cada uno en su
 * sitio de la isla. Lo recogido vuelve a crecer cuando el equipo se aleja. Lógica pura: el render solo lee `spots`.
 */
export class TerrainSystem {
  spots: readonly TerrainSpot[] = []
  private island: Island | null = null
  private readonly out: TerrainOutcome[] = []

  /** `distance`, `off` y `front`: como en los parajes (`LandmarkTrail.update`). */
  update(dt: number, island: Island, distance: number, off: number, width: number, front: number, raining: boolean): void {
    if (island !== this.island) {
      this.island = island
      this.spots = island.terrain.map((q, i) => ({ active: false, kind: q.kind, x: 0, used: q.kind === 'puddle', t: i * 1.7 }))
    }
    const mid = distance + off + width / 2
    for (let i = 0; i < this.spots.length; i++) {
      const s = this.spots[i]
      const q = island.terrain[i]
      if (!s || !q) continue
      const seen = s.active
      s.x = width / 2 + off + around(mid, q.x)
      const near = s.x - off > -80 && s.x - off < width + 80
      if (q.kind === 'puddle') {
        // Se forma y se seca sin que se le vea aparecer ni desaparecer.
        s.active = near && (seen || (raining && (s.x - off > width + 20 || s.x - off < -40)))
        continue
      }
      s.active = near
      s.t += dt
      if (s.kind === 'geyser' && s.t >= TERRAIN.geyserEvery) {
        s.t %= TERRAIN.geyserEvery
        s.used = false
      }
      if (s.used && Math.abs(around(distance + front, q.x)) > ISLAND_LENGTH * ISLAND.forget) s.used = false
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
    this.island = null
  }
}
