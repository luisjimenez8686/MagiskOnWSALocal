import { hash } from '../sprites/dino/Raster'
import { clump, conifer, limb, mass, rock, tuft, type MassO } from '../art/nature'
import { clamp, mix, tone, type Painter, type Ramp, type RGB } from '../art/Painter'
import { motion } from '../Motion'
import type { Growth } from '../../game/world/Scape'
import type { Stamp } from './scapeKit'

/** Piezas sueltas con las que se planta el paisaje: todas cambian con su semilla, para que no haya dos variedades iguales. */

/** Medida que sale de la semilla de la variedad: entre `lo` y `hi`, y siempre la misma para el mismo `i`. */
export const vary = (s: number, i: number, lo: number, hi: number): number => lo + hash(s, i, 17) * (hi - lo)
/** Uno de la lista, según la semilla. */
export function oneOf<T>(s: number, i: number, list: readonly [T, ...T[]]): T {
  return list[Math.floor(hash(s, i, 23) * list.length)] ?? list[0]
}

/** Declara algo que crece: el sitio que ocupa, cuánto sale en cada una de las cinco zonas y cómo se pinta. */
export function plant(w: Growth['w'], at: Growth['at'], paint: Stamp['paint'], o: Omit<Stamp, 'w' | 'at' | 'paint'> = {}): Stamp {
  return { w, at, paint, ...o }
}

export interface PeakO extends MassO {
  /** Forma de las laderas: menos de 1, panzuda; más de 1, afilada. */
  readonly sharp?: number
  /** Cuánto se quiebra la cresta (parte del alto). */
  readonly rough?: number
  /** Parte del ancho que es meseta. */
  readonly flat?: number
}

/** Monte suelto de `w` × `h`, con la cumbre fuera del centro y la cresta quebrada. */
export function peak(p: Painter, x: number, w: number, h: number, base: number, r: Ramp, s: number, o: PeakO = {}): void {
  const { sharp = 1.1, rough = 0.2, flat = 0, ...m } = o
  const lean = (hash(s, 3) - 0.5) * w * 0.34
  const top = (q: number): number => {
    const dx = q - x - lean
    const d = Math.abs(dx) / (w / 2 + (dx < 0 ? lean : -lean))
    if (d >= 1) return base
    const k = Math.min(1, (1 - d) / (1 - flat))
    const n = p.noise(q, 0, w * 0.16, s + 5) * 0.6 + p.noise(q, 0, w * 0.07, s + 9) * 0.4 - 0.5
    return base - h * Math.pow(k, sharp) - n * h * rough * Math.min(1, k * 3) * 2
  }
  mass(p, x - w / 2, x + w / 2, top, base, r, { ...m, seed: s })
}

/** Bosquete visto de lejos: copas apiñadas que forman un lomo. */
export function copse(p: Painter, x: number, w: number, base: number, size: number, high: number, ramps: readonly Ramp[], s: number): void {
  const rows = Math.max(1, Math.round(high / (size * 0.6)))
  for (let j = 0; j < rows; j++) {
    const q = 1 - j / rows
    const half = (w / 2) * Math.sqrt(1 - q * q * 0.8)
    const n = Math.max(1, Math.round((half * 2) / (size * 1.2)))
    for (let i = 0; i < n; i++) {
      const c = ramps[Math.floor(hash(i, j, s) * ramps.length)]
      const cx = x - half + ((i + 0.2 + hash(i, j, s + 3) * 0.6) / n) * half * 2
      const k = size * (0.75 + hash(i, j, s + 5) * 0.5)
      if (c) clump(p, cx, base - high * q * 0.85 + k * 0.2, k, k * 0.84, c, s + i * 7 + j * 31, { leaf: Math.max(2.4, size * 0.3), ragged: 0.42, end: { ink: 0.3, shadow: 0.2 } })
    }
  }
}

/** Grupo de coníferas; las de los lados, más bajas. */
export function pinery(p: Painter, x: number, w: number, base: number, h: number, n: number, r: readonly [Ramp, ...Ramp[]], bark: Ramp, s: number, snow?: Ramp): void {
  for (let i = 0; i < n; i++) {
    const u = n === 1 ? 0 : i / (n - 1) - 0.5
    const hh = h * (1 - Math.abs(u) * 0.55) * (0.82 + hash(i, s) * 0.3)
    conifer(p, x + u * w + (hash(i, s + 1) - 0.5) * 5, base + (i % 2) * 2, hh, hh * 0.46, oneOf(s + i, 2, r as [Ramp, ...Ramp[]]), bark, s + i * 5, snow)
  }
}

