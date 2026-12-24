import { AMBER, awning, bar, cable, DARK_STEEL, LIT, OAK, PINE, poly, post, WHITE } from '../art/build'
import { limb } from '../art/nature'
import { clamp, ramp, tone, type Painter, type Ramp } from '../art/Painter'
import {  } from '../Crest'
import { motion } from '../Motion'
import { BARK, BULB, CREAM, RED, TEAL,  } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'

/**
 * Lo de tela del campamento, en segundo término (21 px por metro): las tiendas, la leña y el tendedero. Lo de delante,
 * a 35 px por metro, está en `campArt.ts`.
 */
const TRIM = ramp('#6c4630', 1, '#24121e', '#e8b88a')
const SAILCLOTH = ramp('#e8d8b4', 0.9, '#7a6478', '#fffcec')
const KHAKI = ramp('#b9b06c', 0.95, '#3c3a48', '#fbf8cc')
const PEBBLE = ramp('#9a9288', 1, '#30304c', '#fff4e0')

/** Farol colgado de una cadena: pantalla de cristal que se enciende al caer la tarde. */
function lantern(p: Painter, x: number, y: number, on: boolean, s: number): void {
  p.rect(x, y - 4, 1, 4, tone(DARK_STEEL, -0.2))
  p.begin()
  p.rect(x - 2, y, 5, 1, tone(DARK_STEEL, 0.4))
  p.rect(x - 1, y + 1, 3, 4, on ? BULB : tone(AMBER, 0.2))
  p.rect(x - 2, y + 5, 5, 1, tone(DARK_STEEL, 0))
  p.end({ ink: 0.5, shadow: 0 })
  if (on) p.life.push(motion('glow', x, y + 3, 46, 40, '#ffc460', { s, z: 0 }))
}

/** Pila de leña cortada: `rows` hiladas de troncos de radio `r`. */
export function woodpile(p: Painter, x0: number, x1: number, base: number, rows: number, r: number, seed: number): void {
  for (let k = 0; k < rows; k++) for (let x = x0 + r + (k % 2) * r, i = 0; x <= x1 - r; x += r * 2, i++) {
    const s = hash(i, k, seed)
    p.begin()
    p.area(x - r, base - r * (2 + k * 1.8), x + r + 1, base - r * k * 1.8 + 1, (px, py) => {
      const d = Math.hypot(px - x, py - (base - r - k * r * 1.8)) / (r - 0.1)
      if (d > 1) return null
      return d > 0.78 ? tone(BARK, 0.1 - (py - base + r) * 0.05) : tone(PINE, 0.5 + (s - 0.5) * 0.4 - (Math.round(d * r) % 2) * 0.28)
    })
    p.end({ ink: 0.5, shadow: 0.2 })
  }
}

