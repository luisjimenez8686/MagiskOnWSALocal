import type { PlantId } from '../../game/paleoFlora'
import { hash } from '../sprites/dino/Raster'
import { broadleaf, horsetail, scaleTree } from './flora'
import { dawnRedwood } from './floraAutumn'
import { barrelCycad } from './floraGround'
import { araucaria, ginkgo, glossopteris } from './floraTrees'
import { bead, cup, tongue } from './leaves'
import { crown, frond, limb } from './nature'
import { ramp, rgb, tone, type Painter, type Ramp } from './Painter'

/**
 * (L5·60) Las doce plantas de la paleobotánica, cada una con su silueta, para plantarlas en los recintos y para su lámina.
 * `h` es el alto total y `base`, el suelo. Solo se hornean.
 */
const UP = -Math.PI / 2
const GOLD = ramp('#e8b23a', 1.05, '#7a3f1c', '#fff6b0')
const GREY = ramp('#8d7a68', 1, '#3a2a34', '#e6d6bc')
const BROWN = ramp('#8a5f3f', 1, '#33202a', '#ecc79a')
const RED = ramp('#a35f42', 1, '#3a1c28', '#f2b98a')
const PINE = ramp('#3f8052', 1, '#123a3a', '#c9f08a')
const FERN = ramp('#5fa04a', 1, '#17433a', '#e2ffa0')
const BLUE = ramp('#5a9a86', 1, '#163a48', '#d6ffd0')
const REED = ramp('#6fae5a', 1, '#1d4a3a', '#e6ff9e')
const STEM = ramp('#a7b85e', 1, '#3e5228', '#fbffc0')
const LEAF = ramp('#6aa548', 1, '#1f4a36', '#eaffa0')
const COPPER = ramp('#d0793a', 1, '#6a2a24', '#ffdc92')
const RUST = ramp('#d8693a', 1, '#6a2026', '#ffd08a')
const OLIVE = ramp('#93a648', 1, '#3a4a22', '#f6ffa6')
const PALM = ramp('#4f9a58', 1, '#143f3e', '#d2ff9a')
const PETAL = ramp('#f6e6da', 0.8, '#a06a8a', '#ffffff')
const ROSE = ramp('#f2b4ac', 0.9, '#8a3f5a', '#fff4ec')
const CONE = ramp('#c98f3e', 1, '#5a3420', '#ffe6a0')
const FRUIT = ramp('#8a4a30', 1, '#36181e', '#e8a878')

/** Leptocycas: tallo delgado y desnudo con las marcas de las hojas caídas, y arriba una corona suelta con sus conos. */
function leptocycas(p: Painter, x: number, base: number, h: number, s: number): void {
  const lean = (hash(s, 1) - 0.5) * h * 0.16
  const top = base - h * 0.62
  crown(p, x + lean, top, h * 0.36, 6, BLUE, s + 5, { droop: 1.1, spread: 1.15, leaf: h * 0.05 })
  limb(p, [[x, base], [x + lean * 0.3, base - h * 0.3], [x + lean, top]], Math.max(3, h * 0.07), Math.max(2.4, h * 0.05), GREY, s, { rings: 3, bark: 0.5 })
  crown(p, x + lean, top, h * 0.4, 9, FERN, s, { droop: 1.25, spread: 1.05, leaf: h * 0.055 })
  p.begin()
  for (const [dx, dy] of [[-0.03, 0.03], [0.035, 0.045], [0, -0.01]] as const) {
    const r = Math.max(1.6, h * 0.028)
    p.area(x + lean + dx * h - r, top + dy * h - r * 2, x + lean + dx * h + r + 1, top + dy * h + r * 2 + 1, (px, py) => {
      const d = Math.hypot((px - x - lean - dx * h) / r, (py - top - dy * h) / (r * 1.9))
      return d > 1 ? null : tone(CONE, 0.6 - d * 0.6 - (px - x - lean - dx * h) * 0.12 + ((px + py) % 2 ? -0.25 : 0.1))
    })
  }
  p.end({ ink: 0.45, shadow: 0.15 })
}

