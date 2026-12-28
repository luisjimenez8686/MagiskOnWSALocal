import { mulberry } from './AtlasSystem'
import type { PlayableBiomeId } from './biomes'
import type { SpeciesId } from '../speciesCatalog'
import type { Rng } from '../types'

/**
 * (L5·100) Lo que una ampliación lleva a las islas que ya existían. El terreno de siempre (`v1`) se genera entero antes y sin saber
 * nada de esto: guaridas, estaciones, parajes, manadas, mina y cielo salen de su propio azar y de las especies que había al salir
 * cada isla (`rosterOf`). Lo de aquí se reparte después, en los huecos que quedan y con otra racha de suertes, así que ni mueve
 * nada ni cambia lo que le toca a otra ampliación.
 *
 * Para sumar una ampliación:
 *   1. Sus especies, al final de `SPECIES_IDS` (y su fila en el catálogo), en el tramo que le toca según `EXPANSION`.
 *   2. Sus islas, al final de `BIOME_IDS`. Cada una tiene su semilla por su nombre: no comparte azar con ninguna.
 *   3. Las especies van en todas las versiones del juego, también en la de quien no tenga la ampliación: así ninguna partida las
 *      pierde al abrirse en otra. Lo que abre la ampliación son sus islas y las visitas de aquí.
 *   4. Una entrada en `EXPANSIONS` con su número y los animales que llegan a islas de antes.
 *   5. `npm run test:sim`: las huellas fijas de las semillas no se tocan nunca. Si una cambia, lo que está mal es lo nuevo.
 */
export interface Expansion {
  /** Su número, desde 1 y por orden de salida. */
  readonly pack: number
  /** Los que llegan a pastar a cada isla de antes, uno a uno (una especie puede ir varias veces). */
  readonly guests: Readonly<Partial<Record<PlayableBiomeId, readonly SpeciesId[]>>>
}

/** Las que han salido, por orden. De momento, ninguna. */
export const EXPANSIONS: readonly Expansion[] = []
/** Animales de más que puede haber en una misma isla. */
export const MOST_GUESTS = EXPANSIONS.reduce((n, p) => n + Math.max(0, ...Object.values(p.guests).map((l) => l.length)), 0)

/**
 * El azar de una ampliación en una isla (`seed`, la de la isla). El de siempre parte de la semilla tal cual o de la semilla con unos
 * bits cambiados; este la revuelve entera con el número de la ampliación, de modo que no coincide con ninguno de aquellos.
 */
export function expansionRng(seed: number, pack: number): Rng {
  let h = (seed ^ Math.imul(pack, 0x9e3779b1) ^ 0xa3b1c6d5) >>> 0
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return mulberry((h ^ (h >>> 16)) >>> 0)
}