/** Tienda de campaña grande de lona (3,8 m): frente abierto, toldo, vientos y catre dentro. */
export function wallTent(p: Painter, x: number, B: number, on: boolean, seed: number, r: Ramp = seed % 2 ? SAILCLOTH : KHAKI): void {
  const w = 84
  const h = 62
  const eave = B - 34
  for (const s of [-1, 1] as const) {
    cable(p, x + (s * w) / 2, eave, x + s * (w / 2 + 16), B + 1, 0, tone(PINE, 0.3))
    p.rect(x + s * (w / 2 + 16), B - 2, 2, 4, tone(OAK, 0))
  }
  // Costado que se aleja y cumbrera.
  poly(p, [[x, B - h], [x + 34, B - h - 4], [x + w / 2 + 26, eave - 3], [x + w / 2, eave]], (px, y) => tone(r, 0.5 - (y - B + h) * 0.012 + p.relief(px, y, 12, seed) * 0.7), {})
  poly(p, [[x + w / 2, eave], [x + w / 2 + 26, eave - 3], [x + w / 2 + 26, B - 4], [x + w / 2, B]], (px, y) => tone(r, -0.45 + p.relief(px, y, 10, seed + 3) * 0.6))
  // Frente con la puerta recogida.
  poly(p, [[x, B - h], [x + w / 2, eave], [x + w / 2, B], [x - w / 2, B], [x - w / 2, eave]], (px, y) => {
    const dx = Math.abs(px - x)
    const gap = clamp((y - B + h - 12) * 0.42, 0, 15)
    if (y > B - h + 12 && dx < gap) return on ? tone(LIT, 0.45 - (y - B + h) * 0.012 - (dx / 15) * 0.2) : tone(r, -0.95)
    if (dx < gap + 3.4 && y > B - h + 12) return tone(r, px < x ? 0.65 : 0.1)
    return tone(r, 0.25 - ((px - x) / w) * 0.5 + p.relief(px, y, 11, seed + 5) * 0.8 - (Math.abs(dx - 28) < 0.7 ? 0.3 : 0))
  })
  // Lo que se ve dentro: catre, manta y un baúl.
  p.rect(x - 10, B - 11, 20, 3, tone(seed % 2 ? RED : TEAL, on ? 0.2 : -0.45))
  p.rect(x - 10, B - 8, 20, 1, tone(OAK, -0.6))
  for (const dx of [-9, 8]) p.rect(x + dx, B - 8, 1, 7, tone(OAK, -0.4))
  p.rect(x - 9, B - 14, 6, 3, tone(WHITE, on ? 0.4 : -0.3))
  bar(p, x, B - h - 5, x, B - h + 12, 2, OAK)
  awning(p, x - 19, x + 19, eave - 4, 8, seed % 2 ? TEAL : RED, CREAM, { stripe: 6, flare: 3 })
  for (const s of [-1, 1] as const) post(p, x + s * 20, eave + 6, B + 2, 2, OAK, { kind: 'wood' })
  if (on) {
    p.life.push(motion('glow', x, B - 20, 70, 58, '#ffbe58', { s: seed % 6, z: 0 }))
    lantern(p, x + 14, eave + 11, on, seed + 2)
  }
}

/** Postes y cuerda del tendedero; la ropa va aparte, que se mece. */
export function clothesPosts(p: Painter, x0: number, x1: number, B: number): void {
  for (const x of [x0, x1]) {
    limb(p, [[x, B], [x, B - 44]], 4, 3, BARK, x)
    bar(p, x - 6, B - 42, x + 6, B - 42, 2, OAK)
  }
  cable(p, x0, B - 42, x1, B - 42, 3, tone(ramp('#d8bd84'), 0.2))
}

/** Ropa tendida: camisas, calcetines y una toalla. */
export function laundry(p: Painter, x0: number, B: number): void {
  const y = B - 39
  const shirt = (x: number, r: Ramp): void => {
    p.begin()
    p.area(x - 9, y, x + 10, y + 19, (px, py) => {
      const u = Math.abs(px - x)
      const v = py - y
      if (v < 6 ? u > 9 - Math.max(0, v - 3) : u > 5) return null
      if (v < 2 && u < 2) return null
      return tone(r, 0.3 - (px - x) * 0.05 + p.relief(px, py, 6, x) * 0.8 - (u < 0.6 ? 0.3 : 0))
    })
    p.end({ ink: 0.55, shadow: 0 })
  }
  shirt(x0 + 14, TEAL)
  shirt(x0 + 37, SAILCLOTH)
  for (const dx of [51, 57]) {
    p.begin()
    p.rect(x0 + dx, y + 1, 3, 9, tone(RED, 0.2))
    p.rect(x0 + dx, y + 9, 5, 3, tone(CREAM, 0.3))
    p.end({ ink: 0.55, shadow: 0 })
  }
  p.begin()
  p.area(x0 + 65, y + 1, x0 + 81, y + 23, (px, py) => tone(Math.floor((py - y) / 4) % 3 === 1 ? CREAM : AMBER, 0.25 - (px - x0 - 65) * 0.02 + p.relief(px, py, 7, 3) * 0.6))
  p.end({ ink: 0.55, shadow: 0 })
}

export { SAILCLOTH, TRIM, KHAKI, PEBBLE }
