import { DINO_FAMILIES, type DinoFamily } from '../combat/Affinity'

/** Barajado determinista de una lista para un bloque de semanas. */
function shuffled<T>(items: readonly T[], block: number, salt: number): T[] {
  const list = [...items]
  let s = (Math.imul(block + 7, 2654435761) ^ salt) >>> 0
  for (let i = list.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    const j = s % (i + 1)
    const a = list[i] as T
    list[i] = list[j] as T
    list[j] = a
  }
  return list
}

/**
 * A quién le toca esta semana: cada bloque recorre toda la lista en un orden distinto y nunca sale lo mismo dos semanas
 * seguidas. `salt` separa unos turnos de otros.
 */
export function rota<T>(items: readonly T[], week: number, salt: number): T {
  const n = items.length
  const block = Math.floor(week / n)
  const k = ((week % n) + n) % n
  const list = shuffled(items, block, salt)
  // Si el bloque anterior acabó con el que abre este, el primero y el segundo se cambian.
  if (k < 2 && shuffled(items, block - 1, salt)[n - 1] === list[0]) return list[1 - k] as T
  return list[k] as T
}

/** (L4·66) Encuesta de la semana: la familia que más piden los visitantes. */
export function surveyFamily(week: number): DinoFamily {
  return rota(DINO_FAMILIES, week, 0x51ed)
}