export interface PondO {
  readonly bank?: Ramp
  readonly glint?: string
  /** Veta de luz y cuánta calma: 0.5, espejo. */
  readonly calm?: number
}

/** Agua quieta entre orillas: media elipse que el borde del camino corta por abajo. */
export function pond(p: Painter, cx: number, cy: number, rx: number, ry: number, r: Ramp, s: number, o: PondO = {}): void {
  const calm = o.calm ?? 0.9
  p.area(cx - rx * 1.1, cy - ry * 1.3, cx + rx * 1.1, cy + ry * 1.3, (x, y) => {
    const d = Math.hypot((x - cx) / rx, (y - cy) / ry) + (p.noise(x, y, 16, s) - 0.5) * 0.22
    if (d > 1.06) return null
    if (d > 0.95) return o.bank ? tone(o.bank, y < cy ? -0.5 : 0.35) : null
    const q = (y - cy + ry) / (ry * 2)
    const n = p.noise(x * 0.5, y * (3.2 - q * 1.6), 8, s) * 0.65 + p.noise(x, y * 2.4, 5, s + 3) * 0.35
    return tone(r, (n - 0.5) * 1.8 * calm - q * 0.3 + 0.12 - (d > 0.86 && y < cy ? 0.45 : 0))
  })
  if (o.glint) p.life.push(motion('glint', cx - rx * 0.75, cy - ry * 0.75, rx * 1.5, ry * 0.8, o.glint, { s: s % 11 }), motion('glint', cx - rx * 0.6, cy - ry * 0.55, rx * 1.2, ry * 0.6, o.glint, { s: (s + 4) % 11 }))
}

/** Tronco caído, con su corte claro en una punta y musgo en el lomo. */
export function log(p: Painter, x: number, base: number, len: number, th: number, bark: Ramp, s: number, moss?: Ramp): void {
  const y = base - th / 2 + 1
  const tilt = (hash(s, 5) - 0.5) * 4
  limb(p, [[x - len / 2, y - tilt], [x + len / 2, y + tilt]], th, th * 0.82, bark, s)
  const ex = x - len / 2
  for (let j = -Math.floor(th / 2) + 1; j < th / 2; j++) for (let i = -1; i <= 1; i++) if (Math.hypot(i * 1.6, j) < th / 2) p.put(ex + i, y - tilt + j, tone(bark, Math.round(Math.hypot(i * 1.6, j)) % 2 ? 0.4 : 0.8))
  for (const k of [0.3, 0.72]) if (hash(s, k * 100) > 0.4) limb(p, [[x - len / 2 + len * k, y - th * 0.3], [x - len / 2 + len * k + 4, y - th * 0.3 - 6 - hash(s, 9) * 4]], 2, 1, bark, s + 2)
  if (!moss) return
  for (let q = -len / 2 + 2; q < len / 2 - 1; q++) {
    const t = (q + len / 2) / len
    const d = p.noise(q, 0, 7, s + 4) * th * 0.7 - 0.8
    for (let k = 0; k < d; k++) p.put(x + q, y - tilt + tilt * 2 * t - th * 0.46 + k, tone(moss, 0.45 - k * 0.22 + (hash(q, k, s) - 0.5) * 0.5))
  }
}

/** Tocón con anillos. */
export function stump(p: Painter, x: number, base: number, w: number, h: number, bark: Ramp, s: number): void {
  limb(p, [[x, base], [x, base - h]], w * 1.2, w, bark, s)
  p.area(x - w / 2, base - h - 1, x + w / 2 + 1, base - h + 2, (px, py) => (Math.hypot((px - x) / (w / 2), (py - base + h) / 1.6) > 1 ? null : tone(bark, Math.round(Math.abs(px - x)) % 2 ? 0.55 : 0.95)))
}

/** Cantos sueltos a ras de suelo. */
export function pebbles(p: Painter, x: number, base: number, w: number, n: number, r: Ramp, s: number, big = 5, cap?: Ramp): void {
  for (let i = 0; i < n; i++) {
    const k = big * (0.45 + hash(i, s) * 0.6)
    rock(p, x + ((i + 0.5) / n - 0.5) * w + (hash(i, s + 1) - 0.5) * 6, base + (i % 2), k, k * (0.7 + hash(i, s + 2) * 0.4), r, s + i * 13, { facet: Math.max(3, k * 0.7), ...(cap ? { cap } : {}) })
  }
}

