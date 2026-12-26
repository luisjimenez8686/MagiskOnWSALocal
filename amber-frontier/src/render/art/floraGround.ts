import { hash } from '../sprites/dino/Raster'
import { bead, cup, disc, star, strap, tongue } from './leaves'
import { clump, frond, limb, rock } from './nature'
import { LX, LY, rgb, tone, type Painter, type Ramp, type RGB } from './Painter'

/**
 * Plantas bajas, matas y flores (solo se hornean): lo que se ve entre los pies de los animales. Cada una crece donde le toca:
 * el loto en el agua, la welwitschia en la arena, la salicornia en la sal, los brotes de helecho sobre la ceniza.
 */
const UP = -Math.PI / 2
const shade = (r: Ramp): Ramp => [r[0], r[0], r[1], r[1], r[2], r[2], r[3]]
const GOLD: RGB = rgb('#ffd75a')

/** Gunnera: sombrillas de hoja áspera sobre pies gruesos y su mazorca rojiza en medio. */
export function gunnera(p: Painter, x: number, base: number, h: number, leaf: Ramp, stem: Ramp, cone: Ramp, seed: number): void {
  const list: [number, number, number, boolean][] = [[-0.52, 0.66, 0.4, true], [0.55, 0.7, 0.38, true], [0.04, 0.88, 0.4, true], [-0.42, 0.36, 0.42, false], [0.46, 0.32, 0.4, false]]
  const one = ([dx, t, s, back]: [number, number, number, boolean], i: number): void => {
    const k = 0.88 + hash(i, seed) * 0.24
    const cx = x + dx * h * k
    const cy = base - h * t * k
    limb(p, [[x + dx * 3, base], [x + dx * h * 0.35, base - h * t * 0.55], [cx, cy + 1]], 1.8, 1.3, stem, seed + i, { bark: 0.3 })
    p.begin()
    disc(p, cx, cy, h * s * k, h * s * 0.56 * k, back ? shade(leaf) : leaf, back ? 0.2 : 0, { ribs: 11, lobes: 9, seed: seed + i, dish: 0.75 })
    p.put(cx, cy, stem[4])
    p.put(cx + 1, cy, stem[4])
    p.end({ ink: 0.55, shadow: 0.28 })
  }
  list.forEach((v, i) => { if (v[3]) one(v, i) })
  p.begin()
  for (let j = 0; j < h * 0.5; j++) {
    const t = j / (h * 0.5)
    const w = Math.max(1, 2.6 * Math.sin((1 - t) * 1.6 + 0.3))
    for (let i = -Math.ceil(w); i <= w; i++) p.put(x + i, base - 2 - j, tone(cone, (i / w) * LX * 1.2 + (hash(i, j, seed) - 0.5) * 1.1 + 0.15))
  }
  p.end({ ink: 0.5, shadow: 0.2 })
  list.forEach((v, i) => { if (!v[3]) one(v, i) })
}

/** Loto: hojas posadas y hojas en alto, con flores de copa sobre su tallo. `base` es la línea del agua. */
export function lotus(p: Painter, x: number, base: number, w: number, leaf: Ramp, flower: Ramp, seed: number): void {
  for (let i = 0; i < 4; i++) {
    p.begin()
    disc(p, x + (i / 3 - 0.5) * w * 0.95 + (hash(i, seed) - 0.5) * 5, base + (i % 2 ? 2 : 0), w * (0.15 + hash(i, seed + 1) * 0.05), 2.4, leaf, 0.05, { ribs: 6, seed: seed + i })
    p.end({ ink: 0.45, shadow: 0.3 })
  }
  const n = 3
  for (let i = 0; i < n; i++) {
    const lx = x + ((i + 0.5) / n - 0.5) * w * 0.8 + (hash(i, seed + 2) - 0.5) * 6
    const lh = 7 + hash(i, seed + 3) * 8
    p.line(lx, base, lx + 1, base - lh, 1, leaf[2])
    p.begin()
    disc(p, lx + 1, base - lh, w * 0.16, 3.2, leaf, 0.25, { ribs: 7, seed: seed + i + 9, dish: 0.8 })
    p.end({ ink: 0.5, shadow: 0.3 })
  }
  for (let i = 0; i < 2; i++) {
    const fx = x + (i ? 0.26 : -0.2) * w + (hash(i, seed + 5) - 0.5) * 6
    const fh = 12 + hash(i, seed + 6) * 8
    p.line(fx, base, fx, base - fh, 1, leaf[2])
    p.begin()
    if (i === 1 && hash(seed, 7) > 0.5) tongue(p, fx, base - fh + 1, UP, 6, 4, flower, 0.2)
    else cup(p, fx, base - fh + 1, 6, flower, GOLD)
    p.end({ ink: 0.42, shadow: 0.15 })
  }
}

