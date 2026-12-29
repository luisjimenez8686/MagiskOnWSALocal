/**
 * El renglón de la franja de tierra, donde van los rótulos y las barras de lo que se está haciendo. Mientras el jugador lleva a
 * alguien, la barra de teclas ocupa su principio: lo demás le cede el sitio. En px de la escena.
 */
const taken = { from: 0, to: 0 }
/** Aire entre la barra y un rótulo. */
const GAP = 5
/** Medio ancho que se reserva para una barra con su rótulo. */
export const KEYS_ROOM = 38

export function takeGround(from: number, to: number): void {
  taken.from = from
  taken.to = to
}

/** ¿Pisa la barra un rótulo centrado en `x`? */
export const onKeys = (x: number, half: number): boolean => taken.to > taken.from && x - half < taken.to + GAP && x + half > taken.from - GAP

/** Dónde centrar un rótulo: en su sitio o, si está la barra, justo a su derecha. */
export const besideKeys = (x: number, half: number): number => (onKeys(x, half) ? Math.ceil(taken.to + GAP + half) : x)
