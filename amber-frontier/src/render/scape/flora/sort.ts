/**
 * Reparte colores entre las variedades de una planta: las semillas de dos variedades seguidas van de 7 en 7 (`bake.ts`), así que
 * salen todos los de la lista por turno, sin que uno se quede fuera por azar. `i` separa dos repartos de la misma planta.
 */
export function sort<T>(s: number, i: number, list: readonly [T, ...T[]]): T {
  return list[(Math.floor(s / 7) + i) % list.length] ?? list[0]
}