/** Cycadeoidea: un tonel de escamas con las flores metidas en la corteza y su corona de hojas. */
export function barrelCycad(p: Painter, x: number, base: number, s: number, leaf: Ramp, bark: Ramp, flower: Ramp, seed: number): void {
  const h = s * 1.1
  for (let i = 0; i < 9; i++) {
    const u = i / 8 - 0.5
    frond(p, x + u * s * 0.5, base - h * 0.92, UP + u * 2.5, s * (1.15 - Math.abs(u) * 0.3) * (0.85 + hash(i, seed) * 0.3), 0.9, i % 2 ? leaf : shade(leaf), s * 0.2)
  }
  p.begin()
  p.area(x - s, base - h, x + s + 1, base + 1, (px, py) => {
    const t = (base - py) / h
    const half = s * 0.62 * Math.sqrt(Math.max(0, 1 - Math.abs(t - 0.42) ** 2.4 * 2.6))
    const dx = (px - x) / Math.max(1, half)
    if (Math.abs(dx) > 1) return null
    // Rombos: las bases de las hojas viejas.
    const row = Math.floor((base - py) / 3)
    const c = (((px + (row % 2 ? 2 : 0)) % 4) + 4) % 4
    return tone(bark, dx * LX * 1.15 + 0.15 + (t - 0.5) * 0.4 + (c === 0 || (base - py) % 3 === 0 ? -0.55 : 0.2))
  })
  p.end({ ink: 0.62, shadow: 0.3 })
  p.begin()
  for (let i = 0; i < 4; i++) star(p, x + (hash(i, seed + 3) - 0.5) * s * 0.85, base - h * (0.2 + hash(i, seed + 4) * 0.5), s > 12 ? 3 : 2, flower, rgb('#b8433a'), 6)
  p.end({ ink: 0.35, shadow: 0.1 })
}

/** Welwitschia: un cuello leñoso y dos hojas que no dejan de crecer, deshechas en tiras que se rizan por la arena. */
export function welwitschia(p: Painter, x: number, base: number, w: number, leaf: Ramp, bark: Ramp, cone: Ramp, seed: number): void {
  for (const back of [true, false]) {
    p.begin()
    for (let i = 0; i < 9; i++) {
      const s = i % 2 ? 1 : -1
      const l = w * (0.4 + hash(i, seed, back ? 2 : 1) * 0.36)
      strap(p, x + s * 3, base - 5 + (back ? 0 : 1), s > 0 ? -0.75 + (i / 9) * 0.6 : Math.PI + 0.75 - (i / 9) * 0.6, l, 1.25 + hash(i, seed + 4) * 0.5, 3, back ? shade(leaf) : leaf, (hash(i, seed) - 0.5) * 0.5)
    }
    p.end({ ink: 0.5, shadow: 0.25 })
  }
  rock(p, x, base + 1, 6, 7, bark, seed, { facet: 3 })
  p.begin()
  for (let i = 0; i < 5; i++) {
    if (hash(i, seed + 9) > 0.62) continue
    const cx = x + (i - 2) * 2.8
    const ch = 4 + hash(i, seed + 8) * 5
    p.line(cx, base - 6, cx, base - 6 - ch * 0.5, 1, cone[1])
    for (let j = 0; j < 4; j++) for (let k = 0; k < 2; k++) p.put(cx + k, base - 6 - ch * 0.5 - j, tone(cone, (k ? -0.4 : 0.4) - (j % 2) * 0.3))
  }
  p.end({ ink: 0.45, shadow: 0.1 })
}

