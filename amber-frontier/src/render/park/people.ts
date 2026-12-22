import { hash } from '../sprites/dino/Raster'
import { ramp, tone, type Painter, type Ramp } from '../art/Painter'

/** Público a 16 px (1,75 m): ropa, pieles y peinados al azar pero siempre los mismos para cada asiento. */
const SHIRTS = ['#e2574c', '#f0a030', '#f4d35e', '#5fae5a', '#3f8fd0', '#8a62c8', '#e87fa8', '#f2efe6', '#3fb3a8', '#c8683a', '#56688c'].map((c) => ramp(c))
const SKINS = ['#f3cfa8', '#e0ac7c', '#c68a56', '#9a6238', '#6e4428', '#ffdcc0'].map((c) => ramp(c, 0.8))
const HAIRS = ['#2c2018', '#5a3a20', '#8a5a2c', '#d8a850', '#b04a2a', '#8c8c94', '#1c1c24'].map((c) => ramp(c, 0.8))
const HATS = ['#e8d8a8', '#d04a40', '#3f7fc0', '#f0f0e8', '#4f9a58'].map((c) => ramp(c, 0.8))

const pick = <T>(l: readonly T[], v: number): T => l[Math.min(l.length - 1, Math.floor(v * l.length))] as T

export interface Look {
  readonly shirt: Ramp
  readonly skin: Ramp
  readonly hair: Ramp
  readonly hat: Ramp | null
  readonly child: boolean
}

export function lookOf(i: number, seed: number): Look {
  return {
    shirt: pick(SHIRTS, hash(i, seed, 3)),
    skin: pick(SKINS, hash(i, seed, 5)),
    hair: pick(HAIRS, hash(i, seed, 7)),
    hat: hash(i, seed, 11) > 0.72 ? pick(HATS, hash(i, seed, 13)) : null,
    child: hash(i, seed, 17) > 0.84,
  }
}

/** Persona sentada vista de frente (7×10 px): `y` es el asiento. `cheer`: de pie y con los brazos en alto. */
export function fan(p: Painter, x: number, y: number, k: Look, cheer: boolean): void {
  const up = cheer ? 3 : k.child ? -2 : 0
  const top = y - 10 - up
  // Piernas (sentado: rodillas; de pie: pantalón).
  if (cheer) p.rect(x + 1, y - 5, 5, 5, tone(k.shirt, -0.9))
  // Torso con hombros redondeados y luz a la izquierda.
  p.rect(x + 1, top + 4, 5, 1, tone(k.shirt, 0.45))
  p.rect(x, top + 5, 7, 2, tone(k.shirt, 0.15))
  p.rect(x + 1, top + 7, 5, 3, tone(k.shirt, -0.1))
  p.rect(x, top + 5, 1, 2, tone(k.shirt, 0.6))
  p.rect(x + 5, top + 6, 1, 4, tone(k.shirt, -0.55))
  // Cabeza.
  p.rect(x + 2, top + 1, 3, 3, tone(k.skin, 0.3))
  p.put(x + 4, top + 2, tone(k.skin, -0.25))
  p.put(x + 4, top + 3, tone(k.skin, -0.35))
  const h = k.hat ?? k.hair
  p.rect(x + 2, top, 3, 1, tone(h, 0.35))
  if (k.hat) p.rect(x + 1, top + 1, 5, 1, tone(h, 0))
  else {
    p.put(x + 1, top + 1, tone(h, 0))
    p.put(x + 5, top + 1, tone(h, -0.3))
  }
  if (cheer) {
    for (const s of [0, 1] as const) {
      const ax = s ? x + 7 : x - 1
      p.rect(ax, top + 2, 1, 3, tone(k.shirt, s ? -0.2 : 0.4))
      p.rect(ax, top - 1, 1, 3, tone(k.skin, 0.2))
    }
  }
}

/** Silueta de pie a contraluz tras un ventanal (16 px). */
export function shade(p: Painter, x: number, y: number, seed: number, c: readonly [number, number, number]): void {
  const h = hash(seed, 3) > 0.75 ? 11 : 15 + Math.round(hash(seed, 5) * 2)
  p.rect(x + 1, y - h, 3, 3, c)
  p.rect(x, y - h + 3, 5, Math.round(h * 0.38), c)
  p.rect(x + 1, y - h + 3 + Math.round(h * 0.38), 1, h - 3 - Math.round(h * 0.38), c)
  p.rect(x + 3, y - h + 3 + Math.round(h * 0.38), 1, h - 3 - Math.round(h * 0.38), c)
  if (hash(seed, 7) > 0.6) p.rect(hash(seed, 9) > 0.5 ? x + 5 : x - 2, y - h + 3, 2, 1, c)
}
