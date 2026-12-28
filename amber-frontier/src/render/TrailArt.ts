import type { ClueKind } from '../game/ExpeditionSystem'
import type { BubbleId, VisitorProfile } from '../game/ParkSystem'
import { SOCIAL_GLYPH } from './IconArt'
import { AMBER, ball, bar, DARK_STEEL, GLASS, OAK, PINE, STEEL } from './art/build'
import { bayer, Painter, ramp, rgb, tone, type Ramp } from './art/Painter'
import { CORAL, CREAM, LEAF, PINK, RED, SAND, STONE, WATER, YEL } from './park/parkKit'

/**
 * Lo que el equipo encuentra por el camino: rastros, nidos, catas de excavación y pistas del suelo, con su versión
 * submarina; más los iconos de reacción del público y la pantalla del radar. Todo se hornea una vez, a escala real.
 */
const EARTH = ramp('#8a6040', 0.95, '#2c2036', '#f0c890')
const MUDDY = ramp('#6a4a34', 0.9, '#241c34', '#d8a878')
const BONE = ramp('#eadfc4', 0.9, '#6a5a62', '#fffdf4')
const STRAW = ramp('#c89a4a', 1, '#5a3a34', '#ffeaa0')
const NACRE = ramp('#d8a878', 1, '#6a3e4e', '#fff0d0')

/** Montículo de base: `top(u)` da la altura (0–1) a lo ancho. */
function mound(p: Painter, x0: number, x1: number, base: number, h: number, r: Ramp, seed: number): void {
  p.area(x0, base - h - 1, x1, base + 1, (x, y) => {
    const u = ((x + 0.5 - x0) / (x1 - x0)) * 2 - 1
    const t = base - h * Math.pow(Math.max(0, 1 - u * u), 0.6) + (p.noise(x, 3, 4, seed) - 0.5) * 1.6
    if (y < t) return null
    return tone(r, 0.55 - (y - t) * 0.12 - u * 0.2 + (p.noise(x * 1.4, y * 2, 3, seed) - 0.5) * 0.5 + (bayer(x, y) - 0.5) * 0.12)
  })
}

/** Huella de tres dedos vista en escorzo; `s` = largo en px. */
function print(p: Painter, x: number, y: number, s: number, r: Ramp): void {
  const pad = (cx: number, cy: number, rx: number, ry: number): void => {
    p.area(Math.floor(cx - rx), Math.floor(cy - ry), Math.ceil(cx + rx) + 1, Math.ceil(cy + ry) + 1, (px, py) => {
      const d = Math.hypot((px - cx) / rx, (py - cy) / ry)
      return d > 1 ? null : tone(r, -0.95 + d * 0.2 + (py > cy ? 0.12 : -0.1))
    })
  }
  const k = s / 14
  pad(x, y, 3.4 * k, 2.2 * k)
  for (const [dx, dy] of [[5.4, -2.6], [7, 0], [5.4, 2.6]] as const) {
    for (let i = 1; i <= 4; i++) pad(x + (dx * i * k) / 4, y + (dy * i * k) / 4, (1.9 - i * 0.22) * k, (1.2 - i * 0.12) * k)
    p.put(Math.round(x + (dx + 1.6) * k), Math.round(y + dy * k), tone(r, -1))
  }
  // Barro que rebosa por el borde, iluminado.
  for (let i = -3; i <= 3; i++) p.put(Math.round(x - 3.6 * k + Math.abs(i) * 0.4), Math.round(y + i * 0.6 * k), tone(r, 0.9))
}

export function trackArt(): HTMLCanvasElement {
  const p = new Painter(62, 18)
  p.begin()
  p.area(0, 2, 62, 18, (x, y) => {
    const d = Math.hypot((x - 31) / (30 + (p.noise(x, y, 7, 4) - 0.5) * 6), (y - 10) / 7.2)
    return d > 1 ? null : tone(MUDDY, 0.25 - d * 0.35 + (p.noise(x, y * 2, 4, 8) - 0.5) * 0.4)
  })
  p.end({ ink: 0.4, shadow: 0 })
  print(p, 10, 12, 14, MUDDY)
  print(p, 27, 8, 14, MUDDY)
  print(p, 45, 12, 14, MUDDY)
  for (const [x, y, w] of [[26, 9, 3], [10, 13, 4], [45, 13, 3]] as const) p.rect(x, y, w, 1, tone(WATER, 0.7))
  tuft(p, 5, 6, 3)
  tuft(p, 56, 7, 5)
  return p.canvas()
}

function tuft(p: Painter, x: number, y: number, seed: number): void {
  for (let i = -3; i <= 3; i++) {
    const h = 4 + ((seed * 7 + i * 5) & 3)
    p.line(x + i * 0.6, y, x + i * 1.3, y - h, 1, tone(LEAF, 0.1 + i * -0.1))
  }
}

