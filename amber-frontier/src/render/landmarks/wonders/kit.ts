import { WONDER } from '../../../game/config'
import { clump, limb, mass, rock } from '../../art/nature'
import { bayer, clamp, hex, mix, tone, type Painter, type Ramp } from '../../art/Painter'
import type { Mats } from '../../destinations/kit'
import type { Stage } from '../../destinations/Stage'
import { motion } from '../../Motion'
import { hash } from '../../sprites/dino/Raster'

/** Fila del suelo: el lienzo de una maravilla llega hasta lo más alto de la escena, y muchas siguen por encima. */
export const G = WONDER.height - 1
export const W = WONDER.span

/** 0 fuera de [a, d], 1 en [b, c] y rampas suaves entre medias: el perfil de lo que se levanta del suelo. */
export function lift(x: number, a: number, b: number, c: number, d: number): number {
  const t = x < b ? (x - a) / (b - a) : x > c ? (d - x) / (d - c) : 1
  const u = clamp(t, 0, 1)
  return u * u * (3 - 2 * u)
}

/** Farallón que sube desde el camino y se pierde por arriba. */
export function cliff(p: Stage, m: Mats, a: number, b: number, c: number, d: number, h: number, seed: number, r: Ramp = m.rock, o: { facet?: number; strata?: readonly Ramp[]; band?: number; gully?: number; from?: number; to?: number } = {}): void {
  const top = (x: number): number => Math.round(G + 1 - h * lift(x, a, b, c, d) + (p.noise(x, 0, 15, seed) - 0.5) * 15 * Math.min(1, Math.min(x - a, d - x) / 24) + (p.noise(x, 9, 5, seed + 1) - 0.5) * 3)
  mass(p, Math.max(a, o.from ?? a), Math.min(d, o.to ?? d), top, G + 1, r, {
    facet: o.facet ?? 12, relief: 18, seed, gully: o.gully ?? 0.2, ridge: 0.4,
    ...(o.strata ? { strata: o.strata, band: o.band ?? 11, dip: 0.03 } : {}),
    ...(m.cap ? { moss: m.cap } : {}),
    end: { ink: 0.5, shadow: 0.2, ...(o.from === undefined ? {} : { only: [o.from, W + 99] as const }) },
  })
}

/** Cortina que cae entre `y0` e `y1`, de `w0` px arriba a `w1` abajo: el cuerpo se pinta y las vetas bajan sin parar. */
export function curtain(p: Stage, cx: number, y0: number, y1: number, w0: number, w1: number, r: Ramp, seed: number, speed: number): void {
  p.begin()
  p.area(cx - w1, y0, cx + w1 + 1, y1 + 1, (x, y) => {
    const t = (y - y0) / Math.max(1, y1 - y0)
    const hw = ((w0 + (w1 - w0) * t * t) / 2) * (0.9 + p.noise(x < cx ? 11 : 77, y, 9, seed) * 0.22)
    const d = Math.abs(x + 0.5 - cx) / hw
    if (d > 1) return null
    const s = p.noise(x * 1.7 + 40, y * 0.07, 3, seed + 2)
    return tone(r, -0.1 + (s - 0.5) * 1.5 - d * d * 0.55 + (bayer(x, y) - 0.5) * 0.25 + (y1 - y < 7 ? 0.5 : 0))
  })
  p.end({ ink: 0.18, shadow: 0.2 })
  const w = Math.round((w0 + w1) / 2 - 3)
  p.life.push(motion('pour', cx - w / 2, y0, w, y1 - y0, hex(r[6]), { c2: hex(r[1]), s: seed, path: [speed] }))
}

/** Lámina de agua (o de lo que sea) tendida entre dos orillas, más clara a lo lejos. */
export function pond(p: Stage, cx: number, y0: number, half: number, r: Ramp, seed: number, o: { still?: number; rim?: Ramp } = {}): void {
  const deep = G + 2 - y0
  p.begin()
  p.area(cx - half, y0, cx + half + 1, G + 2, (x, y) => {
    const v = (y - y0) / deep
    const edge = half * (0.8 + 0.2 * Math.sqrt(v)) + (p.noise(x * 0.5, y, 9, seed) - 0.5) * 8
    const d = Math.abs(x - cx) / edge
    if (d > 1 || y < y0 + Math.pow(d, 5) * deep * 0.5) return null
    if (o.rim && (d > 0.97 || y < y0 + 1 + Math.pow(d, 5) * deep * 0.5)) return tone(o.rim, 0.5)
    const wave = Math.sin(y * 1.7 + p.noise(x * 0.3, y, 9, seed + 1) * 7)
    return tone(r, 0.55 - v * 0.75 + (wave > 0.75 ? 0.5 : wave < -0.85 ? -0.3 : 0) * (1 - (o.still ?? 0)) + (p.noise(x * 0.35, y * 2.4, 7, seed + 2) - 0.5) * 0.6 + (bayer(x, y) - 0.5) * 0.2)
  })
  p.end({ ink: 0.35, shadow: 0 })
}

