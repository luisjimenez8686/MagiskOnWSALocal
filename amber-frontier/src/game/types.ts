export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface Size {
  width: number
  height: number
}

/** Generador de números aleatorios en [0, 1). Inyectable para tests deterministas. */
export type Rng = () => number

export function pointInRect(px: number, py: number, r: Rect, padding = 0): boolean {
  return (
    px >= r.x - padding &&
    px <= r.x + r.width + padding &&
    py >= r.y - padding &&
    py <= r.y + r.height + padding
  )
}

export function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v
}

export function randRange(rng: Rng, min: number, max: number): number {
  return min + rng() * (max - min)
}

export function randInt(rng: Rng, min: number, maxInclusive: number): number {
  return Math.floor(randRange(rng, min, maxInclusive + 1))
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  const item = items[Math.floor(rng() * items.length)]
  if (item === undefined) throw new Error('pick() sobre lista vacía')
  return item
}
