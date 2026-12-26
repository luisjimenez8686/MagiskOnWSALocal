import { hash } from '../sprites/dino/Raster'
import { fan } from './leaves'
import { clump, conifer, limb } from './nature'
import { tone, type Painter, type Ramp } from './Painter'

/** Lo que solo hay en un bosque de otoño (solo se hornea). Todo se apoya en `base`. */
const UP = -Math.PI / 2

/**
 * Secuoya del alba (Metasequoia): la única secuoya que se pone cobriza y tira la hoja. Tronco recto con el pie acanalado, que se ve
 * entre los pisos, y ramas que suben en ángulo cargadas de plumas.
 */
export function dawnRedwood(p: Painter, x: number, base: number, h: number, w: number, leaf: Ramp, bark: Ramp, seed: number): void {
  const lean = (hash(seed, 1) - 0.5) * h * 0.04
  const foot = Math.max(3, h * 0.085)
  const back: Ramp = [leaf[0], leaf[0], leaf[1], leaf[1], leaf[2], leaf[3], leaf[3]]
  const n = Math.max(5, Math.round(h / 8))
  const row = (i: number): { y: number; hw: number } => {
    const t = i / (n - 1)
    return { y: base - h * (0.2 + t * 0.74), hw: (w / 2) * (1 - t * 0.8) * (0.84 + hash(i, seed) * 0.3) }
  }
  const spray = (i: number, s: -1 | 1, r: Ramp, k: number): void => {
    const { y, hw } = row(i)
    const reach = hw * k
    const x0 = x + lean * (1 - (y - base + h) / h)
    limb(p, [[x0, y + hw * 0.16], [x0 + s * reach * 0.55, y - hw * 0.02], [x0 + s * reach, y - hw * 0.2]], Math.max(1.2, h * 0.02), 1, bark, seed + i, { bark: 0.2 })
    for (const [u, q] of [[0.4, 0.42], [0.74, 0.36], [1, 0.22]] as const) {
      const rx = Math.max(2.4, reach * q)
      clump(p, x0 + s * reach * u, y - hw * 0.2 * (1 - (u - 0.6) ** 2 * 3) + rx * 0.2, rx, Math.max(2, rx * 0.58), r, seed + i * 7 + Math.round(u * 9), { leaf: 2.2, ragged: 1, end: { ink: 0.4, shadow: 0.22 } })
    }
  }
  // Fondo de la copa: un cono oscuro que cierra los huecos y deja ver el cielo solo por los bordes.
  conifer(p, x + lean * 0.6, base - h * 0.13, h * 0.84, w * 0.86, back, bark, seed + 31)
  limb(p, [[x, base], [x + lean * 0.3, base - h * 0.32], [x + lean * 0.4, base - h * 0.42]], foot * 1.05, foot * 0.6, bark, seed, { bark: 1 })
  // Pie acanalado: contrafuertes que se abren y se clavan en la tierra.
  for (const [d, k] of [[-1, 1], [1, 0.9], [-0.4, 0.7], [0.45, 0.66]] as const) limb(p, [[x + d * foot * 0.24, base - h * 0.13 * k], [x + d * foot * 0.62, base - h * 0.04], [x + d * foot * 1.05, base + 1]], foot * 0.42, foot * 0.2, bark, seed + Math.round(d * 10), { bark: 0.7 })
  for (let i = 0; i < n; i++) spray(i, i % 2 ? -1 : 1, leaf, 1)
  clump(p, x + lean, base - h * 0.95, Math.max(2, w * 0.09), Math.max(3, h * 0.055), leaf, seed + 77, { leaf: 2.4, ragged: 0.7, end: { ink: 0.42, shadow: 0.15 } })
}

/** Alfombra de hojas caídas entre `y0` y `y0 + h`: más espesa en el centro. */
export function leafCarpet(p: Painter, x: number, w: number, y0: number, h: number, n: number, ramps: readonly [Ramp, ...Ramp[]], seed: number): void {
  for (let i = 0; i < n; i++) {
    const d = (hash(i, seed) + hash(i, seed + 9) - 1) * 0.5
    const r = ramps[i % ramps.length] ?? ramps[0]
    const q = hash(i, seed + 7)
    const l = hash(i, seed + 3)
    const px = x + d * w
    const py = y0 + q * h
    p.put(px, py, tone(r, l * 1.2 - 0.35))
    p.put(px + 1, py, tone(r, l * 1.2 - 0.6))
    if (q > 0.45) p.put(px + (l > 0.5 ? 2 : 0), py + 1, tone(r, l - 0.9))
  }
}

/** Montón de hojas que el viento ha juntado contra algo: se distinguen las de encima, una a una. */
export function leafPile(p: Painter, x: number, base: number, w: number, h: number, ramps: readonly [Ramp, ...Ramp[]], seed: number): void {
  const r0 = ramps[0]
  p.begin()
  p.area(x - w / 2, base - h - 1, x + w / 2 + 1, base + 2, (px, py) => {
    const u = (px - x) / (w / 2)
    const top = base - h * (1 - u * u) * (0.8 + p.noise(px, 1, 6, seed) * 0.4)
    if (Math.abs(u) > 1 || py < top) return null
    return tone(ramps[Math.floor(hash(Math.floor(px / 2), Math.floor(py / 2), seed) * ramps.length)] ?? r0, -0.5 - u * 0.3 + (hash(px, py, seed) - 0.4) * 0.7)
  })
  p.end({ ink: 0.4, shadow: 0.3 })
  p.begin()
  const s0 = Math.max(2.2, Math.min(3.4, h * 0.4))
  for (let i = 0; i < w * 0.42; i++) {
    const u = hash(i, seed + 4) * 1.8 - 0.9
    const v = hash(i, seed + 5)
    fan(p, x + u * (w / 2), base - h * (1 - u * u) * v * 0.92, s0 * (0.8 + hash(i, seed + 6) * 0.4), UP + (hash(i, seed + 8) - 0.5) * 4, ramps[i % ramps.length] ?? r0, 0.1 - u * 0.35 + v * 0.3)
  }
  p.end({ ink: 0.38, shadow: 0.2 })
}