function egg(p: Painter, x: number, base: number, rx: number, ry: number, r: Ramp, seed: number): void {
  p.begin()
  p.area(Math.floor(x - rx), Math.floor(base - ry * 2), Math.ceil(x + rx) + 1, base + 1, (px, py) => {
    const v = (py + 0.5 - (base - ry)) / ry
    const u = (px + 0.5 - x) / (rx * (v < 0 ? 1 + v * 0.18 : 1))
    if (u * u + v * v > 1) return null
    const spot = p.noise(px * 1.6, py * 1.6, 2.2, seed) > 0.68 ? -0.7 : 0
    return tone(r, 0.75 - u * 0.35 - v * 0.4 + spot)
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

/** Nidada de reptil marino: huevos a medio enterrar en un corro de guijarros. */
export function seaNestArt(): HTMLCanvasElement {
  const p = new Painter(64, 34)
  p.begin()
  mound(p, 1, 63, 32, 11, SAND, 6)
  p.end({ ink: 0.5, shadow: 0.15 })
  for (let i = 0; i < 9; i++) ball(p, 12 + i * 5, 24 - Math.round(Math.sin((i / 8) * Math.PI) * 4), 3, 2.4, STONE, { end: { ink: 0.5, shadow: 0 } })
  egg(p, 22, 28, 5, 6.2, PINK, 4)
  egg(p, 42, 28, 5, 6.2, PINK, 8)
  egg(p, 32, 30, 5.6, 7, CREAM, 5)
  p.area(12, 26, 53, 32, (x, y) => (y < 28 + Math.pow((x - 32) / 20, 2) * -3 + p.noise(x, 1, 3, 2) * 1.6 ? null : tone(SAND, 0.45 - (y - 27) * 0.1)))
  for (const [x, r] of [[7, CORAL], [57, YEL]] as const) {
    bar(p, x, 31, x - 3, 21, 2.4, r)
    bar(p, x, 27, x + 4, 20, 2.2, r)
  }
  return p.canvas()
}

export function nestArt(): HTMLCanvasElement {
  const p = new Painter(64, 34)
  fern(p, 8, 28, -1)
  fern(p, 56, 28, 1)
  twigs(p, 32, 24, 26, 5, -0.55)
  p.area(12, 20, 52, 26, (x, y) => (Math.hypot((x - 32) / 20, (y - 22) / 3.4) > 1 ? null : tone(STRAW, -0.9)))
  egg(p, 21, 25, 5, 6.5, CREAM, 3)
  egg(p, 42, 25, 5, 6.5, CREAM, 9)
  egg(p, 31, 27, 5.6, 7.4, CREAM, 5)
  twigs(p, 32, 29, 28, 4, 0.1)
  // Una pluma caída delata a quien incuba.
  p.begin()
  for (let i = 0; i < 8; i++) p.rect(47 + i, 30 - Math.round(i * 0.5), 1, 2, tone(CORAL, 0.5 - i * 0.08))
  p.end({ ink: 0.45, shadow: 0 })
  return p.canvas()
}

/** Corona de ramas trenzadas. */
function twigs(p: Painter, cx: number, cy: number, rx: number, ry: number, l: number): void {
  p.begin()
  p.area(cx - rx, cy - ry, cx + rx + 1, cy + ry + 1, (x, y) => (Math.pow((x - cx) / rx, 2) + Math.pow((y - cy) / ry, 2) > 1 ? null : tone(STRAW, l - 0.35 + (p.noise(x, y, 3, 2) - 0.5) * 0.6)))
  for (let i = 0; i < 26; i++) {
    const a = (i * 2.4) % (Math.PI * 2)
    const x = cx + Math.cos(a) * rx * 0.86
    const y = cy + Math.sin(a) * ry * 0.7
    const s = i % 2 ? 1 : -1
    p.line(x - 5, y + s * 1.6, x + 5, y - s * 1.6, 1, tone(i % 3 ? STRAW : OAK, l + 0.25 + ((i * 5) % 7) * 0.07))
  }
  p.end({ ink: 0.5, shadow: 0.15 })
}

function fern(p: Painter, x: number, y: number, dir: 1 | -1): void {
  for (let k = 0; k < 4; k++) {
    const a = 0.5 + k * 0.34
    const n = 15 - k * 2
    for (let i = 0; i < n; i++) {
      const px = x + dir * Math.cos(a) * i * 0.8
      const py = y - Math.sin(a) * i * 1.2 + (i * i) / 34
      p.put(Math.round(px), Math.round(py), tone(LEAF, 0.35 - k * 0.15))
      if (i > 2) {
        const w = Math.max(1, Math.round((n - i) / 4))
        p.rect(Math.round(px) - w, Math.round(py) + 1, w * 2 + 1, 1, tone(LEAF, 0.05 - k * 0.12 + (i % 2) * 0.2))
      }
    }
  }
}

/** Cata de excavación: talud, cordel con banderines y lo que asoma (un cráneo o un nódulo de ámbar). */
export function digArt(amber: boolean): HTMLCanvasElement {
  const p = new Painter(74, 40)
  p.begin()
  mound(p, 1, 73, 38, 17, EARTH, amber ? 7 : 2)
  p.end({ ink: 0.6, shadow: 0.2 })
  // Corte limpio con sus estratos.
  p.begin()
  p.area(14, 23, 60, 38, (x, y) => {
    const u = (x - 37) / 22
    if (u * u + Math.pow((y - 38) / 14.5, 2) > 1) return null
    const s = Math.floor((y + Math.sin(x * 0.16) * 1.4) / 3)
    return tone(s % 3 === 0 ? SAND : s % 3 === 1 ? EARTH : MUDDY, -0.15 - Math.abs(u) * 0.3 + (bayer(x, y) - 0.5) * 0.2)
  })
  p.end({ ink: 0.45, shadow: 0 })
  if (amber) {
    ball(p, 37, 30, 9, 7.4, AMBER, { gloss: 1, end: { ink: 0.6, shadow: 0.2 } })
    p.area(30, 24, 45, 37, (x, y) => (Math.hypot((x - 38) / 6, (y - 31) / 4.6) < 1 ? tone(AMBER, 0.75 - Math.hypot(x - 35, y - 28) * 0.07) : null))
    // Un mosquito atrapado.
    p.rect(37, 31, 4, 1, tone(MUDDY, -0.7))
    p.rect(35, 30, 2, 2, tone(MUDDY, -0.7))
    p.line(38, 30, 41, 27, 1, tone(CREAM, 0.8))
    p.line(37, 30, 38, 27, 1, tone(CREAM, 0.6))
    for (const x of [36, 38, 40]) p.line(x, 32, x - 1, 34, 1, tone(MUDDY, -0.5))
    p.rect(32, 26, 3, 1, rgb('#fffbe0'))
    p.put(31, 27, rgb('#fffbe0'))
  } else {
    // Cráneo de terópodo de perfil, medio cuerpo fuera de la roca.
    p.begin()
    p.area(20, 23, 54, 37, (x, y) => {
      const u = (x - 20) / 33
      const t = 25 + Math.max(0, u - 0.62) * 13 + (u < 0.12 ? (0.12 - u) * 22 : 0)
      const b = 34 - Math.max(0, u - 0.5) * 4
      if (y < t || y > b) return null
      return tone(BONE, 0.75 - (y - t) * 0.09 - u * 0.1)
    })
    p.end({ ink: 0.6, shadow: 0.2 })
    for (const [x, y, rx, ry] of [[28, 28, 2.6, 2.2], [36, 29.5, 3.2, 2], [46, 30, 1.6, 1.1], [23, 31, 1.6, 2]] as const) p.area(Math.floor(x - rx), Math.floor(y - ry), Math.ceil(x + rx) + 1, Math.ceil(y + ry) + 1, (px, py) => (Math.hypot((px - x) / rx, (py - y) / ry) > 1 ? null : tone(MUDDY, -0.95)))
    for (let i = 0; i < 7; i++) p.rect(33 + i * 3, 33 - Math.round(i * 0.35), 1, i % 2 ? 2 : 3, tone(BONE, 0.9))
  }
  // Cordel, estacas y banderines de la cuadrícula.
  for (const x of [7, 66]) bar(p, x, 34, x, 14, 1.6, PINE)
  for (let x = 8; x < 66; x++) p.put(x, Math.round(16 + Math.sin(((x - 8) / 58) * Math.PI) * 3), tone(CREAM, 0.7))
  for (let i = 0; i < 6; i++) {
    const x = 13 + i * 9
    const y = Math.round(17 + Math.sin(((x - 8) / 58) * Math.PI) * 3)
    for (let k = 0; k < 4; k++) p.rect(x + (k >> 1), y + k, 4 - k, 1, tone([RED, YEL, WATER][i % 3] ?? RED, 0.5 - k * 0.15))
  }
  // Brocha y cincel sobre el talud.
  bar(p, 60, 35, 68, 32, 1.6, PINE)
  p.begin()
  p.rect(56, 34, 5, 3, tone(STRAW, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  return p.canvas()
}

function bubble(p: Painter, x: number, y: number, r: number): void {
  for (let py = Math.floor(y - r); py <= Math.ceil(y + r); py++) for (let px = Math.floor(x - r); px <= Math.ceil(x + r); px++) {
    const d = Math.hypot(px - x, py - y) / r
    if (d <= 1) p.put(px, py, d > 0.72 ? rgb('#e8fbff') : rgb('#7fd4ee'), d > 0.72 ? 1 : 0.45)
  }
  p.put(Math.round(x - r * 0.4), Math.round(y - r * 0.4), rgb('#ffffff'))
}

/** Rastro en el fondo del mar: surco de arena removida del que aún suben burbujas. */
export function seaTrackArt(): HTMLCanvasElement {
  const p = new Painter(62, 36)
  p.begin()
  mound(p, 2, 60, 34, 7, SAND, 5)
  p.end({ ink: 0.45, shadow: 0 })
  for (let i = 0; i < 5; i++) {
    const x = 11 + i * 9
    p.area(x - 4, 27, x + 5, 33, (px, py) => (Math.hypot((px - x) / 4, (py - 30.5) / 1.8) > 1 ? null : tone(SAND, py > 30 ? 0.2 : -0.85)))
  }
  for (const [x, y, r] of [[14, 24, 2.4], [19, 17, 1.8], [28, 22, 3.2], [33, 12, 2.2], [41, 19, 2.6], [46, 9, 1.8], [36, 5, 3], [52, 23, 1.8]] as const) bubble(p, x, y, r)
  return p.canvas()
}

/** Amonites en su bloque de roca, entre esponjas. */
export function ammoniteArt(): HTMLCanvasElement {
  const p = new Painter(66, 42)
  p.begin()
  mound(p, 1, 65, 40, 13, STONE, 9)
  p.end({ ink: 0.6, shadow: 0.2 })
  const cx = 32
  const cy = 21
  p.begin()
  p.area(cx - 18, cy - 18, cx + 19, cy + 18, (x, y) => {
    const dx = x + 0.5 - cx
    const dy = y + 0.5 - cy
    const d = Math.hypot(dx, dy)
    const a = (Math.atan2(dy, dx) + Math.PI * 2) % (Math.PI * 2)
    // Espiral: cada vuelta ensancha el tubo.
    const edge = 10.4 + (a / (Math.PI * 2)) * 6.6
    if (d > edge) return null
    let r1 = edge
    let turn = 0
    while (r1 > 1.4 && d < r1 * 0.6) {
      r1 *= 0.6
      turn++
    }
    const v = (d / r1 - 0.6) / 0.4
    const rib = turn > 1 ? 0 : Math.sin(a * (17 - turn * 5) + d * 0.35) > 0.35 ? 0.3 : -0.1
    return tone(NACRE, 0.35 + rib - (v < 0.16 && turn < 3 ? 1.1 : 0) + Math.sin(Math.max(0, v) * Math.PI) * 0.35 - (dx + dy) * 0.018)
  })
  p.end({ ink: 0.62, shadow: 0.2 })
  p.rect(cx - 6, cy - 11, 4, 1, rgb('#fffdf0'))
  for (const [x, h, r] of [[9, 11, CORAL], [14, 7, PINK], [55, 9, YEL], [59, 13, CORAL]] as const) {
    p.begin()
    p.area(x - 2, 38 - h, x + 3, 38, (px, py) => tone(r, 0.5 - (px - x) * 0.2 - (py - 38 + h) * 0.04))
    p.end({ ink: 0.5, shadow: 0 })
    p.rect(x - 1, 38 - h, 3, 1, tone(r, -0.8))
  }
  return p.canvas()
}

// ---------------------------------------------------------------- pistas del suelo

/** Pista del camino; `wet` = su versión del fondo del mar. */
export function clueArt(kind: ClueKind, wet: boolean): HTMLCanvasElement {
  const p = new Painter(36, 22)
  switch (kind) {
    case 'mud': {
      const r = wet ? SAND : MUDDY
      p.begin()
      p.area(1, 8, 35, 22, (x, y) => (Math.hypot((x - 18) / 16.5, (y - 15) / 6) > 1 ? null : tone(r, 0.3 - Math.hypot((x - 18) / 16.5, (y - 15) / 6) * 0.4 + (p.noise(x, y * 2, 4, 3) - 0.5) * 0.4)))
      p.end({ ink: 0.45, shadow: 0 })
      print(p, 14, 15, 18, r)
      if (!wet) p.rect(12, 16, 5, 1, tone(WATER, 0.8))
      break
    }
    case 'branch':
      if (wet) {
        // Rama de coral partida.
        bar(p, 3, 19, 17, 14, 3.4, CORAL)
        bar(p, 9, 17, 8, 9, 2.6, CORAL)
        bar(p, 14, 15, 17, 8, 2.4, CORAL)
        bar(p, 21, 17, 33, 19, 3, CORAL)
        bar(p, 27, 18, 31, 12, 2.4, CORAL)
        p.rect(17, 12, 2, 3, tone(CREAM, 0.8))
      } else {
        bar(p, 2, 20, 16, 14, 3, OAK)
        bar(p, 20, 16, 34, 20, 3, OAK)
        bar(p, 9, 17, 11, 9, 2, OAK)
        for (const [x, y] of [[17, 12], [18, 14], [19, 12], [17, 16]] as const) p.line(x, y, x + 1, y + 1, 1, tone(PINE, 0.9))
        for (const [x, y, l] of [[8, 7, 0.4], [13, 7, 0.1], [11, 4, 0.6], [31, 15, 0.3], [28, 14, 0]] as const) {
          p.begin()
          p.area(x - 3, y - 2, x + 4, y + 3, (px, py) => (Math.hypot((px - x) / 3.2, (py - y) / 1.9) > 1 ? null : tone(LEAF, l - (py - y) * 0.2)))
          p.end({ ink: 0.45, shadow: 0 })
        }
      }
      break
    case 'nest':
      if (wet) {
        // Corro de guijarros con cápsulas de huevo vacías.
        for (let i = 0; i < 9; i++) ball(p, 5 + i * 3.3, 18 - Math.round(Math.sin((i / 8) * Math.PI) * 4), 2.4, 2, STONE, { end: { ink: 0.5, shadow: 0 } })
        for (const x of [12, 19, 25]) egg(p, x, 19, 2.6, 3.4, PINK, x)
        for (let i = 0; i < 8; i++) ball(p, 7 + i * 3.2, 20, 2.4, 1.8, SAND, { end: { ink: 0.5, shadow: 0 } })
      } else {
        twigs(p, 18, 14, 15, 4, -0.5)
        p.area(8, 11, 28, 15, (x, y) => (Math.hypot((x - 18) / 10, (y - 13) / 2) > 1 ? null : tone(STRAW, -0.9)))
        // Cáscaras rotas.
        for (const [x, y] of [[14, 13], [21, 12]] as const) {
          p.begin()
          p.area(x - 3, y - 4, x + 4, y + 2, (px, py) => (Math.hypot((px - x) / 3.2, (py - y) / 3) > 1 || py < y - 1 + ((px & 1) ? 1 : 0) ? null : tone(CREAM, 0.7 - (px - x) * 0.12)))
          p.end({ ink: 0.5, shadow: 0 })
        }
        twigs(p, 18, 17, 16, 3, 0.1)
      }
      break
    case 'scale': {
      // Escama desprendida (en el mar, un diente entre conchas).
      if (wet) {
        p.begin()
        p.area(12, 5, 24, 20, (x, y) => (Math.abs(x - 18 + (y - 12) * 0.15) > (y - 4) * 0.34 ? null : tone(BONE, 0.7 - (x - 15) * 0.14)))
        p.end({ ink: 0.55, shadow: 0.2 })
        p.rect(13, 18, 10, 2, tone(EARTH, 0.1))
        for (const [x, r] of [[7, PINK], [29, YEL]] as const) {
          p.begin()
          p.area(x - 4, 15, x + 5, 21, (px, py) => (Math.hypot((px - x) / 4.2, (py - 20) / 5) > 1 ? null : tone(r, (px - x) % 2 === 0 ? 0.7 : 0.1)))
          p.end({ ink: 0.5, shadow: 0 })
        }
      } else {
        const k = ramp('#3fae7a', 1, '#123a4a', '#d8ffd0')
        for (const [x, y, rx, ry] of [[12, 15, 7, 5.4], [25, 17, 5.4, 4]] as const) {
          p.begin()
          p.area(x - 8, y - 6, x + 9, y + 6, (px, py) => {
            // Escudo de seis lados con quilla y anillos de crecimiento.
            const u = Math.abs(px - x) / rx
            const v = Math.abs(py - y) / ry
            const d = Math.max(v, u * 0.72 + v * 0.55)
            return d > 1 ? null : tone(k, (py < y ? 0.75 : 0.2) - d * 0.45 + (Math.floor(d * 4) % 2 ? -0.22 : 0) + (py === y ? 0.5 : 0))
          })
          p.end({ ink: 0.6, shadow: 0.2 })
          p.rect(x - 3, y - 3, 3, 1, rgb('#f2fff0'))
        }
      }
      break
    }
  }
  return p.canvas()
}

// ---------------------------------------------------------------- iconos

/** Pico y martillo cruzados sobre una placa (Excavación Relámpago). */
export function digSign(): HTMLCanvasElement {
  const p = new Painter(26, 26)
  ball(p, 13, 13, 11.4, 11.4, OAK, { base: 25, end: { ink: 0.6, shadow: 0.2 } })
  p.area(3, 3, 24, 24, (x, y) => (Math.hypot(x - 13, y - 13) < 9 ? tone(CREAM, 0.6 - (x + y - 26) * 0.02) : null))
  bar(p, 7, 20, 17, 8, 2, PINE)
  bar(p, 19, 20, 9, 8, 2, PINE)
  p.begin()
  p.area(11, 4, 23, 13, (x, y) => (Math.abs(Math.hypot(x - 12, y - 15) - 9) < 1.3 && x > 11 ? tone(STEEL, 0.6 - (y - 4) * 0.08) : null))
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.area(5, 5, 13, 10, (x, y) => (Math.abs(x - 9 + (y - 7) * 0.9) < 3.4 ? tone(STEEL, 0.5 - (y - 5) * 0.14) : null))
  p.end({ ink: 0.55, shadow: 0 })
  return p.canvas()
}

/** Pantalla redonda del radar de rarezas. */
export function radarArt(): HTMLCanvasElement {
  const p = new Painter(28, 28)
  const green = ramp('#1f8a5a', 1, '#04241f', '#a8ffd0')
  p.area(0, 0, 28, 28, (x, y) => {
    const d = Math.hypot(x - 13.5, y - 13.5)
    if (d > 13.4) return null
    if (d > 11.8) return tone(STEEL, 0.6 - (x + y - 27) * 0.03)
    const ring = Math.abs(d - 4) < 0.5 || Math.abs(d - 8) < 0.5 || Math.abs(x - 13.5) < 0.6 || Math.abs(y - 13.5) < 0.6
    return tone(green, (ring ? 0.1 : -0.75) + (1 - d / 12) * 0.25)
  })
  for (let i = 0; i < 12; i++) p.put(Math.round(13.5 + Math.cos((i * Math.PI) / 6) * 10.6), Math.round(13.5 + Math.sin((i * Math.PI) / 6) * 10.6), tone(green, 0.7))
  return p.canvas()
}

interface Glyph {
  readonly rows: readonly string[]
  readonly ink: Readonly<Record<string, string>>
}
const GLYPH: Readonly<Record<VisitorProfile, Glyph>> = {
  family: { rows: ['.aa.aa.', 'abbabba', 'abcbbba', 'abbbbba', '.abbba.', '..aba..', '...a...'], ink: { a: '#9a1f3a', b: '#f2486a', c: '#ffd0da' } },
  photographer: { rows: ['..aaa..', 'aaaaaaa', 'abccbca', 'abcdcba', 'abccbba', 'aaaaaaa'], ink: { a: '#2a2c44', b: '#5a6480', c: '#8fd8f4', d: '#ffffff' } },
  scientist: { rows: ['..aaa..', '...b...', '..aba..', '..aba..', '.accca.', 'acccdca', 'aaaaaaa'], ink: { a: '#2a4a5a', b: '#d8f4ff', c: '#3fc89a', d: '#d8ffe8' } },
  vip: { rows: ['...a...', '..aba..', 'aabcbaa', 'abccbba', '.abbba.', '.abaaba', '.a...a.'], ink: { a: '#8a4a10', b: '#ffc02a', c: '#fff4b8' } },
}

/** Lo que siente cada animal: sed, cariño, canto, tensión o sueño. */
const MOOD: Readonly<Record<Exclude<BubbleId, 'none'>, Glyph>> = {
  drop: { rows: ['...a...', '..aba..', '..aba..', '.abbba.', '.acbba.', '.abbba.', '..aaa..'], ink: { a: '#1c4a9a', b: '#46a4f4', c: '#e4f8ff' } },
  heart: GLYPH.family,
  note: { rows: ['..aaaa.', '..abba.', '..a..a.', '..a..a.', '.aa.aa.', 'aba.ba.', 'aa..aa.'], ink: { a: '#5a2a9a', b: '#a070f0' } },
  bolt: { rows: ['...aaa.', '..aba..', '.abaa..', 'abbbba.', '.aaba..', '..aba..', '..aa...'], ink: { a: '#a85a08', b: '#ffce3a' } },
  ...SOCIAL_GLYPH,
  zzz: { rows: ['aaaa...', '..a....', '.a.....', 'aaaabbb', '.....b.', '....b..', '....bbb'], ink: { a: '#2a4a8a', b: '#7a9ad8' } },
}

/** Bocadillo con lo que piensa cada visitante: corazón, cámara, matraz o estrella. */
export const reactionArt = (kind: VisitorProfile): HTMLCanvasElement => balloon(GLYPH[kind])
/** (19) Bocadillo de estado sobre la cabeza de un animal del Parque. */
export const moodArt = (kind: Exclude<BubbleId, 'none'>): HTMLCanvasElement => balloon(MOOD[kind])

/** (L4·65) Bocadillo de los Inspectores mientras anotan: la marca verde de «revisado». */
export const inspectNote = (): HTMLCanvasElement => balloon({ rows: ['.....aa', '....aba', 'aa.aba.', 'abaaba.', 'abbba..', '.aba...', '..a....'], ink: { a: '#12543c', b: '#3fd08a' } })

/** (L5·42) Bocadillo del guía mientras explica: una huella de tres dedos. */
export const guideNote = (): HTMLCanvasElement => balloon({ rows: ['a..a..a', 'ab.b.ba', '.abbba.', '.abbba.', '..aba..', '..aba..', '...a...'], ink: { a: '#7a3f12', b: '#f0a53a' } })

const HEALTH = ramp('#35a878', 1, '#12443e', '#c8ffdc')
/** (L4·63) Banderín de recinto vacunado, en cuatro fases del viento: cruz blanca sobre verde. */
export function pennantArt(): HTMLCanvasElement {
  const W = 20
  const H = 30
  const p = new Painter(W * 4, H)
  for (let f = 0; f < 4; f++) {
    const o = f * W
    p.begin()
    p.rect(o + 2, 1, 2, H - 1, tone(STEEL, 0.4))
    p.rect(o + 2, 0, 2, 2, tone(AMBER, 0.7))
    p.end({ ink: 0.55, shadow: 0.15 })
    p.begin()
    for (let i = 0; i < 14; i++) {
      const wave = Math.round(Math.sin(i * 0.5 - (f * Math.PI) / 2) * Math.min(1.4, i * 0.16))
      const h = i > 10 ? 11 - (i - 10) * 2 : 11
      for (let j = 0; j < h; j++) {
        const y = 3 + wave + j + (11 - h) / 2
        const cross = (Math.abs(i - 6) < 1.5 && j > 1 && j < 9) || (Math.abs(j - 5) < 1.5 && i > 2 && i < 10)
        p.put(o + 4 + i, y, cross ? tone(CREAM, 0.95) : tone(HEALTH, 0.35 - Math.cos(i * 0.5 - (f * Math.PI) / 2) * 0.3 - j * 0.03))
      }
    }
    p.end({ ink: 0.55, shadow: 0 })
  }
  return p.canvas()
}

const FIESTA = ramp('#f2a72e', 1, '#9a4a1c', '#fff0b0')
/** (L5·34) Banderín de aniversario, en cuatro fases del viento: dorado, con un huevo moteado y dos cintas en la punta del mástil. */
export function feastArt(): HTMLCanvasElement {
  const W = 26
  const H = 36
  const p = new Painter(W * 4, H)
  for (let f = 0; f < 4; f++) {
    const o = f * W
    const turn = (f * Math.PI) / 2
    p.begin()
    p.rect(o + 5, 3, 2, H - 3, tone(STEEL, 0.4))
    p.rect(o + 4, 1, 4, 3, tone(AMBER, 0.7))
    p.end({ ink: 0.55, shadow: 0.15 })
    // Cintas: caen por detrás del mástil y ondean al otro lado.
    for (const [k, c] of [[0, '#f2729a'], [1, '#4cc4b4']] as const) {
      for (let j = 0; j < 12; j++) p.put(o + 4 - Math.round(j * 0.22 + Math.sin(j * 0.6 - turn + k * 2) * 1.1), 4 + j + k * 2, rgb(c))
    }
    p.begin()
    for (let i = 0; i < 18; i++) {
      const wave = Math.round(Math.sin(i * 0.45 - turn) * Math.min(1.5, i * 0.14))
      // Cola de golondrina.
      const cut = i > 12 ? i - 12 : 0
      for (let j = 0; j < 14; j++) {
        if (cut > 0 && Math.abs(j - 6.5) < cut) continue
        const u = (i - 6.4) / 3.4
        const v = (j - 6.9) / (j < 7 ? 5 : 4.2)
        const egg = u * u + v * v < 1
        const spot = egg && ((i === 5 && j === 5) || (i === 8 && j === 7) || (i === 6 && j === 9))
        const hem = j === 0 || j === 13
        const lit = 0.35 - Math.cos(i * 0.45 - turn) * 0.3 - j * 0.025
        p.put(o + 7 + i, 4 + wave + j, spot ? rgb('#e0607e') : egg ? tone(CREAM, 0.95 - Math.max(0, u) * 0.4) : hem ? rgb('#c2415c') : tone(FIESTA, lit))
      }
    }
    p.end({ ink: 0.55, shadow: 0 })
  }
  return p.canvas()
}

function balloon(g: Glyph): HTMLCanvasElement {
  if (g.rows.length === 12) return wideBalloon(g)
  const p = new Painter(17, 18)
  p.begin()
  p.area(1, 1, 16, 14, (x, y) => (Math.pow(Math.abs((x - 8) / 7.4), 3.4) + Math.pow(Math.abs((y - 7) / 6.4), 3.4) > 1 ? null : tone(CREAM, 0.95 - Math.max(0, y - 9) * 0.12)))
  for (let i = 0; i < 3; i++) p.rect(7 + (i >> 1), 13 + i, 3 - i, 1, tone(CREAM, 0.7))
  p.end({ ink: 0.62, shadow: 0 })
  g.rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const c = g.ink[r[x] ?? '.']
      if (c) p.put(5 + x, 4 + y - (g.rows.length > 6 ? 0 : -1), rgb(c))
    }
  })
  return p.canvas()
}

/** Bocadillo mayor, para los dibujos de 12×12. */
function wideBalloon(g: Glyph): HTMLCanvasElement {
  const p = new Painter(23, 24)
  p.begin()
  p.area(1, 1, 22, 20, (x, y) => (Math.pow(Math.abs((x - 11) / 10.4), 3.6) + Math.pow(Math.abs((y - 10) / 9.4), 3.6) > 1 ? null : tone(CREAM, 0.95 - Math.max(0, y - 13) * 0.09)))
  for (let i = 0; i < 4; i++) p.rect(9 + (i >> 1), 19 + i, 4 - i, 1, tone(CREAM, 0.7))
  p.end({ ink: 0.62, shadow: 0 })
  g.rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const c = g.ink[r[x] ?? '.']
      if (c) p.put(5 + x, 4 + y, rgb(c))
    }
  })
  return p.canvas()
}