/** Ephedra: escoba de tallos verdes articulados, con bayas rojas. */
export function ephedra(p: Painter, x: number, base: number, h: number, stem: Ramp, berry: Ramp, seed: number): void {
  for (const back of [true, false]) {
    p.begin()
    const n = 13
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5
      const l = h * (1 - u * u * 1.5) * (0.72 + hash(i, seed, back ? 1 : 0) * 0.35)
      const a = UP + u * 1.7 + (hash(i, seed + 2) - 0.5) * 0.2
      const r = back ? shade(stem) : stem
      for (let k = 0; k < l; k++) {
        const px = x + u * 5 + Math.cos(a) * k
        const py = base - 1 + Math.sin(a) * k
        p.put(px, py, tone(r, (k % 5 === 0 ? -0.8 : 0.25) - u * 0.9))
        // Cada nudo echa dos ramitas.
        if (k % 5 === 0 && k > h * 0.25) for (const s of [-1, 1]) p.line(px, py, px + s * 2, py - 3, 1, tone(r, -s * 0.3))
      }
      if (!back && hash(i, seed + 6) > 0.45) p.put(x + u * 5 + Math.cos(a) * l * 0.8, base - 1 + Math.sin(a) * l * 0.8, berry[4])
      if (!back && hash(i, seed + 7) > 0.6) p.put(x + u * 5 + Math.cos(a) * l * 0.55 + 1, base - 1 + Math.sin(a) * l * 0.55, berry[3])
    }
    p.end({ ink: 0.42, shadow: back ? 0 : 0.2 })
  }
}

/** Brotes de helecho: báculos enrollados que salen antes que nadie, también de la ceniza. */
export function croziers(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number, n = 5): void {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5
    const l = h * (0.6 + hash(i, seed) * 0.45)
    const s = hash(i, seed + 1) > 0.5 ? 1 : -1
    const bx = x + u * h * 1.1
    const R = Math.max(1.6, l * 0.17)
    p.begin()
    for (let k = 0; k <= l; k++) p.put(bx + Math.sin((k / l) * 1.6) * u * 5, base - k, tone(r, 0.25 - (k % 3 === 0 ? 0.35 : 0)))
    const ex = bx + Math.sin(1.6) * u * 5
    // La espiral.
    for (let a = 0; a < 9.4; a += 0.22) {
      const q = R * (1 - a / 11)
      const px = ex + s * (R - Math.cos(a) * q)
      const py = base - l - Math.sin(a) * q
      p.put(px, py, tone(r, Math.sin(a) * 0.55 - Math.cos(a) * s * 0.3 + 0.2))
      if (a < 3 && R > 2.2) p.put(px - s * Math.cos(a), py - Math.sin(a), tone(r, -0.2))
    }
    p.end({ ink: 0.45, shadow: 0.2 })
  }
}

/** Weichselia o helecho rey: frondas enormes que salen del suelo y se arquean por encima de una persona. */
export function kingFern(p: Painter, x: number, base: number, h: number, leaf: Ramp, seed: number): void {
  const n = 9
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs((b + 0.5) / n - 0.5) - Math.abs((a + 0.5) / n - 0.5))
  for (const [k, i] of order.entries()) {
    const u = (i + 0.5) / n - 0.5
    frond(p, x + u * 7, base, UP + u * 1.9 + (hash(i, seed) - 0.5) * 0.12, h * (1.12 - Math.abs(u) * 0.25) * (0.86 + hash(i, seed + 2) * 0.2), 1.35, k < 4 ? shade(leaf) : leaf, h * 0.17)
  }
  croziers(p, x + 2, base, h * 0.32, leaf, seed + 5, 2)
}

