import { DINO_FAMILIES, type DinoFamily } from '../combat/Affinity'

/** Barajado determinista de las familias para un bloque de semanas. */
function shuffled(block: number): DinoFamily[] {
  const list = [...DINO_FAMILIES]
  let s = (Math.imul(block + 7, 2654435761) ^ 0x51ed) >>> 0
  for (let i = list.length - 1; i > 0; i--) {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0
    const j = s % (i + 1)
    const a = list[i] as DinoFamily
    list[i] = list[j] as DinoFamily
    list[j] = a
  }
  return list
}

/**
 * (L4·66) Encuesta de la semana: la familia que más piden los visitantes. Cada bloque de semanas recorre todas
 * las familias en un orden distinto y nunca sale la misma dos semanas seguidas.
 */
export function surveyFamily(week: number): DinoFamily {
  const n = DINO_FAMILIES.length
  const block = Math.floor(week / n)
  const k = ((week % n) + n) % n
  const list = shuffled(block)
  // Si el bloque anterior acabó con la familia que abre este, la primera y la segunda se cambian.
  if (k < 2 && shuffled(block - 1)[n - 1] === list[0]) return list[1 - k] ?? 'theropod'
  return list[k] ?? 'theropod'
}