/** (L2·21) Destello de la ventana curiosa: estrella de cuatro puntas con su halo. */
export function curiousGlint(): HTMLCanvasElement {
  const p = new Painter(17, 17)
  const c = 8
  for (let y = 0; y < 17; y++) for (let x = 0; x < 17; x++) {
    const dx = Math.abs(x - c)
    const dy = Math.abs(y - c)
    const star = dx * dy * 1.6 + (dx + dy) * 0.62
    if (star < 2.2) p.put(x, y, rgb('#ffffff'))
    else if (star < 5.2) p.put(x, y, rgb('#a8ffdc'))
    else if (Math.hypot(dx, dy) < 6.4 && bayer(x, y) > 0.45) p.put(x, y, rgb('#34d399'), 0.55)
  }
  return p.canvas()
}

/** Celda de una mariposa ambiental y número de fases del aleteo (abierta, a medias, cerrada). */
export const FLY = 9
const WINGS: readonly (readonly string[])[] = [
  ['kkk...kkk', 'kcckokcck', 'kcwcocwck', '.kccoccK.', '.kwcocwk.', '..kk.kk..'],
  ['.kk...kk.', '.kckokck.', '.kwcocwk.', '..kcock..', '..kwowk..', '...k.k...'],
  ['...kk....', '...kck...', '...kcwo..', '...kcco..', '....kwo..', '.....k...'],
]