/** Psaronius: helecho arborescente envuelto en un manto de raíces que lo ensancha hacia el pie, con hojas secas colgando. */
function psaronius(p: Painter, x: number, base: number, h: number, s: number): void {
  const lean = (hash(s, 1) - 0.5) * h * 0.1
  const top = base - h * 0.66
  const w = Math.max(3, h * 0.05)
  p.begin()
  p.area(x - h * 0.2, top, x + h * 0.2, base + 1, (px, py) => {
    const t = (base - py) / (base - top)
    const cx = x + lean * t
    const half = w * (0.75 + (1 - t) ** 1.7 * 1.9)
    const dx = (px - cx) / half
    if (Math.abs(dx) > 1 - (hash(px, 3, s) - 0.5) * 0.16 * (1 - t)) return null
    // Cordones de raíces que bajan pegados al tallo.
    const cord = Math.sin(dx * 7.5 + Math.sin(py * 0.16 + s) * 0.7)
    return tone(BROWN, -dx * 0.55 + 0.12 + cord * 0.42 + (hash(px, py >> 1, s) - 0.5) * 0.3)
  })
  p.end()
  p.begin()
  for (let i = 0; i < 7; i++) frond(p, x + lean + (i - 3) * w * 0.4, top + 2, Math.PI / 2 + (i - 3) * 0.2, h * (0.16 + hash(i, s) * 0.08), 0, COPPER, h * 0.03, true)
  p.end({ ink: 0.4, shadow: 0.15 })
  crown(p, x + lean, top + 1, h * 0.46, 13, FERN, s, { droop: 1.55, spread: 1.12, leaf: h * 0.085 })
}

/** Archaeanthus: árbol de hojas partidas en dos lóbulos, con flores grandes de tépalos claros y su eje de carpelos. */
function archaeanthus(p: Painter, x: number, base: number, h: number, s: number): void {
  const w = h * 0.82
  broadleaf(p, x, base, h, w, LEAF, GREY, s, { bare: 0.1 })
  p.begin()
  for (let i = 0; i < 26; i++) {
    const a = hash(i, s, 1) * Math.PI * 2
    const q = Math.sqrt(hash(i, s, 2))
    const lx = x + Math.cos(a) * q * w * 0.46
    const ly = base - h * 0.72 + Math.sin(a) * q * h * 0.24
    const b = UP + Math.cos(a) * 0.9 + (hash(i, s, 3) - 0.5)
    const l = h * 0.075
    for (const k of [-0.5, 0.5]) tongue(p, lx, ly, b + k, l, l * 0.5, LEAF, 0.35 - (Math.cos(a) * q) * 0.35)
  }
  p.end({ ink: 0.35, shadow: 0.12 })
  const n = Math.max(5, Math.round(h / 11))
  for (let i = 0; i < n; i++) {
    // Repartidas por toda la copa en espiral de girasol: ni en corro ni amontonadas.
    const a = i * 2.4 + hash(s, 4) * 6
    const q = Math.sqrt((i + 0.6) / n)
    const fx = x + Math.cos(a) * w * 0.41 * q
    const fy = base - h * (0.73 - Math.sin(a) * 0.17 * q)
    const z = Math.max(3, h * 0.062)
    p.begin()
    for (let k = 0; k < 7; k++) tongue(p, fx, fy, UP + (k - 3) * 0.62, z * 1.15, z * 0.62, k % 2 ? ROSE : PETAL, 0.42 - Math.abs(k - 3) * 0.1)
    cup(p, fx, fy, Math.max(2, z * 0.5), PETAL, rgb('#d8b23e'))
    p.end({ ink: 0.42, shadow: 0.18 })
  }
}

/** Archaeopteris: tronco de conífera y ramas planas como frondas de helecho, en pisos, que caen con su peso. */
function archaeopteris(p: Painter, x: number, base: number, h: number, s: number): void {
  const lean = (hash(s, 1) - 0.5) * h * 0.05
  const n = 8
  const tier = (i: number, r: Ramp, k: number, turn: number): void => {
    const t = i / (n - 1)
    const y = base - h * (0.34 + t * 0.6)
    const len = h * (0.36 - t * 0.23) * k
    for (const d of [-1, 1]) {
      const a = d < 0 ? Math.PI + 0.42 + turn : -0.42 - turn
      frond(p, x + lean * t, y + (hash(i, s, d + 3) - 0.5) * 3, a, len * (0.9 + hash(i, s, d + 7) * 0.25), 0.95 - t * 0.35, r, h * 0.062 * (1 - t * 0.35))
    }
  }
  const back: Ramp = [PINE[0], PINE[0], PINE[1], PINE[1], PINE[2], PINE[3], PINE[3]]
  for (let i = 0; i < n; i++) tier(i, back, 0.86, 0.34)
  limb(p, [[x, base], [x + lean * 0.4, base - h * 0.5], [x + lean, base - h * 0.95]], Math.max(3.6, h * 0.088), 1.6, RED, s, { bark: 0.85 })
  for (const d of [-1, 1]) limb(p, [[x, base - 3], [x + d * h * 0.06, base + 1]], h * 0.05, 1.5, RED, s + d)
  for (let i = 0; i < n; i++) tier(i, i % 3 === 1 ? REED : PINE, 1, 0)
  crown(p, x + lean, base - h * 0.93, h * 0.13, 5, REED, s + 9, { droop: 0.8, spread: 0.8, leaf: h * 0.05 })
}