/** Flores sueltas con su tallo: `h` es lo que levantan. */
export function flowers(p: Painter, x: number, base: number, w: number, n: number, ramps: readonly [Ramp, ...Ramp[]], s: number, h = 6, stem: RGB = [58, 110, 44], heart: RGB = [250, 214, 80]): void {
  for (let i = 0; i < n; i++) {
    const fx = Math.round(x + ((i + hash(i, s) * 0.9) / n - 0.5) * w)
    const t = Math.round(h * (0.5 + hash(i, s + 1) * 0.6))
    const r = oneOf(s + i, 3, ramps as [Ramp, ...Ramp[]])
    for (let k = 0; k < t; k++) p.put(fx, base - k, stem)
    const y = base - t
    p.put(fx - 1, y, r[4])
    p.put(fx + 1, y, r[3])
    p.put(fx, y - 1, r[5])
    p.put(fx, y + 1, r[2])
    p.put(fx, y, heart)
  }
}

/** Mancha de otro suelo sobre el camino: se deshace por los lados, así que nunca se ve dónde empieza. */
export function patch(p: Painter, x: number, w: number, y0: number, h: number, r: Ramp, s: number, o: { light?: number; speck?: Ramp } = {}): void {
  p.area(x - w / 2, y0 - 1, x + w / 2, y0 + h + 3, (px, py) => {
    const d = Math.abs(px - x) / (w / 2)
    const q = (py - y0) / h
    // El borde se rompe en manchas, cada vez más sueltas; nada de tramas, que a ras de suelo se ven como puntos.
    const a = clamp((1 - d) * 2.4, 0, 1) - clamp((q - 0.6) * 2, 0, 1)
    if (py < y0 || a + (p.noise(px, py * 1.6, 9, s) - 0.5) * 1.5 + (p.noise(px, py, 3, s + 1) - 0.5) * 0.5 < 0.5) return null
    if (o.speck && hash(px, py, s + 7) > 0.93) return tone(o.speck, 0.3)
    return tone(r, (o.light ?? 0.3) - q * 0.6 + (p.noise(px, py, 4, s + 3) - 0.5) * 1)
  })
}

/** Rastro de huellas de tres dedos que se aleja. */
export function prints(p: Painter, x: number, y: number, n: number, gap: number, r: Ramp, s: number): void {
  const c = r[1]
  for (let i = 0; i < n; i++) {
    const fx = Math.round(x + (i - (n - 1) / 2) * gap)
    const fy = y + (i % 2) * 3
    const d = hash(s, 1) < 0.5 ? -1 : 1
    p.rect(fx, fy, 2, 1, c)
    p.put(fx + d * 2, fy, c)
    p.put(fx + d * 2, fy - 1, c)
    p.put(fx + d * 2, fy + 1, c)
    p.put(fx + d * 3, fy, r[2])
  }
}

/** Matas en corro: varias hojas de hierba de alturas distintas. */
export function tufts(p: Painter, x: number, base: number, w: number, n: number, h: number, ramps: readonly [Ramp, ...Ramp[]], s: number, o: { head?: Ramp; spread?: number } = {}): void {
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : i / (n - 1) - 0.5
    tuft(p, x + t * w + (hash(i, s) - 0.5) * 4, base + (i % 2), h * (0.7 + hash(i, s + 1) * 0.55), 5 + Math.floor(hash(i, s + 2) * 4), oneOf(s + i, 4, ramps as [Ramp, ...Ramp[]]), s + i * 11, { spread: o.spread ?? 0.6, ...(o.head ? { head: o.head } : {}) })
  }
}

/** Refleja en las filas de abajo lo pintado por encima de `y0` (sal mojada, agua quieta), cada vez más tenue. */
export function reflect(p: Painter, y0: number, depth: number, to: RGB, k: number, squash = 1.5): void {
  for (let y = y0; y < y0 + depth; y++) for (let x = 0; x < p.w; x++) {
    const d = y - y0
    const wob = Math.round((p.noise(x, y * 4, 14, 5) - 0.5) * (1 + d * 0.22))
    const m = p.get(x + wob, y0 - 1 - d * squash)
    if (m) p.put(x, y, mix(m, to, k), 1 - (d / depth) * 0.55)
  }
}