/** Reflejo de lo que hay por encima de la orilla `y0`, en el agua ya pintada. */
export function mirror(p: Painter, x0: number, x1: number, y0: number, y1: number, k: number, squash: number, tint: Ramp): void {
  for (let y = y0 + 1; y <= y1; y++) {
    const up = Math.round(y0 - (y - y0) * squash)
    const v = (y - y0) / (y1 - y0)
    const shift = Math.round(Math.sin(y * 1.9) * (0.6 + v * 1.4))
    for (let x = x0; x < x1; x++) {
      const c = p.get(x + shift, up)
      if (c && p.has(x, y)) p.put(x, y, mix(c, tint[2], 0.35), k * (1 - v * 0.55))
    }
  }
}

/** Peñascos al pie: asientan la maravilla en el camino. */
export function boulders(p: Stage, m: Mats, list: readonly (readonly [number, number, number])[], r: Ramp = m.rock, facet = 6): void {
  for (const [x, w, h] of list) rock(p, x, G + 2, w, h, r, x + w, { facet, cap: m.cap })
}

/** Prisma tallado entre dos puntos, con sus tres caras, estrías y la punta en bisel. */
export function beam(p: Painter, x0: number, y0: number, x1: number, y1: number, w: number, r: Ramp, seed: number, o: { tip?: boolean; milk?: number; alpha?: number } = {}): void {
  const len = Math.hypot(x1 - x0, y1 - y0)
  const ux = (x1 - x0) / len
  const uy = (y1 - y0) / len
  const tip = o.tip === false ? 0 : w * 0.95
  p.begin()
  p.area(Math.min(x0, x1) - w, Math.min(y0, y1) - w, Math.max(x0, x1) + w, Math.max(y0, y1) + w, (x, y) => {
    const v = (x - x0) * ux + (y - y0) * uy
    if (v < 0 || v > len) return null
    // `u` va de −1 a 1 de lado a lado; la cara de la luz es la de arriba a la izquierda.
    const lit = uy * 0.7 - ux * 0.5 > 0 ? 1 : -1
    const u = (((x - x0) * -uy + (y - y0) * ux) / (w / 2)) * -lit
    const k = tip > 0 ? clamp((len - v) / tip, 0, 1) : 1
    if (Math.abs(u) > k) return null
    let l = u < -0.34 ? 0.62 : u < 0.36 ? 0.08 : -0.55
    if (k < 1) l += u < 0 ? 0.35 : -0.05
    if (Math.abs(u + 0.34) < 1.6 / w || Math.abs(u - 0.36) < 1.6 / w) l += 0.45
    // Estrías a lo largo y velos lechosos por dentro.
    l += (p.noise(u * w * 0.8 + 50, v * 0.05, 2.4, seed) - 0.5) * 0.4
    l += (p.fbm(x, y, 13, seed + 3) - 0.5) * (o.milk ?? 0.9)
    return tone(r, l)
  })
  p.end({ ink: 0.5, shadow: 0.22, alpha: o.alpha ?? 1 })
}

/** Rama con ramilletes: las copas en flor. */
export function bough(p: Painter, pts: readonly (readonly [number, number])[], w: number, bark: Ramp, leaf: Ramp, dots: Ramp, seed: number, size: number, amount: number): void {
  limb(p, pts, w, Math.max(1.5, w * 0.3), bark, seed)
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]
    const b = pts[i]
    if (!a || !b) continue
    for (let k = 0; k < 2; k++) {
      const t = 0.35 + k * 0.6
      clump(p, a[0] + (b[0] - a[0]) * t + (hash(i, k, seed) - 0.5) * 10, a[1] + (b[1] - a[1]) * t - 3, size * (0.8 + hash(i, k, seed + 1) * 0.5), size * 0.62, leaf, seed + i * 7 + k, { dots, dotAmount: amount, leaf: 3 })
    }
  }
}