/** Helecho con semillas (Dicroidium): frondas partidas en dos, con sus semillas colgando de la horquilla. */
export function seedFern(p: Painter, x: number, base: number, h: number, leaf: Ramp, stem: Ramp, seeds: Ramp, seed: number): void {
  limb(p, [[x, base], [x + (hash(seed, 1) - 0.5) * 4, base - h * 0.4]], h * 0.11, h * 0.08, stem, seed, { rings: 3 })
  for (let i = 0; i < 6; i++) {
    const u = (i + 0.5) / 6 - 0.5
    const a = UP + u * 2.4
    const l = h * 0.34
    const fx = x + Math.cos(a) * l
    const fy = base - h * 0.38 + Math.sin(a) * l
    p.begin()
    p.line(x, base - h * 0.38, fx, fy, 1, stem[2])
    for (const s of [-1, 1]) frond(p, fx, fy, a + s * 0.36, h * (0.34 + hash(i, seed, s + 2) * 0.08), 0.8, i % 2 ? leaf : shade(leaf), h * 0.09, true)
    if (hash(i, seed + 4) > 0.4) bead(p, fx, fy + 2, 1.4, seeds)
    p.end({ ink: 0.45, shadow: 0.2 })
  }
}

/** Cola de caballo baja: juncos huecos de anillos oscuros, cada uno a su altura, con la piña de esporas en la punta. */
export function rushes(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, tip: Ramp, seed: number): void {
  const n = Math.max(5, Math.round(w / 3.4))
  for (const back of [true, false]) {
    p.begin()
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5
      const px = x + u * w * 0.8 + (hash(i, seed, back ? 1 : 0) - 0.5) * 5
      const l = h * (0.36 + hash(i, seed + 2, back ? 1 : 0) * 0.64) * (1 - Math.abs(u) * 0.5)
      const lean = u * 0.34 + (hash(i, seed + 3) - 0.5) * 0.2
      const knot = i * 3 + (back ? 2 : 0)
      const thick = h > 17 && hash(i, seed + 5) > 0.35 ? 2 : 1
      for (let k = 0; k < l; k++) for (let q = 0; q < thick; q++) {
        const ring = (k + knot) % 6
        p.put(px + q + lean * k, base - k, ring === 0 ? r[1] : tone(r, (q ? -0.3 : 0.45) - (back ? 0.55 : 0) + (ring === 1 ? 0.3 : 0)))
      }
      if (hash(i, seed + 4) > 0.45) for (let k = 0; k < 4; k++) for (let q = 0; q < 2; q++) p.put(px + q + lean * l, base - l - k, tone(tip, (q ? -0.2 : 0.5) - (k % 2) * 0.3))
    }
    p.end({ ink: 0.34, shadow: 0.14 })
  }
}

/** Cojín de musgo: montículo de terciopelo con sus esporas en alto como alfileres. */
export function mossMound(p: Painter, x: number, base: number, w: number, r: Ramp, tip: Ramp, seed: number): void {
  for (const [dx, k] of [[-0.3, 0.62], [0.3, 0.7], [0, 1]] as const) clump(p, x + dx * w, base - w * 0.09 * k, w * 0.34 * k + 1, w * 0.2 * k + 1, r, seed + Math.round(dx * 30), { leaf: 2, ragged: 0.15, end: { ink: 0.36, shadow: 0.2 } })
  for (let i = 0; i < w * 0.55; i++) {
    const u = hash(i, seed) - 0.5
    const top = base - w * (0.16 + (0.25 - u * u) * 0.5)
    const l = 3 + hash(i, seed + 1) * 3
    p.line(x + u * w * 0.8, top + 2, x + u * w * 0.85, top - l, 1, tip[2], 0.8)
    p.put(x + u * w * 0.85, top - l - 1, tip[4])
  }
}

/** Planta de cojín de la tundra: almohadilla apretada cubierta de flores diminutas. */
export function cushion(p: Painter, x: number, base: number, w: number, leaf: Ramp, flower: Ramp, seed: number): void {
  clump(p, x, base - w * 0.1, w * 0.5, w * 0.23, leaf, seed, { leaf: 2, ragged: 0.12, end: { ink: 0.32, shadow: 0.2 } })
  for (let i = 0; i < w * 2.2; i++) {
    const a = hash(i, seed) * Math.PI
    const d = Math.sqrt(hash(i, seed + 1)) * 0.86
    const px = Math.round(x + Math.cos(a) * d * w * 0.48)
    const py = Math.round(base - w * 0.08 - Math.sin(a) * d * w * 0.24)
    p.put(px, py, tone(flower, 0.5 - Math.cos(a) * 0.4))
    if (i % 2) p.put(px + 1, py, tone(flower, -0.1))
    if (i % 5 === 0) p.put(px, py, GOLD)
  }
}

