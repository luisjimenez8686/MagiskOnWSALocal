import { MEADOW } from '../config'
import { AMPHIBIOUS, isPeacefulHerbivore, type SpeciesId } from '../speciesCatalog'
import { preferredHabitat } from './Habitat'

/**
 * (L5·37) Pradera Mixta: dos herbívoros tranquilos con el mismo hábitat preferido viven en un Gran Recinto Compartido.
 * Es una elección: sin ella, cada especie tiene el suyo. La primera de la pareja da nombre al recinto y manda en su sitio
 * del recorrido.
 */
export type MeadowPair = readonly [SpeciesId, SpeciesId]

/** ¿Pueden convivir? Tranquilos los dos, de tierra firme y del mismo hábitat. */
export const canShare = (a: SpeciesId, b: SpeciesId): boolean =>
  a !== b && isPeacefulHerbivore(a) && isPeacefulHerbivore(b) && !AMPHIBIOUS.has(a) && !AMPHIBIOUS.has(b) && preferredHabitat(a) === preferredHabitat(b)

/** Con quién comparte recinto, o null. */
export function mateIn(list: readonly MeadowPair[], id: SpeciesId): SpeciesId | null {
  for (const p of list) {
    if (p[0] === id) return p[1]
    if (p[1] === id) return p[0]
  }
  return null
}

/** La que da nombre al recinto en el que vive `id` (ella misma si no comparte). */
export function hostIn(list: readonly MeadowPair[], id: SpeciesId): SpeciesId {
  for (const p of list) if (p[1] === id) return p[0]
  return id
}

/** Ancho del recinto compartido: el de la mayor y parte del de la otra; siempre menos que los dos por separado. */
export const sharedWidth = (a: number, b: number): number => Math.round(Math.max(a, b) + Math.min(a, b) * MEADOW.extra)

/** Parejas válidas de lo guardado: las que ya no pueden convivir, o repiten especie, se separan sin más. */
export function parseMeadows(raw: unknown, isOwned: (v: unknown) => v is SpeciesId): [SpeciesId, SpeciesId][] {
  const out: [SpeciesId, SpeciesId][] = []
  if (!Array.isArray(raw)) return out
  for (const v of raw as readonly unknown[]) {
    if (out.length >= MEADOW.max || !Array.isArray(v)) continue
    const [a, b] = v as readonly unknown[]
    if (!isOwned(a) || !isOwned(b) || !canShare(a, b) || mateIn(out, a) !== null || mateIn(out, b) !== null) continue
    out.push([a, b])
  }
  return out
}
