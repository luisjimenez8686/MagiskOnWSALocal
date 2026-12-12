import { t } from '../../i18n'
import { COMBAT, LIMITS } from '../config'
import { randRange, type Rng } from '../types'

export type BiomeId = 'forest' | 'catacombs' | 'volcano' | 'tundra' | 'coast' | 'astral' | 'void'
export type AmbientKind = 'fireflies' | 'torchSparks' | 'embers' | 'snow' | 'bubbles' | 'stardust'

export interface BiomeDef {
  id: BiomeId
  name: string
  ambient: AmbientKind
}

export const BIOMES: readonly BiomeDef[] = [
  { id: 'forest', get name() { return t('biome.forest.name') }, ambient: 'fireflies' },
  { id: 'catacombs', get name() { return t('biome.catacombs.name') }, ambient: 'torchSparks' },
  { id: 'volcano', get name() { return t('biome.volcano.name') }, ambient: 'embers' },
  { id: 'tundra', get name() { return t('biome.tundra.name') }, ambient: 'snow' },
  { id: 'coast', get name() { return t('biome.coast.name') }, ambient: 'bubbles' },
  { id: 'astral', get name() { return t('biome.astral.name') }, ambient: 'stardust' },
  { id: 'void', get name() { return t('biome.void.name') }, ambient: 'stardust' },
]

/** Ciclo lineal clásico (guardados antiguos por oleadas): solo los 4 biomas originales. */
const CLASSIC_BIOMES = BIOMES.slice(0, 4)

export function isBiomeId(v: unknown): v is BiomeId {
  return BIOMES.some((b) => b.id === v)
}

export function biomeForWave(wave: number): BiomeDef {
  const idx = Math.floor((Math.max(1, wave) - 1) / COMBAT.bossEvery) % CLASSIC_BIOMES.length
  const biome = CLASSIC_BIOMES[idx]
  if (!biome) throw new Error('Bioma inválido')
  return biome
}

export interface AmbientParticle {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  life: number
  phase: number
}

/** Espaciado (px de mundo) de las decoraciones fijas (arbustos, antorchas...). */
export const DECOR_SPACING = 140

/**
 * Posiciones en pantalla de las decoraciones fijas del suelo, según el scroll.
 * Compartido por la lógica (chispas de antorcha) y el renderer para que coincidan.
 * Escribe en `out` para no asignar arrays por frame; devuelve cuántas hay.
 */
export function decorPositions(scrollX: number, width: number, out: number[]): number {
  const offset = ((-scrollX % DECOR_SPACING) + DECOR_SPACING) % DECOR_SPACING
  const count = Math.ceil(width / DECOR_SPACING) + 1
  for (let i = 0; i < count; i++) out[i] = offset + (i - 1) * DECOR_SPACING + DECOR_SPACING / 2
  return count
}

/** Índice "de mundo" estable de una decoración (para variar su forma sin parpadeos). */
export function decorWorldIndex(screenX: number, scrollX: number): number {
  return Math.round((screenX + scrollX - DECOR_SPACING / 2) / DECOR_SPACING)
}

/**
 * Estado ambiental del bioma: partículas discretas (máx. 15) y scroll de las decoraciones.
 * Lógica pura; el renderer decide cómo se ve cada cosa.
 */
export class BiomeSystem {
  current: BiomeDef = biomeForWave(1)
  readonly ambient: AmbientParticle[] = []
  /** Desplazamiento acumulado del mundo (px). */
  scrollX = 0
  private spawnTimer = 0
  private readonly decorScratch: number[] = []
  time = 0

  constructor(private readonly rng: Rng) {}

  /** Cambia al bioma de la región activa. Devuelve true si cambió. */
  setBiome(id: BiomeId): boolean {
    const next = BIOMES.find((b) => b.id === id)
    if (!next || next.id === this.current.id) return false
    this.current = next
    this.ambient.length = 0
    return true
  }

  scroll(dx: number): void {
    this.scrollX += dx
    for (const p of this.ambient) p.x -= dx
  }

  update(dt: number, width: number, groundY: number): void {
    this.time += dt
    let w = 0
    for (let i = 0; i < this.ambient.length; i++) {
      const p = this.ambient[i]
      if (!p) continue
      p.age += dt
      if (p.age >= p.life || p.x < -10 || p.x > width + 10) continue
      if (this.current.ambient === 'fireflies' || this.current.ambient === 'stardust') {
        // Deambular suave.
        p.vx += Math.sin(this.time * 2 + p.phase) * 6 * dt
        p.vy += Math.cos(this.time * 1.7 + p.phase) * 6 * dt
      } else if (this.current.ambient === 'snow') {
        p.vx = Math.sin(this.time + p.phase) * 6
      } else if (this.current.ambient === 'bubbles') {
        p.vx = Math.sin(this.time * 3 + p.phase) * 5
      }
      p.x += p.vx * dt
      p.y += p.vy * dt
      if (p.y > groundY) continue
      this.ambient[w++] = p
    }
    this.ambient.length = w

    this.spawnTimer -= dt
    if (this.spawnTimer <= 0 && this.ambient.length < LIMITS.ambientParticles) {
      this.spawnTimer = randRange(this.rng, 0.3, 0.9)
      this.ambient.push(this.spawnAmbient(width, groundY))
    }
  }

  private spawnAmbient(width: number, groundY: number): AmbientParticle {
    const rng = this.rng
    const base = { age: 0, phase: rng() * Math.PI * 2 }
    switch (this.current.ambient) {
      case 'fireflies':
        return {
          ...base,
          x: rng() * width,
          y: groundY - randRange(rng, 8, 50),
          vx: randRange(rng, -8, 8),
          vy: randRange(rng, -4, 4),
          life: randRange(rng, 3, 6),
        }
      case 'torchSparks': {
        // Chispas que salen de una antorcha visible.
        const count = decorPositions(this.scrollX, width, this.decorScratch)
        const torchX = this.decorScratch[Math.floor(rng() * count)] ?? width / 2
        return {
          ...base,
          x: torchX,
          y: groundY - 22,
          vx: randRange(rng, -5, 5),
          vy: randRange(rng, -22, -12),
          life: randRange(rng, 0.8, 1.4),
        }
      }
      case 'embers':
        return {
          ...base,
          x: rng() * width,
          y: groundY - 2,
          vx: randRange(rng, -6, 6),
          vy: randRange(rng, -26, -14),
          life: randRange(rng, 2, 3.5),
        }
      case 'snow':
        return {
          ...base,
          x: rng() * width,
          y: groundY - randRange(rng, 90, 125),
          vx: 0,
          vy: randRange(rng, 10, 18),
          life: 10,
        }
      case 'bubbles':
        // Burbujas de la marea que suben despacio desde la arena.
        return {
          ...base,
          x: rng() * width,
          y: groundY - 2,
          vx: 0,
          vy: randRange(rng, -16, -8),
          life: randRange(rng, 3, 5),
        }
      case 'stardust':
        // Polvo de estrellas que flota y titila.
        return {
          ...base,
          x: rng() * width,
          y: groundY - randRange(rng, 10, 70),
          vx: randRange(rng, -5, 5),
          vy: randRange(rng, -6, 2),
          life: randRange(rng, 3, 6),
        }
    }
  }
}