/** Mata de motas: tallos finos con un copo blanco en la punta (algodón de la tundra). */
export function cotton(p: Painter, x: number, base: number, w: number, h: number, stem: Ramp, fluff: Ramp, seed: number): void {
  const n = Math.max(4, Math.round(w / 3))
  p.begin()
  for (let i = 0; i < n * 2; i++) p.line(x + (hash(i, seed) - 0.5) * w, base, x + (hash(i, seed) - 0.5) * w * 1.2, base - h * (0.25 + hash(i, seed + 1) * 0.25), 1, tone(stem, hash(i, 2) - 0.5))
  p.end({ ink: 0.3, shadow: 0 })
  for (let i = 0; i < n; i++) {
    const px = x + ((i + 0.5) / n - 0.5) * w
    const l = h * (0.65 + hash(i, seed + 3) * 0.4)
    const ex = px + (hash(i, seed + 4) - 0.35) * 4
    p.line(px, base, ex, base - l, 1, stem[3])
    p.begin()
    for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) if (j * j + k * k * 0.8 < 3.4 + hash(j + i * 5, k, seed) * 1.8) p.put(ex + j + 0.5, base - l + k, tone(fluff, (j * LX + k * LY) * 0.35 + 0.25))
    p.end({ ink: 0.22, shadow: 0.1 })
  }
}

/** Sauce enano: rama rastrera de hojas redondas (verdes o rojas de otoño) y amentos en pie. */
export function dwarfWillow(p: Painter, x: number, base: number, w: number, leaf: Ramp, bark: Ramp, catkin: Ramp, seed: number): void {
  limb(p, [[x - w * 0.46, base], [x - w * 0.15, base - 4], [x + w * 0.2, base - 3], [x + w * 0.46, base - 6]], 2.4, 1.2, bark, seed, { bark: 0.4 })
  for (const back of [true, false]) {
    p.begin()
    for (let i = 0; i < w * 0.75; i++) {
      const u = hash(i, seed, back ? 1 : 0) - 0.5
      const px = x + u * w
      const py = base - 3 - hash(i, seed + 3, back ? 1 : 0) * w * 0.24 * (1 - Math.abs(u))
      const a = UP + u * 1.6 + (hash(i, seed + 5) - 0.5) * 1.6
      tongue(p, px, py, a, 3.4, 3, back ? shade(leaf) : leaf, 0.15 - u * 0.6)
    }
    p.end({ ink: 0.42, shadow: 0.2 })
  }
  p.begin()
  for (let i = 0; i < 4; i++) {
    const px = x + (hash(i, seed + 8) - 0.5) * w * 0.8
    for (let k = 0; k < 5; k++) for (let q = 0; q < 2; q++) p.put(px + q, base - 6 - w * 0.13 - k, tone(catkin, (q ? -0.3 : 0.4) + (hash(k, i) - 0.5) * 0.5))
  }
  p.end({ ink: 0.35, shadow: 0 })
}

/** Salicornia: tallos carnosos de cuentas, verdes por abajo y encendidos en rojo por la sal. */
export function samphire(p: Painter, x: number, base: number, w: number, h: number, low: Ramp, high: Ramp, seed: number): void {
  const n = Math.max(5, Math.round(w / 3))
  for (const back of [true, false]) {
    p.begin()
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n - 0.5
      const l = h * (1 - u * u * 2.2) * (0.6 + hash(i, seed, back ? 1 : 0) * 0.45)
      const px = x + u * w
      for (let k = 0; k < l; k++) {
        const r = k / h + (hash(i, seed + 1) - 0.5) * 0.3 > 0.42 ? high : low
        const rr = back ? shade(r) : r
        const cx = px + u * k * 0.5
        const fat = k % 3 !== 0
        p.put(cx, base - k, tone(rr, fat ? 0.35 : -0.6))
        if (fat) p.put(cx + 1, base - k, tone(rr, -0.25))
        if (k === Math.floor(l * 0.45)) for (const s of [-1, 1]) for (let j = 1; j < l * 0.42; j++) {
          p.put(cx + s * (1.4 + Math.min(1.5, j * 0.6)), base - k - j, tone(rr, j % 3 === 0 ? -0.6 : 0.3 - s * 0.25))
        }
      }
    }
    p.end({ ink: 0.22, shadow: back ? 0 : 0.14 })
  }
}