/** Tres fases de aleteo de una mariposa de unos 12 cm de envergadura, y la cuarta celda es una luciérnaga encendida. */
export function flyStrip(wing: string, spot: string): HTMLCanvasElement {
  const p = new Painter(FLY * 4, FLY)
  const ink: Readonly<Record<string, string>> = { k: '#2a2036', K: '#2a2036', o: '#2a2036', c: wing, w: spot }
  WINGS.forEach((rows, f) => rows.forEach((r, y) => {
    for (let x = 0; x < r.length; x++) {
      const c = ink[r[x] ?? '.']
      if (c) p.put(f * FLY + x, y + 1, rgb(c))
    }
  }))
  p.glow(FLY * 3 + 4, 4, 4, 4, rgb('#d8ff7a'), 0.7)
  p.put(FLY * 3 + 4, 4, rgb('#fbffd8'))
  return p.canvas()
}

/** Señal de incidente del recinto: triángulo luminoso con garra; `big` = el latido. */
export function warningSign(big: boolean): HTMLCanvasElement {
  const p = new Painter(32, 28)
  const s = big ? 14 : 12.5
  p.begin()
  p.area(0, 0, 32, 28, (x, y) => {
    const v = y - (15 - s)
    const half = v * 0.62
    if (v < 1 || y > 15 + s * 0.72 || Math.abs(x - 15.5) > half) return null
    const edge = Math.min(half - Math.abs(x - 15.5), 15 + s * 0.72 - y)
    return edge < 1.6 ? tone(CREAM, 0.9) : tone(AMBER, 0.65 - (y - 8) * 0.03)
  })
  p.end({ ink: 0.66, shadow: 0.2 })
  p.rect(14, 9, 3, 8, tone(DARK_STEEL, -0.7))
  p.rect(14, 19, 3, 3, tone(DARK_STEEL, -0.7))
  p.put(14, 9, tone(GLASS, 0.2))
  return p.canvas()
}
