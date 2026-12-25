import type { MineralId } from '../../game/world/Minerals'
import { ball, poly } from '../art/build'
import { clamp, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { BONE } from '../destinations/kit'
import { hash } from '../sprites/dino/Raster'

/** Lo que asoma en la roca de la mina: cada mineral con su forma, ámbar, esquirlas de hueso, fósiles y grietas. Se hornea una vez. */
export type VeinId = MineralId | 'amber'
const S = 28
const C = 14

const cache = new Map<string, HTMLCanvasElement>()
function baked(key: string, w: number, h: number, paint: (p: Painter) => void): HTMLCanvasElement {
  let c = cache.get(key)
  if (!c) {
    const p = new Painter(w, h)
    paint(p)
    c = p.canvas()
    cache.set(key, c)
  }
  return c
}

/** Prisma de cristal que sale de un punto, con sus tres caras y la punta tallada. */
function prism(p: Painter, x: number, y: number, a: number, len: number, w: number, r: Ramp, blunt = false): void {
  const s = Math.sin(a)
  const c = -Math.cos(a)
  p.begin()
  p.area(x - len - 2, y - len - 2, x + len + 2, y + len + 2, (px, py) => {
    const v = (px - x) * s + (py - y) * c
    const u = ((px - x) * -c + (py - y) * s) / (w / 2)
    if (v < -1 || v > len) return null
    const tip = blunt ? (len - v < 1.2 ? 0.8 : 1) : clamp((len - v) / (w * 0.8), 0, 1)
    if (Math.abs(u) > tip) return null
    // La cara que mira arriba a la izquierda, encendida.
    const lit = u * (-c * -0.5 + s * -0.7)
    return tone(r, (lit > 0.12 ? 0.8 : lit > -0.3 ? 0.2 : -0.45) + (tip < 1 ? 0.25 : 0) - (1 - v / len) * 0.25)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
}

/** Nódulo redondo, con bandas si las tiene. */
function nodule(p: Painter, x: number, y: number, rx: number, ry: number, r: Ramp, seed: number, bands = 0): void {
  p.begin()
  p.area(x - rx - 2, y - ry - 2, x + rx + 2, y + ry + 2, (px, py) => {
    const dx = (px - x) / rx
    const dy = (py - y) / ry
    const d = Math.sqrt(dx * dx + dy * dy) + (p.noise(px, py, 4, seed) - 0.5) * 0.45
    if (d > 1) return null
    const l = 0.25 - dx * 0.45 - dy * 0.65
    return tone(r, bands > 0 ? l + (Math.floor(d * bands) % 2 === 0 ? 0.35 : -0.3) : l + (p.noise(px, py, 2.4, seed + 3) - 0.5) * 0.5)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
}

function cube(p: Painter, x: number, y: number, s: number, r: Ramp): void {
  poly(p, [[x - s, y - s * 0.45], [x, y - s], [x + s, y - s * 0.45], [x + s, y + s * 0.55], [x, y + s * 1.1], [x - s, y + s * 0.55]], (px, py) => {
    const top = py < y - s * 0.45 + (s * 0.55) * (1 - Math.abs(px - x) / s)
    return tone(r, top ? 0.95 : px < x ? 0.3 : -0.4)
  }, { end: { ink: 0.6, shadow: 0.3 } })
}

const R: Readonly<Record<VeinId, Ramp>> = {
  quartz: ramp('#c3d2ea', 0.95, '#3a4a80', '#ffffff'),
  pyrite: ramp('#d0a838', 1, '#4a2c18', '#fffbd0'),
  selenite: ramp('#e6cfae', 0.95, '#7a4a4a', '#ffffff'),
  malachite: ramp('#2aa870', 1, '#0a3440', '#d8ffe0'),
  amethyst: ramp('#9450e0', 1, '#260e5e', '#f6dcff'),
  citrine: ramp('#f5a820', 1, '#6a2a14', '#fff8c8'),
  azurite: ramp('#2f62e0', 1, '#0e1450', '#cfeaff'),
  fluorite: ramp('#4accb0', 1, '#143a6a', '#eafff4'),
  obsidian: ramp('#4a3f6a', 1.1, '#0c0818', '#efe6ff'),
  rhodochrosite: ramp('#ea6a8c', 1, '#5a1440', '#fff0f0'),
  pearl: ramp('#f2dcea', 0.9, '#8a6aa0', '#ffffff'),
  silver: ramp('#b9c6d6', 1, '#2a3450', '#ffffff'),
  gold: ramp('#f2b81e', 1.05, '#6a3010', '#fffce0'),
  opal: ramp('#8fe0e6', 0.95, '#5a4aa8', '#ffffff'),
  emerald: ramp('#16c062', 1, '#063c3a', '#dcffe4'),
  amber: ramp('#f2941c', 1, '#6e2410', '#fff2a8'),
}
const FIRE = ['#ff8ab0', '#ffe27a', '#7af0b0', '#8ab4ff', '#d49aff'] as const

type Habit = 'crystal' | 'blade' | 'cubes' | 'bands' | 'nugget' | 'glass' | 'pearl' | 'resin' | 'fire'
const HABIT: Readonly<Record<VeinId, Habit>> = {
  quartz: 'crystal', amethyst: 'crystal', citrine: 'crystal', emerald: 'crystal', selenite: 'blade', pyrite: 'cubes', fluorite: 'cubes',
  malachite: 'bands', azurite: 'bands', rhodochrosite: 'bands', silver: 'nugget', gold: 'nugget', obsidian: 'glass', pearl: 'pearl', amber: 'resin', opal: 'fire',
}

/** Un ejemplar (`i`-ésimo de su veta) con la forma que toma cada mineral. `k` = tamaño. */
function grow(p: Painter, id: VeinId, x: number, y: number, k: number, i: number, seed: number, bug: boolean): void {
  const r = R[id]
  const h = hash(i, seed + 9)
  switch (HABIT[id]) {
    case 'crystal':
      for (const a of [-0.9, 0.85, -0.05]) prism(p, x, y + 3 * k, a + (h - 0.5) * 0.6, (a > -0.1 && a < 0 ? 10 : 7.5) * k, 4.4 * k + 0.6, r, id === 'emerald')
      break
    case 'blade':
      for (const a of [-1.2, -0.4, 0.5]) prism(p, x, y + 2, a + h * 0.5, 9 * k, 3, r, true)
      break
    case 'cubes':
      cube(p, x, y, 3.6 * k + 0.8, r)
      if (k > 0.7) cube(p, x + 4, y + 2.5, 2.6, r)
      break
    case 'bands':
      nodule(p, x, y, 6.4 * k, 5.4 * k, r, seed + i, 6)
      break
    case 'nugget':
      nodule(p, x, y, 5.6 * k, 4.2 * k, r, seed + i)
      p.put(x - 1, y - 2, tone(r, 1))
      for (const [a, b] of [[7, 3], [-6, 4], [3, -6]] as const) p.put(x + a * k, y + b * k, tone(r, 0.7))
      break
    case 'glass':
      poly(p, [[x - 6 * k, y + 3 * k], [x - 1 * k, y - 6 * k], [x + 6 * k, y - 1 * k], [x + 3 * k, y + 5 * k]], (px, py) => tone(r, px + py < x + y - 2 ? 0.35 : px - x > (y - py) * 0.4 ? -0.8 : -0.35), { end: { ink: 0.75, shadow: 0.3 } })
      p.line(x - 4 * k, y + 1 * k, x - 1 * k, y - 5 * k, 1, tone(r, 1))
      break
    case 'pearl':
      if (i === 0) for (const s of [-1, 1] as const) poly(p, [[x - 6, y + 1], [x, y + 5 * s], [x + 7, y + 1]], (px) => tone(r, s < 0 ? -0.3 : -0.55 + ((px & 1) ? 0.2 : 0)))
      ball(p, x, y, 3.4 * k, 3.4 * k, r, { end: { ink: 0.45, shadow: 0.3 } })
      p.put(x - 1, y - 1, rgb('#ffffff'))
      break
    case 'resin':
      nodule(p, x, y, 6.6 * k, 5.8 * k, r, seed + i)
      p.begin()
      p.area(x - 4 * k, y - 4 * k, x + 1, y, (px, py) => (Math.hypot(px - x + 1.6 * k, py - y + 2 * k) < 1.7 * k ? tone(r, 1) : null))
      p.end({ ink: 0, shadow: 0 })
      // Un bichito atrapado en el trozo grande.
      if (bug) {
        for (const [a, b] of [[0, 0], [1, 0], [2, 1], [-1, 1], [1, 2], [3, 0], [0, -1]] as const) p.put(x + a, y + 1 + b, rgb('#5a2208'))
      }
      break
    case 'fire':
      nodule(p, x, y, 6 * k, 5 * k, r, seed + i)
      for (let q = 0; q < 7 * k; q++) p.put(x + (hash(q, i, seed) - 0.5) * 8 * k, y + (hash(q, i, seed + 4) - 0.5) * 6 * k, rgb(FIRE[(q + i) % FIRE.length] ?? FIRE[0]))
      break
  }
}

/** Un trozo de veta. `n`: 0–3 el dibujo de una casilla; 4 y 5, lo que une dos casillas seguidas. */
export function vein(id: VeinId, n: number): HTMLCanvasElement {
  return baked(`${id}${n}`, S, S, (p) => {
    const r = R[id]
    const link = n >= 4
    const seed = n * 7 + 3
    const pts: (readonly [number, number, number])[] = link ? [[0, 0, 0.55]] : [[-4 + hash(1, seed) * 3, 3, 1], [5, -3 + hash(2, seed) * 3, 0.85], [2 + hash(3, seed) * 3, 7, 0.6], [-6, -6 + hash(4, seed) * 2, 0.55]]
    // La ganga: una mancha más clara en la que va engastado.
    p.begin()
    p.area(1, 1, S - 1, S - 1, (x, y) => {
      const d = Math.hypot((x - C) / (link ? 7 : 11), (y - C) / (link ? 7 : 10)) + (p.noise(x, y, 5, seed) - 0.5) * 0.7
      return d > 0.95 ? null : tone(r, -0.85 + (p.noise(x, y, 2.5, seed + 1) - 0.5) * 0.8)
    })
    p.end({ ink: 0, shadow: 0, alpha: 0.55 })
    pts.forEach(([dx, dy, k], i) => grow(p, id, C + dx, C + dy, k, i, seed, i === 0 && !link && n % 2 === 0))
  })
}

/** El mejor ejemplar de cada mineral, para la colección de la Tableta (34 × 34). */
export function specimen(id: VeinId): HTMLCanvasElement {
  return baked(`s${id}`, 34, 34, (p) => {
    const r = R[id]
    const seed = 5
    // La matriz en la que ha crecido.
    p.begin()
    p.area(2, 20, 32, 33, (x, y) => {
      const d = Math.hypot((x - 17) / 14, (y - 28) / 6) + (p.noise(x, y, 5, seed) - 0.5) * 0.5
      return d > 1 ? null : tone(MATRIX, 0.3 - (y - 26) * 0.12 + (p.noise(x, y, 2.5, seed + 1) - 0.5) * 0.7)
    })
    p.end({ ink: 0.6, shadow: 0.35 })
    const tall = HABIT[id] === 'crystal' || HABIT[id] === 'blade'
    for (const [i, x, y, k] of tall ? ([[1, 9, 24, 1.1], [2, 25, 24, 1.05], [0, 17, 23, 1.85]] as const) : ([[1, 8, 23, 0.95], [2, 26, 23, 0.9], [0, 17, 15, 1.75]] as const)) grow(p, id, x, y, k, i, seed, i === 0 && id === 'amber')
    // Un destello en la cara más limpia.
    for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) p.put(13 + dx, 9 + dy, tone(r, 1), dx || dy ? 0.6 : 1)
  })
}
const MATRIX = ramp('#7d7484', 0.9, '#241c34', '#e8e0ec')

/** Esquirlas de hueso en la roca que aún tapa un esqueleto. */
export function crumbs(n: number): HTMLCanvasElement {
  return baked(`b${n}`, 24, 24, (p) => {
    for (let i = 0; i < 2; i++) {
      const a = hash(i, n, 3) * Math.PI
      const x = 7 + hash(i, n, 5) * 10
      const y = 7 + hash(i, n, 6) * 10
      const l = 3 + hash(i, n, 7) * 3
      const [dx, dy] = [Math.cos(a) * l, Math.sin(a) * l]
      p.begin()
      p.line(x - dx, y - dy, x + dx, y + dy, 2, tone(BONE, 0.35))
      for (const s of [-1, 1] as const) p.rect(x + dx * s - 1, y + dy * s - 1, 3, 3, tone(BONE, 0.55))
      p.end({ ink: 0.6, shadow: 0.35 })
    }
  })
}

export const FOSSILS = 6
/** Fósiles pequeños de la roca blanda: amonites, trilobites, helecho, concha, diente y estrella de mar. */
export function fossil(n: number): HTMLCanvasElement {
  return baked(`f${n}`, 18, 18, (p) => {
    const r = ramp('#c9b48e', 0.9, '#4a3038', '#fff6dc')
    p.begin()
    switch (n) {
      case 0:
        p.area(1, 1, 17, 17, (x, y) => {
          const d = Math.hypot(x - 8.5, y - 8.5)
          if (d > 7.4) return null
          const a = Math.atan2(y - 8.5, x - 8.5)
          const turn = (d - (a / (Math.PI * 2)) * 2.6 + 20) % 2.6
          return tone(r, turn < 0.8 ? -0.8 : 0.35 - (y - 8) * 0.05 + (Math.floor(a * 5) % 2 ? 0.2 : -0.15))
        })
        break
      case 1:
        p.area(3, 1, 15, 17, (x, y) => {
          const v = (y - 9) / 7.6
          if (Math.abs(x - 9) > 5 * Math.sqrt(Math.max(0, 1 - v * v))) return null
          return tone(r, Math.abs(Math.abs(x - 9) - 1.8) < 0.5 ? -0.6 : y < 5 ? 0.5 : y % 2 === 0 ? 0.4 : -0.35)
        })
        break
      case 2:
        for (let k = 0; k < 14; k++) {
          p.put(9 + Math.sin(k * 0.2) * 1.5, 16 - k, tone(r, -0.2))
          const l = Math.min(5, 6 - Math.abs(k - 5) * 0.5)
          if (k % 2 === 0) for (const s of [-1, 1] as const) for (let j = 1; j < l; j++) p.put(9 + s * j, 15 - k - j * 0.5, tone(r, 0.4 - j * 0.08))
        }
        break
      case 3:
        p.area(1, 3, 17, 16, (x, y) => {
          const d = Math.hypot((x - 9) / 7.4, (y - 14) / 10.5)
          if (d > 1 || y > 14) return null
          return tone(r, Math.floor((Math.atan2(y - 15, x - 9) + 4) * 5) % 2 ? 0.45 : -0.3)
        })
        break
      case 4:
        p.area(4, 2, 14, 17, (x, y) => {
          const t = (y - 2) / 14
          const mid = 7 + t * t * 4
          return Math.abs(x - mid) > 3.6 * (1 - t) + 0.4 ? null : tone(r, 0.6 - (x - mid) * 0.22 - t * 0.2)
        })
        break
      default:
        p.area(1, 1, 17, 17, (x, y) => {
          const a = Math.atan2(y - 9, x - 9) + 0.3
          const d = Math.hypot(x - 9, y - 9)
          return d > 3.2 + 4.6 * Math.pow(Math.abs(Math.cos(a * 2.5)), 1.4) ? null : tone(r, d % 2 < 1 ? 0.45 : 0)
        })
    }
    p.end({ ink: 0.55, shadow: 0.25 })
  })
}

/** Grietas de una casilla a medio picar (0–2, de leve a casi rota). */
export function crack(stage: number, n: number): HTMLCanvasElement {
  return baked(`c${stage}${n}`, 24, 24, (p) => {
    const rays = 3 + stage * 2
    for (let i = 0; i < rays; i++) {
      let a = (i / rays) * Math.PI * 2 + hash(i, n, 60) * 0.9
      let x = 12 + (hash(1, n, 61) - 0.5) * 4
      let y = 12 + (hash(2, n, 62) - 0.5) * 4
      const len = 4 + stage * 3 + hash(i, n, 63) * 3
      for (let k = 0; k < len; k++) {
        a += (hash(k, i, 64 + n) - 0.5) * 0.9
        x += Math.cos(a)
        y += Math.sin(a)
        p.put(x, y, rgb('#0e0a14'), 0.9 - k / len / 3)
        if (stage > 0 && k < len * 0.6) p.put(x + 1, y + 1, rgb('#fff0d0'), 0.32)
      }
    }
  })
}