/** Protea: arbusto de hoja dura con cabezuelas grandes, una copa de brácteas con el corazón claro. */
export function protea(p: Painter, x: number, base: number, h: number, leaf: Ramp, stem: Ramp, flower: Ramp, seed: number): void {
  const n = 5
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5
    const ex = x + u * h * 1.15
    const ey = base - h * (0.92 - Math.abs(u) * 0.7) * (0.85 + hash(i, seed) * 0.2)
    limb(p, [[x + u * 4, base], [(x + ex) / 2, (base + ey) / 2 + 1], [ex, ey]], 2, 1.4, stem, seed + i, { bark: 0.3 })
    p.begin()
    for (let k = 0; k < 9; k++) {
      const t = 0.3 + (k / 9) * 0.68
      const s = k % 2 ? 1 : -1
      tongue(p, x + u * 4 + (ex - x - u * 4) * t, base + (ey - base) * t, UP + s * (1.15 - t * 0.3) + u * 0.4, h * 0.21, 2.6, k % 3 ? leaf : shade(leaf), 0.1 - s * 0.25)
    }
    p.end({ ink: 0.48, shadow: 0.2 })
    if (i % 2 === 0 || hash(i, seed + 6) > 0.6) {
      p.begin()
      cup(p, ex, ey + 1, h * 0.24, flower, rgb('#fff3d8'), 0.2)
      p.end({ ink: 0.42, shadow: 0.2 })
    }
  }
}

/** Espigas de flores: las primeras en volver a la ceniza, de abajo arriba y de color encendido. */
export function spires(p: Painter, x: number, base: number, w: number, h: number, leaf: Ramp, flower: Ramp, seed: number): void {
  const n = Math.max(3, Math.round(w / 4.5))
  for (let i = 0; i < n; i++) {
    const px = x + ((i + 0.5) / n - 0.5) * w + (hash(i, seed) - 0.5) * 3
    const l = h * (0.62 + hash(i, seed + 1) * 0.42)
    const lean = (hash(i, seed + 2) - 0.5) * 0.14
    p.begin()
    for (let k = 0; k < l; k++) {
      const t = k / l
      const cx = px + lean * k
      p.put(cx, base - k, tone(leaf, 0.2))
      if (t < 0.48 && k % 3 === 1) for (const s of [-1, 1]) p.line(cx, base - k, cx + s * 3, base - k - 1, 1, tone(leaf, 0.3 - s * 0.35))
      if (t >= 0.48) {
        const q = Math.round((1 - t) * 4.4)
        for (let d = -q; d <= q; d++) if (hash(d + 9, k, seed + i) > 0.2) p.put(cx + d, base - k, tone(flower, 0.2 - d * 0.22 + (hash(k, d + 4, i) - 0.5) * 0.7))
      }
    }
    p.end({ ink: 0.4, shadow: 0.18 })
  }
}

/** Planta jarra: trompetas con capucha y venas rojas que beben insectos en el pantano. */
export function pitchers(p: Painter, x: number, base: number, h: number, r: Ramp, lip: Ramp, seed: number, n = 5): void {
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5
    const l = h * (0.65 + hash(i, seed) * 0.4)
    const s = u < 0 ? -1 : 1
    p.begin()
    for (let k = 0; k < l; k++) {
      const t = k / l
      const half = 0.6 + t * t * h * 0.1
      const cx = x + u * h * 1.1 + u * k * 0.25
      for (let q = -Math.ceil(half); q <= half; q++) p.put(cx + q, base - k, tone(r, (q / (half + 0.4)) * LX * 1.2 + 0.2 - (t > 0.6 && (q + k) % 3 === 0 ? 0.7 : 0)))
    }
    const cx = x + u * h * 1.1 + u * l * 0.25
    const half = 0.6 + h * 0.1
    for (let q = -Math.ceil(half) - 1; q <= half + 1; q++) p.put(cx + q, base - l, lip[4])
    p.put(cx, base - l + 1, lip[0])
    // Capucha.
    for (let q = 0; q < half * 2.4; q++) for (let k = 0; k < 2; k++) p.put(cx - s * half + s * q * 0.8, base - l - 2 - Math.sin((q / (half * 2.4)) * Math.PI) * 2.4 + k, tone(lip, k ? -0.4 : 0.3))
    p.end({ ink: 0.5, shadow: 0.25 })
  }
}