/** Nypa: la palmera sin tronco de las orillas: hojas enormes que salen del fango y su cabeza de frutos. */
function nypa(p: Painter, x: number, base: number, h: number, s: number): void {
  const n = 9
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Math.abs(a - (n - 1) / 2) - Math.abs(b - (n - 1) / 2))
  for (const i of order) {
    const u = i / (n - 1) - 0.5
    frond(p, x + u * h * 0.16, base, UP + u * 1.3 + (hash(i, s) - 0.5) * 0.12, h * (1.04 - Math.abs(u) * 0.42) * (0.9 + hash(i, s, 2) * 0.12), 0.3 + Math.abs(u) * 0.95, i % 3 === 1 ? REED : PALM, h * 0.115)
  }
  const fx = x + (hash(s, 5) > 0.5 ? 1 : -1) * h * 0.13
  limb(p, [[x, base], [fx, base - h * 0.17]], 2.2, 1.8, COPPER, s)
  const r = Math.max(3, h * 0.075)
  p.begin()
  p.area(fx - r, base - h * 0.2 - r, fx + r + 1, base - h * 0.2 + r + 1, (px, py) => {
    const dx = (px - fx) / r
    const dy = (py - base + h * 0.2) / r
    const d = Math.hypot(dx, dy)
    if (d > 1) return null
    return tone(FRUIT, 0.55 - dx * 0.5 - dy * 0.55 - d * 0.3 + ((Math.round(px + py) % 3 === 0) || (Math.round(px - py) % 3 === 0) ? -0.4 : 0.25))
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  for (const d of [-1, 1]) limb(p, [[x + d * h * 0.03, base - 2], [x + d * h * 0.1, base + 1]], h * 0.06, 2, BROWN, s + d)
}

/** Calamites: no crecía solo; un corro de cañas unidas por la raíz, con las piñas de esporas arriba. */
function calamites(p: Painter, x: number, base: number, h: number, s: number): void {
  for (const [dx, k] of [[-0.2, 0.62], [0.24, 0.72], [0.02, 1]] as const) {
    horsetail(p, x + dx * h, base, h * k, REED, STEM, s + Math.round(dx * 40))
    p.begin()
    for (let i = 0; i < 4; i++) bead(p, x + dx * h, base - h * k - i, 2.2 - i * 0.4, CONE)
    p.end({ ink: 0.45, shadow: 0.1 })
  }
}

export interface PlantArt {
  /** Alto en una arboleda respecto a un árbol (1). */
  readonly tall: number
  /** Hojas caídas al pie. */
  readonly litter: Ramp | null
  /** Destello que flota entre las hojas. */
  readonly spark: string
  readonly paint: (p: Painter, x: number, base: number, h: number, seed: number) => void
}

export const PLANT_ART: Readonly<Record<PlantId, PlantArt>> = {
  ginkgo: { tall: 1, litter: GOLD, spark: '#ffe68a', paint: (p, x, b, h, s) => ginkgo(p, x, b, h, h * 0.8, GOLD, GREY, s, { fallen: true }) },
  leptocycas: { tall: 0.86, litter: null, spark: '#d6ffd0', paint: leptocycas },
  araucaria: { tall: 1.1, litter: null, spark: '#c9f08a', paint: (p, x, b, h, s) => araucaria(p, x, b, h, PINE, BROWN, s) },
  calamites: { tall: 0.95, litter: null, spark: '#e6ff9e', paint: calamites },
  lepidodendron: { tall: 1.1, litter: null, spark: '#e2ffa0', paint: (p, x, b, h, s) => scaleTree(p, x, b, h, FERN, GREY, s) },
  psaronius: { tall: 0.98, litter: null, spark: '#e2ffa0', paint: psaronius },
  metasequoia: { tall: 1.1, litter: COPPER, spark: '#ffdc92', paint: (p, x, b, h, s) => dawnRedwood(p, x, b, h, h * 0.52, COPPER, RED, s) },
  archaeanthus: { tall: 1, litter: PETAL, spark: '#ffffff', paint: archaeanthus },
  cycadeoidea: { tall: 0.5, litter: null, spark: '#fff4ec', paint: (p, x, b, h, s) => barrelCycad(p, x, b, h * 0.5, FERN, BROWN, ROSE, s) },
  glossopteris: { tall: 1, litter: RUST, spark: '#ffd08a', paint: (p, x, b, h, s) => glossopteris(p, x, b, h, h * 0.72, OLIVE, GREY, s, { second: RUST, fallen: true }) },
  archaeopteris: { tall: 1.06, litter: null, spark: '#c9f08a', paint: archaeopteris },
  nypa: { tall: 0.84, litter: null, spark: '#d2ff9a', paint: nypa },
}
