import { MINE, RAIL } from '../../game/config'
import type { PlayableBiomeId } from '../../game/world/biomes'
import type { VaultPrize } from '../../game/world/Depths'
import { parting } from '../../game/world/RailLine'
import type { SpeciesId } from '../../game/speciesCatalog'
import { AMBER, ball, bar, barrel, cable, crate, LIT, OAK, PINE, poly, post, RUST, STEEL, WHITE } from '../art/build'
import { crystals, hanging } from '../art/geo'
import { limb, mass, rock, water } from '../art/nature'
import { clamp, hex, mix, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { BONE, DARK, lantern, MATS, ribs, skull } from '../destinations/kit'
import { Stage, type LiveDestination } from '../destinations/Stage'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'

/**
 * (Lista 5 · 11–19) Lo que la mina guarda: la vía doble con su cable, la bóveda sellada, los lagos con pasarela, las raíces
 * fosilizadas y el puesto de relevo. Todo a la escala del equipo (35 px por metro) y horneado una sola vez.
 */
const T = MINE.tile
/** Alto de una galería (px). */
const TALL = MINE.tall * T
const WOOD = ramp('#9a6c42', 1, '#2a1826', '#ffe6b8')
const IRON = ramp('#5d6674', 1, '#141626', '#e8f0ff')
const CANVAS = ramp('#d8b77a', 0.95, '#5a3a3a', '#fff4d8')
const STOVE = ramp('#343848', 1, '#0a0a14', '#a8b4cc')
const TEAL = ramp('#2f8f96', 1, '#0c2c40', '#e0fff8')

function bake(w: number, h: number, paint: (p: Painter) => void): HTMLCanvasElement {
  const p = new Painter(w, h)
  paint(p)
  return p.canvas()
}

// ---------------------------------------------------------------- (11) vía de cable

/** Vía de detrás en el apartadero: se separa de la principal y vuelve. Mide lo que el apartadero. */
export const SIDING_H = 20
export function sidingArt(): HTMLCanvasElement {
  return bake(RAIL.siding, SIDING_H, (p) => {
    const w = RAIL.siding
    const off = (x: number): number => Math.round(parting(x - w / 2) * RAIL.part)
    for (let x = 6; x < w - 8; x += 15) {
      const y = SIDING_H - 7 - off(x + 4)
      if (off(x + 4) === 0) continue
      p.begin()
      p.rect(x, y, 9, 5, tone(OAK, -0.2))
      p.rect(x, y, 9, 1, tone(OAK, 0.3))
      p.end({ ink: 0.55, shadow: 0 })
    }
    for (let x = 0; x < w; x++) {
      const o = off(x)
      if (o === 0) continue
      for (const y of [1, 6] as const) {
        p.put(x, SIDING_H - 9 + y - o, tone(STEEL, y === 1 ? 0.3 : 0.8))
        p.put(x, SIDING_H - 8 + y - o, tone(STEEL, -0.7))
      }
    }
    // Palancas de las agujas, una a cada punta, con su disco ámbar.
    for (const x of [9, w - 10] as const) {
      bar(p, x, SIDING_H - 8, x + (x < w / 2 ? -3 : 3), SIDING_H - 17, 2, IRON)
      ball(p, x + (x < w / 2 ? -3 : 3), SIDING_H - 17, 2.4, 2.4, AMBER)
    }
  })
}

/** Torno del montacargas (con motor) y polea del tajo, por donde pasa el cable. El tambor gira aparte. */
export const WINCH_W = 34
export const WINCH_H = 26
export function winchArt(tail: boolean): HTMLCanvasElement {
  return bake(WINCH_W, WINCH_H, (p) => {
    const b = WINCH_H - 2
    const c = WINCH_W / 2
    if (tail) {
      crate(p, c, b, 18, 7, OAK, 4)
      for (const s of [-1, 1] as const) bar(p, c + s * 6, b - 6, c, b - 14, 2, IRON)
      return
    }
    p.begin()
    p.area(2, b - 4, WINCH_W - 2, b, (x, y) => tone(IRON, y === b - 4 ? 0.8 : -0.2 - (x % 7 === 0 ? 0.4 : 0)))
    p.end({ ink: 0.6, shadow: 0.2 })
    for (const s of [-1, 1] as const) poly(p, [[c + s * 2 - 7, b - 3], [c + s * 2 + 7, b - 3], [c + s * 2, b - 16]], IRON)
    // Motor con sus aletas y el piloto encendido.
    p.begin()
    p.area(c + 6, b - 13, WINCH_W - 1, b - 3, (x, y) => tone(RUST, y === b - 13 ? 0.8 : x % 3 === 0 ? -0.55 : 0.25 - (y - b + 13) * 0.05))
    p.end({ ink: 0.6, shadow: 0.2 })
    p.rect(c + 8, b - 15, 3, 2, tone(LIT, 1))
  })
}

// ---------------------------------------------------------------- (12) bóveda

export const VAULT_H = TALL + 14
const BASALT = ramp('#4a4e66', 1, '#0e0c1c', '#d8e0f6')
const SEAM = [rgb('#1d3a52'), rgb('#2f8fae'), rgb('#7fe6ff'), rgb('#eafcff')] as const
export const SEAM_GLOW = '#5fd6ff'

/**
 * La losa: un muro de columnas de basalto que no pega con la roca de alrededor. Por las juntas se escapa luz; con cada
 * tanda de golpes (`wear` 0–3) saltan trozos y se escapa más. `w` = ancho (px); el suelo queda en `TALL`.
 */
export function sealArt(w: number, wear: number, biome: PlayableBiomeId, seed: number): HTMLCanvasElement {
  const m = MATS[biome]
  return bake(w, VAULT_H, (p) => {
    const c = w / 2
    const edge = (y: number): number => 5 + 6 * Math.pow(1 - y / TALL, 2) + (p.noise(3, y, 7, seed) - 0.5) * 7
    // El hueco, en penumbra, con la luz al fondo.
    p.area(0, 0, w, TALL, (x, y) => {
      const e = Math.min(x - edge(y), w - edge(y + 90) - x)
      return e < 0 ? null : mix(rgb('#0c0a16'), SEAM[1], clamp(1 - Math.hypot((x - c) / (w * 0.42), (y - 40) / 40), 0, 1) * (0.35 + wear * 0.16))
    })
    const cw = 11
    const n = Math.floor((w - 12) / cw)
    const x0 = Math.round(c - (n * cw) / 2)
    p.begin()
    for (let i = 0; i < n; i++) {
      const mid = 1 - Math.abs((i + 0.5) / n - 0.5) * 2
      const left = x0 + i * cw
      const crown = Math.round(2 + (1 - mid) * 8 + hash(i, seed) * 5)
      // Las del centro son las primeras en ceder.
      const weak = mid * 1.2 + hash(i, seed + 3) * 0.6 - 0.75
      const lost = clamp((wear / 3) * 1.15 - 0.35 + weak, 0, 1) * 34 * (wear > 0 ? 1 : 0)
      const foot = hash(i, seed + 5) < 0.5
      const from = crown + (foot ? 0 : lost)
      const to = TALL - (foot ? lost : 0)
      const joint = 13 + Math.floor(hash(i, seed + 4) * 8)
      const jut = Math.round((hash(i, seed + 7) - 0.4) * 4)
      for (let y = Math.round(from); y < to; y++) for (let k = 0; k < cw - 1; k++) {
        const ragged = (hash(k, i, seed + 9) - 0.5) * 6
        if (lost > 0 && (foot ? y > to - 3 + ragged : y < from + 3 + ragged)) continue
        const e = Math.min(left + k - edge(y), w - edge(y + 90) - left - k)
        if (e < 0) continue
        // Tres caras del prisma, y la tapa clara en las juntas horizontales.
        let l = (k < 3 ? 0.5 : k < 7 ? 0.05 : -0.5) + jut * 0.05
        const j = (y + i * 5 + jut) % joint
        if (j === 0) l -= 0.6
        else if (j === 1) l += 0.35
        l += (p.noise(left + k, y, 5, seed + i) - 0.5) * 0.5 - (y / TALL) * 0.2
        p.put(left + k, y, tone(BASALT, l))
      }
    }
    p.end({ ink: 0.55, shadow: 0.3 })
    // Juntas con luz: más viva hacia el centro y según se va abriendo.
    for (let i = 1; i < n; i++) {
      const mid = 1 - Math.abs(i / n - 0.5) * 2
      const x = x0 + i * cw - 1
      for (let y = 8; y < TALL; y++) {
        const k = p.noise(x * 3, y, 9, seed + 20) * 0.7 + mid * 0.65 - Math.abs(y - 42) / 90 + wear * 0.13
        const hue = k > 1.05 ? SEAM[3] : k > 0.82 ? SEAM[2] : k > 0.58 ? SEAM[1] : SEAM[0]
        if (Math.min(x - edge(y), w - edge(y + 90) - x) > 2) p.put(x, y, hue, k > 0.4 ? 1 : 0.8)
      }
    }
    // Grietas de los mazazos.
    for (let q = 0; q < wear * 4; q++) {
      let a = hash(q, seed, 31) * Math.PI * 2
      let x = c + (hash(q, seed, 32) - 0.5) * w * 0.45
      let y = 34 + (hash(q, seed, 33) - 0.5) * 34
      for (let k = 0; k < 13 + wear * 5; k++) {
        a += (hash(k, q, 34 + seed) - 0.5) * 1.1
        x += Math.cos(a)
        y += Math.sin(a) * 0.8
        if (y > 4 && y < TALL - 3 && x > 12 && x < w - 12) p.put(x, y, k % 5 < 2 ? SEAM[2] : rgb('#0a0812'))
      }
    }
    jambs(p, w, m.rock, edge, seed)
    // Cascotes al pie, cada vez más.
    for (let q = 0; q < 2 + wear * 4; q++) {
      const s = 3 + hash(q, seed, 41) * 5
      rock(p, 14 + hash(q, seed, 42) * (w - 28), TALL + 3 + hash(q, seed, 43) * 7, s, s * 0.9, BASALT, seed + q)
    }
  })
}

/** El labio de roca de alrededor, para que lo de dentro parezca metido en la pared. */
function jambs(p: Painter, w: number, r: Ramp, edge: (y: number) => number, seed: number): void {
  p.begin()
  for (let y = 0; y < TALL; y++) {
    for (const s of [-1, 1] as const) {
      const e = s < 0 ? edge(y) : w - edge(y + 90)
      for (let k = 0; k < 5; k++) {
        const x = e - s * (k - 1) * -1
        if (k < 1 + p.noise(s * 9, y, 4, seed + 60) * 5) p.put(x, y, tone(r, (s < 0 ? -0.1 : -0.45) - k * 0.14 + (p.noise(x, y, 3, seed) - 0.5) * 0.6))
      }
    }
  }
  p.end({ ink: 0.4, shadow: 0.35 })
}

const RESIN = ramp('#e89018', 1, '#6a2408', '#fff2b8')
const GEMS: readonly Ramp[] = [ramp('#9a62e8', 1, '#2a1060', '#f8e6ff'), ramp('#16c062', 1, '#063c3a', '#dcffe4'), ramp('#f2b81e', 1.05, '#6a3010', '#fffce0'), ramp('#5fb6f0', 1, '#143a7a', '#f0fdff'), ramp('#ea6a8c', 1, '#5a1440', '#fff0f0')]

/** La cámara abierta: columnas partidas a los lados y, dentro, lo que llevaba millones de años sin ver la luz. */
export function chamberArt(w: number, prize: VaultPrize, biome: PlayableBiomeId, seed: number): LiveDestination {
  const wet = biome === 'coral_lagoon'
  const p = new Stage(w, wet, VAULT_H, TALL - 1)
  const m = MATS[biome]
  const c = w / 2
  const b = TALL
  const tint = prize === 'amber' ? '#ffb43c' : prize === 'bones' ? '#bfe0ff' : '#c89cff'
  const deep = rgb('#0d0a18')
  const lit = mix(deep, rgb(tint), 0.42)
  const edge = (y: number): number => 5 + 6 * Math.pow(1 - y / TALL, 2) + (p.noise(3, y, 7, seed) - 0.5) * 7
  // Pared del fondo en facetas, con la luz en el centro.
  p.area(0, 0, w, b, (x, y) => {
    if (Math.min(x - edge(y), w - edge(y + 90) - x) < 0) return null
    const k = clamp(1 - Math.hypot((x - c) / (w * 0.5), (y - 44) / 50), 0, 1)
    const f = p.noise(x + p.noise(x, y, 9, seed) * 14, y, 11, seed + 5)
    return mix(mix(deep, lit, k * 1.05), rgb(tint), Math.max(0, f - 0.62) * k * 1.3)
  })
  hanging(p, 16, w - 16, () => 0, 15, BASALT, seed, 9, { ink: 0.5, shadow: 0.2 })
  mass(p, 11, w - 11, (x) => b - 5 - 5 * Math.sin(((x - 11) / (w - 22)) * Math.PI) - (p.noise(x, 0, 8, seed) - 0.5) * 3, b + 1, ramp('#55506c', 1, '#141022', '#dcd8f4'), { relief: 5, seed })
  if (prize === 'bones') {
    // Un costillar de lado y el cráneo delante, enteros.
    ribs(p, c - 44, b - 6, 34, 7)
    for (let k = 0; k < 9; k++) ball(p, c - 47 + k * 9, b - 40 + Math.abs(k - 3) * 1.4, 4, 3.2, BONE)
    skull(p, c + 30, b - 8, 46, 1)
    for (const [x, s] of [[-58, 1], [60, 2]] as const) crystals(p, c + x, b - 4, 14, GEMS[3] ?? RESIN, seed + s, 4)
  } else if (prize === 'amber') {
    for (const [x, h, s] of [[-40, 26, 1], [38, 30, 2], [-18, 14, 3], [58, 12, 4]] as const) crystals(p, c + x, b - 5, h, RESIN, seed + s, 5)
    // La pieza: una gota del tamaño de una sandía con su libélula dentro.
    ball(p, c + 2, b - 27, 17, 20, RESIN, { gloss: 1 })
    dragonfly(p, Math.round(c + 2), b - 27)
    p.life.push(motion('sparkle', c - 24, b - 52, 52, 40, '#fff0b8', { s: seed + 3, z: 2 }))
  } else {
    for (let k = 0; k < 9; k++) {
      const t = (k / 8 - 0.5) * 2
      crystals(p, c + t * 50, b - 4, 34 - Math.abs(t) * 18 + hash(k, seed, 3) * 9, GEMS[(k + seed) % GEMS.length] ?? RESIN, seed + k, 4 + (k % 2))
    }
    for (let k = 0; k < 13; k++) ball(p, c - 52 + k * 8.6, b - 3 - hash(k, seed, 5) * 3, 3 + hash(k, seed, 6) * 2, 2.6, GEMS[2] ?? RESIN, { gloss: 1 })
  }
  // Tocones a los lados: por ahí se entró.
  for (const s of [-1, 1] as const) for (let k = 0; k < 2; k++) {
    const x = c + s * (w / 2 - 15 - k * 11)
    const h = 34 - k * 17 + hash(k, seed, s + 8) * 8
    p.begin()
    p.area(x - 5, b - h, x + 6, b + 1, (px, py) => {
      const u = px - x + 5
      if (py < b - h + (hash(u, k, seed + s) * 5)) return null
      return tone(BASALT, (u < 3 ? 0.5 : u < 7 ? 0.05 : -0.5) - ((py - b + h) / h) * 0.2 + (p.noise(px, py, 5, seed) - 0.5) * 0.4)
    })
    p.end({ ink: 0.6, shadow: 0.3 })
  }
  jambs(p, w, m.rock, edge, seed)
  for (let q = 0; q < 12; q++) {
    const s = 3 + hash(q, seed, 41) * 5
    const x = 12 + hash(q, seed, 42) * (w - 24)
    if (Math.abs(x - c) > 22 || s < 5) rock(p, x, b + 3 + hash(q, seed, 43) * 7, s, s * 0.9, BASALT, seed + q)
  }
  p.life.push(motion('glow', c, b - 30, w * 0.95, 88, tint, { s: seed }), motion(wet ? 'bubbles' : 'dust', 22, 10, w - 44, 50, '#e8f4ff', { s: seed + 1, z: 2 }))
  return p.finish()
}

function dragonfly(p: Painter, x: number, y: number): void {
  for (let q = -9; q <= 10; q++) for (let k = 0; k < (q < -3 ? 2 : 1); k++) p.put(x + k + Math.round(q / 5), y + q, rgb(q < -6 ? '#2a0e04' : '#4a1c08'))
  for (let q = 2; q <= 10; q++) for (const s of [-1, 1] as const) {
    p.put(x + s * q, y - 5 - Math.floor(q / 3), rgb('#9a4c12'))
    p.put(x + s * q, y - 4 - Math.floor(q / 3), rgb('#b8641c'))
    if (q < 9) p.put(x + s * q, y - 1 + Math.floor(q / 4), rgb('#9a4c12'))
  }
}

// ---------------------------------------------------------------- (13) lagos

/** Lienzo de un lago: la fila del suelo de la galería y lo que se ve por debajo de ella. */
export const LAKE_H = 142
export const LAKE_FOOT = 118
const DEEP = ramp('#1a86a8', 1, '#04182c', '#dffcff')

/** Cuerpo de un animal marino, para armar sus huesos. */
type SeaPlan = 'long' | 'fish' | 'jaws' | 'shell'
const PLAN: Readonly<Partial<Record<SpeciesId, SeaPlan>>> = { ichthyosaurus: 'fish', nothosaurus: 'jaws', archelon: 'shell', plesiosaurus: 'long', dunkleosteus: 'fish', elasmosaurus: 'long', tylosaurus: 'jaws', liopleurodon: 'jaws', helicoprion: 'fish' }

/** Un esqueleto marino tendido sobre la losa de la orilla, de unos 3 m. `x` = centro. */
export function seaBones(p: Painter, id: SpeciesId, x: number, y: number, dig: Ramp = BONE): void {
  const plan = PLAN[id] ?? 'long'
  const at = (u: number): readonly [number, number] => {
    // De la cola (−1) a la cabeza (1): el lomo se arquea y, en los de cuello largo, el cuello sube.
    const neck = plan === 'long' ? Math.pow(Math.max(0, u - 0.05), 1.5) * -17 : 0
    return [x + u * 58, y - 9 - 5 * Math.cos(u * 1.7) + neck]
  }
  const body = plan === 'long' ? 0.42 : plan === 'fish' ? 0.62 : plan === 'shell' ? 0.62 : 0.5
  const reach = plan === 'shell' ? 1.5 : 1
  // Aletas: abanicos de huesecillos.
  for (const [u, l] of [[-body * 0.75, 15], [body * 0.75, 18]] as const) {
    const [fx, fy] = at(u)
    p.begin()
    for (let q = 0; q < 4; q++) for (let k = 3; k < l * reach; k += reach > 1 ? 1 : 2) p.put(fx - k * 0.62 + q * 2.2 - 2, fy + 4 + (k * 0.72) / reach - q * 0.5, tone(dig, 0.55 - k * 0.035))
    p.end({ ink: 0.5, shadow: 0.25 })
  }
  if (plan === 'shell') {
    p.begin()
    p.area(x - 32, y - 28, x + 30, y - 2, (a, b) => {
      const dx = (a - x + 1) / 31
      const dy = (b - y + 14) / 12.5
      const d = dx * dx + dy * dy
      if (d > 1) return null
      // Costillas en abanico desde el lomo, con los huecos entre ellas y el aro del caparazón.
      const fan = (a - x) / (1.15 - dy * 0.42)
      return (((fan % 9) + 9) % 9) > 5.6 && d < 0.82 && dy > -0.62 ? tone(DARK, 0.1) : tone(dig, 0.62 - dy * 0.42 - (d > 0.82 ? 0 : 0.18))
    })
    p.end({ ink: 0.6, shadow: 0.35 })
  } else {
    // Costillas hacia abajo, más largas en medio.
    p.begin()
    for (let u = -body; u <= body; u += 0.085) {
      const [rx, ry] = at(u)
      const l = 13 * Math.sqrt(Math.max(0, 1 - Math.pow(u / body, 2))) + 2
      for (let k = 0; k < l; k++) p.put(rx - Math.sin((k / l) * 2.2) * 3.2, ry + 1 + k, tone(dig, 0.6 - k * 0.05))
    }
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  p.begin()
  for (let u = -1; u <= 0.82; u += 0.042) {
    const [vx, vy] = at(u)
    const s = u < -0.6 || u > 0.55 ? 2 : 3
    p.rect(vx - 1, vy - 1, s, s, tone(dig, 0.75))
    p.put(vx, vy - 3, tone(dig, 0.35))
  }
  p.end({ ink: 0.6, shadow: 0.3 })
  const [hx, hy] = at(0.86)
  const long = plan === 'jaws' ? 30 : plan === 'fish' ? 24 : plan === 'shell' ? 17 : 13
  const tall = plan === 'jaws' || plan === 'shell' ? 9 : plan === 'fish' ? 10 : 6
  poly(p, [[hx - 4, hy - tall * 0.6], [hx + long * 0.35, hy - tall * 0.62], [hx + long, hy + 1], [hx + long * 0.4, hy + 1.5], [hx - 3, hy + 2]], (a, b) => (Math.hypot(a - hx - long * 0.2, b - hy + tall * 0.24) < tall * 0.24 ? tone(DARK, 0) : tone(dig, 0.75 - (b - hy + tall * 0.6) * 0.06)))
  poly(p, [[hx - 3, hy + 3], [hx + long * 0.4, hy + 3], [hx + long * 0.94, hy + 3.4], [hx + long * 0.3, hy + 5.5], [hx - 4, hy + 5]], dig)
  for (let k = 3; k < long * 0.85; k += 3) p.put(hx + k, hy + 2, tone(WHITE, 0.9))
  if (plan === 'fish') {
    // Cola en media luna.
    const [tx, ty] = at(-1)
    for (const s of [-1, 1] as const) limb(p, [[tx, ty], [tx - 6, ty + s * 5], [tx - 13, ty + s * 13]], 3, 1, dig, 3)
  }
}

/**
 * Lago subterráneo: agua quieta a los dos lados de una pasarela de tablas con faroles, reflejos de cada luz y, en una
 * laja de la orilla, un animal marino. `w` = ancho (px).
 */
export function sunkenArt(w: number, id: SpeciesId, biome: PlayableBiomeId, seed: number): LiveDestination {
  const wet = biome === 'coral_lagoon'
  const p = new Stage(w, wet, LAKE_H, LAKE_FOOT - 1)
  const m = MATS[biome]
  const F = LAKE_FOOT
  const low = F - TALL
  const roof = (x: number): number => (x > T + 5 && x < w - T - 5 ? low - T + 3 : low + 3)
  const pale = ramp(hex(mix(m.rock[4], rgb('#8a94b0'), 0.45)), 0.9)
  hanging(p, 6, w - 6, roof, 25, pale, seed, 10, { ink: 0.5, shadow: 0.2 })
  const shore = F - 15
  // Rocas mojadas al fondo y grupos de cristales que sueltan una luz tenue.
  for (const s of [0, 1] as const) for (let k = 0; k < 4; k++) rock(p, s === 0 ? 6 + k * 11 : w - 6 - k * 11, shore + 3, 11 - k, 26 - k * 6, m.rock, seed + k + s * 9, { cap: ramp('#3f8f86') })
  const n = Math.max(2, Math.round(w / 80))
  for (let k = 0; k < n; k++) {
    const x = 34 + ((k + 0.5) / n) * (w - 68) + (hash(k, seed, 2) - 0.5) * 30
    if (Math.abs(x - w / 2) > 74) crystals(p, x, shore, 13 + hash(k, seed, 3) * 13, GEMS[3] ?? DEEP, seed + k, 4)
  }
  // La laja del fósil.
  mass(p, w / 2 - 76, w / 2 + 92, (x) => shore - 5 - 7 * Math.pow(Math.sin(clamp((x - w / 2 + 76) / 168, 0, 1) * Math.PI), 0.5) - (p.noise(x, 0, 9, seed) - 0.5) * 3, shore + 3, ramp('#8d8478', 0.95, '#2a2230', '#f6ead4'), { relief: 4, seed })
  // Huella en la piedra: se queda cuando se llevan los huesos.
  seaBones(p, id, w / 2 - 6, shore - 5, ramp('#5d5550', 0.7, '#241c26', '#9a8c7c'))
  water(p, 5, w - 5, shore, F - 6, DEEP, seed, { glint: rgb('#d8ffff'), mirror: 0.5, calm: 0.55 })
  // Agua del primer término, que se hunde bajo la pasarela.
  const basin = (x: number): number => F + 15 + 6 * Math.sqrt(Math.sin(clamp((x - 3) / (w - 6), 0, 1) * Math.PI)) + (p.noise(x, 9, 8, seed) - 0.5) * 3
  p.area(4, F + 6, w - 4, LAKE_H, (x, y) => {
    if (y > basin(x)) return null
    const k = (y - F - 6) / 16
    return tone(DEEP, -0.15 - k * 0.55 + (p.noise(x * 0.5, y * 2.6, 7, seed + 2) - 0.5) * 0.7)
  })
  // Pasarela: tablas en perspectiva, larguero, pilotes y la cuerda entre faroles.
  const lamps: number[] = []
  const posts = Math.max(3, Math.round(w / 62))
  for (let k = 0; k < posts; k++) lamps.push(Math.round(16 + (k / (posts - 1)) * (w - 32)))
  for (const x of lamps) post(p, x, F + 6, Math.min(LAKE_H, basin(x) + 1), 5, WOOD, { kind: 'wood' })
  p.begin()
  p.area(0, F - 6, w, F + 7, (x, y) => {
    const v = (y - F + 6) / 13
    const plank = Math.floor((x + (y - F) * 0.35 + 600) / 9)
    const gap = (((x + (y - F) * 0.35 + 600) % 9) + 9) % 9 < 1
    return gap ? tone(DARK, -0.1) : tone(WOOD, 0.35 - v * 0.35 + (hash(plank, seed, 5) - 0.5) * 0.45 + (p.noise(x * 2, y, 4, seed) - 0.5) * 0.35)
  })
  p.end({ ink: 0.5, shadow: 0 })
  p.area(0, F + 6, w, F + 9, (x, y) => tone(WOOD, y === F + 6 ? 0.5 : -0.5 - (x % 31 === 0 ? 0.3 : 0)))
  for (let k = 0; k < lamps.length; k++) {
    const x = lamps[k] ?? 0
    const next = lamps[k + 1]
    if (next !== undefined) cable(p, x, F - 27, next, F - 27, 5, rgb('#c8a878'))
    post(p, x, F - 31, F - 5, 3, WOOD, { kind: 'wood' })
    // Globo de luz con su jaula de alambre.
    ball(p, x, F - 35, 4.6, 5, ramp('#c8fff6', 0.8, '#2a8a98', '#ffffff'), { gloss: 1, l: 0.45 })
    p.rect(x - 3, F - 30, 7, 1, tone(IRON, 0.4))
    p.rect(x - 1, F - 41, 3, 1, tone(IRON, 0.4))
    // Su reflejo en el agua de detrás y en la de delante.
    for (let y = shore + 1; y < F - 6; y += 2) for (let q = -2; q <= 2; q++) if (hash(q + x, y, seed) > Math.abs(q) * 0.3) p.put(x + q + (hash(y, x, 3) - 0.5) * 3, y, rgb('#c8fff6'), 0.75 - Math.abs(q) * 0.16)
    for (let y = F + 9; y < F + 19; y += 2) for (let q = -3; q <= 3; q++) if (y < basin(x + q) - 1 && hash(q + x, y, seed + 1) > Math.abs(q) * 0.22) p.put(x + q + (hash(y, x, 4) - 0.5) * 4, y, rgb('#a8f4ee'), 0.6 - Math.abs(q) * 0.1)
    p.life.push(motion('glow', x, F - 35, 66, 62, '#8ff4ea', { s: seed + k * 3, z: 2 }))
  }
  p.life.push(
    motion('glint', 14, shore + 1, w - 28, 8, '#e8ffff', { s: seed }),
    motion('glint', 12, F + 9, w - 24, 8, '#d0fbff', { s: seed + 5, z: 2 }),
    motion('glow', w / 2, shore - 14, w * 0.9, 70, '#2fb8d8', { s: seed }),
    motion(wet ? 'bubbles' : 'moth', w * 0.16, low - 4, w * 0.68, 52, '#c8fff6', { c2: '#5fe0e0', s: seed + 2, z: 2 }),
  )
  if (!wet) for (const k of [0.27, 0.71] as const) p.life.push(motion('drip', w * k, roof(w * k) + 16, 4, shore - roof(w * k) - 14, '#d8fbff', { s: seed + k * 20 }))
  return p.finish()
}

/** Los huesos del lago, sueltos: van encima hasta que alguien los saca. */
export const FOSSIL_W = 168
export const FOSSIL_H = 62
export function lakeFossilArt(id: SpeciesId): HTMLCanvasElement {
  return bake(FOSSIL_W, FOSSIL_H, (p) => seaBones(p, id, FOSSIL_W / 2 - 6, FOSSIL_H - 16))
}

// ---------------------------------------------------------------- (17) raíces fosilizadas

export const ROOT_W = 76
export const ROOT_H = 54
const AGATE = ramp('#a8927a', 1, '#33222e', '#fff0d8')
/** Raíz de un árbol de hace millones de años, hecha piedra, que cuelga del techo. Las piñas con semillas van en otra lámina. */
export function rootArt(seed: number): readonly [HTMLCanvasElement, HTMLCanvasElement] {
  const c = ROOT_W / 2
  const tips: (readonly [number, number])[] = []
  const root = bake(ROOT_W, ROOT_H, (p) => {
    const arm = (x: number, len: number, lean: number, w: number, k: number): void => {
      const s = (i: number): number => (hash(i, seed + k, 7) - 0.5) * 12
      const pts: (readonly [number, number])[] = [[x, -2], [x + lean * 0.25 + s(1) * 0.4, len * 0.3], [x + lean * 0.55 + s(2), len * 0.62], [x + lean + s(3) * 0.6, len]]
      limb(p, pts, w, 1.4, AGATE, seed + k, { bark: 0.75, rings: 6 })
      const tip = pts[3]
      if (tip) tips.push(tip)
    }
    arm(c - 15, 33, -13, 7, 1)
    arm(c + 14, 37, 15, 7, 2)
    arm(c - 5, 26, -5, 5, 4)
    arm(c + 1, 45, 3, 10, 3)
    // Vetas de ágata y resina en el tronco.
    for (let q = 0; q < 26; q++) {
      const x = c - 20 + hash(q, seed, 11) * 42
      const y = hash(q, seed, 12) * 30
      if (p.has(x, y)) p.put(x, y, rgb(q % 3 === 0 ? '#ffc45a' : '#e08a3a'))
    }
    // Raicillas.
    for (let q = 0; q < 9; q++) {
      let x = c + (hash(q, seed, 14) - 0.5) * 58
      const l = 8 + hash(q, seed, 15) * 15
      for (let y = 0; y < l; y++) {
        x += (hash(y, q, seed + 16) - 0.5) * 1.1
        p.put(x, y, tone(AGATE, -0.1 - y * 0.02))
      }
    }
  })
  const pods = bake(ROOT_W, ROOT_H, (p) => {
    for (const [x, y] of tips) {
      // Piña de escamas con las semillas a punto de caer.
      p.begin()
      p.area(x - 5, y - 6, x + 6, y + 8, (a, b) => {
        const dx = (a - x) / 4.4
        const dy = (b - y - 1) / 6
        if (dx * dx + dy * dy > 1) return null
        const scale = (Math.round(a - x + (Math.floor((b - y + 20) / 3) % 2) * 2 + 20) % 4 === 0) || (b - y + 20) % 3 < 1
        return tone(ramp('#d8a050', 1, '#5a2418', '#fff4c8'), (scale ? -0.55 : 0.55) - dx * 0.35)
      })
      p.end({ ink: 0.6, shadow: 0.3 })
      p.put(x - 1, y - 2, rgb('#fff6c8'))
    }
  })
  return [root, pods]
}

// ---------------------------------------------------------------- (19) puesto de relevo de la mina

/** Lienzo del puesto: cabe en el anchurón de la galería, entre el pozo y la roca. */
export const REST_W = 166
export const REST_H = 66
/** Puesto de relevo a −5: lámparas cargando, estufa con la tetera, mesa puesta, agua y un paravientos con bombillas. */
export function restArt(biome: PlayableBiomeId): LiveDestination {
  const wet = biome === 'coral_lagoon'
  const p = new Stage(REST_W, wet, REST_H, REST_H - 5)
  const b = REST_H - 4
  // Tarima de tablas.
  p.begin()
  p.area(2, b - 5, REST_W - 2, b + 3, (x, y) => ((x + y * 2) % 12 === 0 ? tone(DARK, 0) : tone(PINE, 0.25 - (y - b + 5) * 0.08 + (p.noise(x, y * 2, 4, 5) - 0.5) * 0.4)))
  p.end({ ink: 0.5, shadow: 0 })
  // Paravientos de lona entre postes, a media altura para que se vea el cartel del nivel.
  const [w0, w1] = [44, 128] as const
  p.begin()
  p.area(w0, b - 35, w1, b - 5, (x, y) => {
    const sag = 2.4 * Math.sin((((x - w0) % 28) / 28) * Math.PI)
    if (y < b - 35 + sag) return null
    const band = y > b - 27 && y < b - 22
    return tone(band ? AMBER : CANVAS, 0.25 - sag * 0.07 + Math.sin(x * 0.42) * 0.16 - (y - b + 35) * 0.012)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  for (let x = w0; x <= w1; x += 28) post(p, x, b - 39, b - 3, 4, WOOD, { kind: 'wood' })
  // Estantería de carga: cascos con la lámpara encendida y su piloto.
  for (const x of [7, 38] as const) post(p, x, b - 54, b - 3, 3, STEEL)
  for (const y of [18, 35, 52] as const) p.rect(6, b - y, 34, 3, tone(IRON, y === 52 ? 0.6 : 0.15))
  for (const [k, y] of [[0, 18], [1, 35]] as const) for (let q = 0; q < 3; q++) {
    const x = 13 + q * 10
    const c = (q + k) % 2 ? AMBER : ramp('#d9532f')
    ball(p, x, b - y - 1, 4.4, 4.6, c, { base: b - y, gloss: 1 })
    p.rect(x - 1, b - y - 5, 3, 2, tone(LIT, 1))
    p.rect(x, b - y + 1, 1, 1, rgb('#7dff9a'))
    p.life.push(motion('glow', x, b - y - 4, 15, 13, '#fff0b0', { s: q + k * 3 }))
  }
  crate(p, 23, b - 3, 24, 12, OAK, 5)
  lantern(p, 53, b - 3)
  // Estufa de hierro con la tetera; el tubo se va hacia la pared.
  const s = 80
  bar(p, s, b - 24, s, b - 34, 4, STOVE)
  bar(p, s, b - 34, s + 14, b - 40, 4, STOVE)
  p.begin()
  p.area(s - 10, b - 24, s + 11, b - 3, (x, y) => {
    const u = (x - s) / 10.5
    if (y > b - 6) return Math.abs(Math.abs(x - s) - 7) < 1.6 ? tone(STOVE, 0) : null
    if (y > b - 17 && y < b - 9 && Math.abs(x - s) < 5.5) return y > b - 11 ? tone(AMBER, 0.6) : tone(ramp('#ff7a2a'), 0.35 + (hash(x, y, 3) - 0.5) * 0.9)
    return tone(STOVE, y < b - 22 ? 0.85 : 0.25 - u * 0.5)
  })
  p.end({ ink: 0.65, shadow: 0.35 })
  ball(p, s - 3, b - 28, 5, 4.2, TEAL, { gloss: 1 })
  p.rect(s - 5, b - 34, 5, 1, tone(IRON, 0.5))
  bar(p, s - 9, b - 29, s - 12, b - 32, 1, TEAL)
  // Mesa hecha con una caja, con tazas, pan y un termo.
  crate(p, 112, b - 3, 28, 14, PINE, 3)
  for (const [x, c] of [[102, '#d9532f'], [109, '#f4ecd8'], [121, '#3f8fa8']] as const) p.rect(x, b - 21, 4, 4, tone(ramp(c), 0.35))
  ball(p, 116, b - 18.5, 4, 2.2, ramp('#c88a4a'))
  // Bidón de agua con grifo y toalla.
  barrel(p, 147, b - 3, 22, 34, TEAL, { hoops: STEEL })
  p.rect(145, b - 13, 5, 3, tone(STEEL, 0.6))
  p.rect(151, b - 33, 6, 11, tone(WHITE, 0.35))
  // Guirnalda de bombillas de poste a poste.
  for (let a = w0; a < w1; a += 28) {
    cable(p, a, b - 38, a + 28, b - 38, 5, rgb('#3a2a30'))
    for (let q = 1; q < 4; q++) {
      const x = a + 7 * q
      const y = b - 38 + 20 * (q / 4) * (1 - q / 4) + 2
      p.rect(x, y, 2, 2, rgb('#fff2b0'))
      p.life.push(motion('glow', x + 1, y + 1, 16, 16, '#ffd98a', { s: q + a }))
    }
  }
  p.life.push(motion('glow', s, b - 14, 78, 54, '#ff9a3c', { s: 4 }))
  if (!wet) p.life.push(motion('smoke', s - 6, b - 44, 9, 15, '#e8eef4', { s: 2 }))
  return p.finish()
}