/** Guirnalda: lianas que caen desde `y` con hojas y flores (no toca el suelo). */
export function garland(p: Painter, x: number, y: number, w: number, len: number, leaf: Ramp, flower: Ramp, seed: number): void {
  const n = Math.max(3, Math.round(w / 6))
  for (let i = 0; i < n; i++) {
    const px = x + ((i + 0.5) / n - 0.5) * w
    const l = len * (0.45 + hash(i, seed) * 0.6)
    const sway = (hash(i, seed + 1) - 0.5) * 5
    p.begin()
    for (let k = 0; k < l; k++) {
      const cx = px + Math.sin(k * 0.12 + i) * 1.4 + sway * (k / l)
      p.put(cx, y + k, leaf[1])
      if (k % 3 === 0) tongue(p, cx, y + k, Math.PI / 2 + (k % 2 ? 1 : -1) * 0.8, 3.2, 2.4, leaf, 0.3 - (k / l) * 0.4)
    }
    if (hash(i, seed + 2) > 0.35) star(p, px + sway * 0.7, y + l * 0.7, 2, flower, GOLD, 5)
    if (hash(i, seed + 3) > 0.5) star(p, px + sway, y + l, 2, flower, GOLD, 5)
    p.end({ ink: 0.32, shadow: 0.1 })
  }
}

/** Cooksonia: las primeras plantas de tierra, tallitos sin hojas que se parten en dos y acaban en una copa de esporas. */
export function forkmoss(p: Painter, x: number, base: number, w: number, h: number, r: Ramp, cap: Ramp, seed: number): void {
  const n = Math.max(3, Math.round(w / 6))
  p.begin()
  const grow = (sx: number, sy: number, a: number, l: number, d: number, k: number): void => {
    const ex = sx + Math.cos(a) * l
    const ey = sy + Math.sin(a) * l
    p.line(sx, sy, ex, ey, d === 0 ? 2 : 1, tone(r, 0.2 - Math.cos(a) * 0.5))
    if (d === 2) {
      p.put(ex, ey - 1, cap[5])
      p.put(ex + 1, ey - 1, cap[3])
      p.put(ex, ey, cap[3])
      p.put(ex + 1, ey, cap[2])
      return
    }
    for (const s of [-1, 1]) grow(ex, ey, a + s * (0.38 + hash(k, seed, s + 3) * 0.2), l * 0.72, d + 1, k * 2 + s)
  }
  for (let i = 0; i < n; i++) grow(x + ((i + 0.5) / n - 0.5) * w, base, UP + (hash(i, seed) - 0.5) * 0.4, h * (0.34 + hash(i, seed + 1) * 0.12), 0, i * 9 + 1)
  p.end({ ink: 0.4, shadow: 0.2 })
}

/** Farolillos: tallos arqueados con bulbos que brillan solos en la oscuridad (devuelve dónde están, para el resplandor). */
export function lanterns(p: Painter, x: number, base: number, h: number, stem: Ramp, bulb: Ramp, seed: number, n = 4): [number, number][] {
  const out: [number, number][] = []
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5
    const s = u < 0 ? -1 : 1
    const l = h * (0.7 + hash(i, seed) * 0.35)
    const ex = x + u * h * 0.9 + s * h * 0.2
    const ey = base - l * 0.86
    limb(p, [[x + u * 5, base], [x + u * h * 0.5, base - l * 0.7], [x + u * h * 0.9, base - l], [ex, ey]], 1.8, 1, stem, seed + i, { bark: 0.2 })
    for (const t of [0.35, 0.6]) {
      p.begin()
      tongue(p, x + u * h * 0.5 * t, base - l * t, s > 0 ? -0.4 : Math.PI + 0.4, h * 0.2, 2.6, stem, 0.2)
      p.end({ ink: 0.4, shadow: 0.1 })
    }
    p.begin()
    p.area(ex - 3, ey, ex + 4, ey + 7, (px, py) => {
      const dx = (px - ex) / 2.8
      const dy = (py - ey - 3) / 3.4
      return dx * dx + dy * dy > 1 ? null : tone(bulb, 0.55 - dy * 0.5 + dx * LX * 0.6)
    })
    p.put(ex, ey + 6, bulb[6])
    p.end({ ink: 0.35, shadow: 0 })
    out.push([ex, ey + 3])
  }
  return out
}

/** Bejines: bolas de hongo pegadas al suelo, con manchas y una boca por donde sueltan el polvo. */
export function puffballs(p: Painter, x: number, base: number, w: number, r: Ramp, dots: Ramp, seed: number): void {
  for (const [dx, k] of [[-0.32, 0.6], [0.34, 0.5], [0.02, 1]] as const) {
    const s = w * 0.3 * k
    const cx = x + dx * w
    const cy = base - s * 0.8
    p.begin()
    p.area(cx - s - 1, cy - s - 1, cx + s + 2, base + 1, (px, py) => {
      const a = (px - cx) / s
      const b = (py - cy) / (s * 0.92)
      if (a * a + b * b > 1) return null
      const spot = hash(px, Math.floor(py / 2), seed) > 0.86
      return spot ? tone(dots, a * LX + b * LY) : tone(r, a * LX * 1.1 + b * LY * 0.9 + 0.1)
    })
    p.put(cx, cy - s * 0.8, dots[0])
    p.put(cx + 1, cy - s * 0.8, dots[1])
    p.end({ ink: 0.5, shadow: 0.28 })
  }
}

/** Hongo coral: ramillete de dedos que se bifurcan. */
export function coralFungus(p: Painter, x: number, base: number, h: number, r: Ramp, seed: number): void {
  p.begin()
  const grow = (sx: number, sy: number, a: number, l: number, w: number, d: number, k: number): void => {
    const ex = sx + Math.cos(a) * l
    const ey = sy + Math.sin(a) * l
    p.line(sx, sy, ex, ey, w, tone(r, 0.1 + d * 0.25 - Math.cos(a) * 0.5))
    if (d >= 3) return p.put(ex, ey - 1, r[6])
    for (const s of [-1, 1]) grow(ex, ey, a * 0.7 + UP * 0.3 + s * (0.42 + hash(k, seed, s + 2) * 0.2), l * 0.7, Math.max(1, w - 1), d + 1, k * 2 + s + 1)
  }
  for (let i = 0; i < 4; i++) grow(x + (i - 1.5) * h * 0.14, base, UP + (i - 1.5) * 0.42, h * 0.36, 2, 0, i * 7 + 1)
  p.end({ ink: 0.45, shadow: 0.22 })
}

/** Piedra con líquenes: rosetas anaranjadas y grises que tardan siglos en crecer. */
export function lichenRock(p: Painter, x: number, base: number, rx: number, h: number, stone: Ramp, a: Ramp, b: Ramp, seed: number): void {
  rock(p, x, base, rx, h, stone, seed, { facet: 7 })
  for (let i = 0; i < 7; i++) {
    const cx = x + (hash(i, seed) - 0.5) * rx * 1.4
    const cy = base - h * (0.2 + hash(i, seed + 1) * 0.6)
    const s = 1.4 + hash(i, seed + 2) * 2.2
    const r = i % 3 === 0 ? b : a
    for (let y = -3; y <= 3; y++) for (let q = -4; q <= 4; q++) {
      const d = Math.hypot(q * 0.85, y)
      if (d > s + hash(q + i * 9, y, seed) * 0.8 || !p.has(cx + q, cy + y)) continue
      p.put(cx + q, cy + y, tone(r, d > s - 0.8 ? 0.55 : (hash(q, y, seed) - 0.5) * 0.8), 0.92)
    }
  }
}
