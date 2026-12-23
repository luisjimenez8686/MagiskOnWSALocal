import { GAME_HEIGHT, SAFARI } from '../../game/config'
import { AMBER, ball, bar, board, crate, DARK_STEEL, LIT, post, STEEL, truss, WHITE } from '../art/build'
import { anemone, branchCoral, fanCoral, kelp, tubes } from '../art/flora'
import { mass, rock } from '../art/nature'
import { ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { motion } from '../Motion'
import { hues, kelpBeds, reefFar, reefNear, volume, type OceanSpec } from '../park/OceanArt'
import { emblem } from '../Crest'
import { CREAM, INDOOR, PINK, PURPLE, RED, TEAL } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'
import { GATES, REACH, speciesSign, freeSign, type Strip } from './islandKit'

/** Isla submarina: un mismo fondo marino de lado a lado, con una cuenca por especie y la base en medio. */
const S = 26
const B = 121
const FULL = SAFARI.islandW + REACH * 2
const FOAM = rgb('#f4feff')
const REEF = ramp('#6f8f94', 1, '#123a5e', '#e8fff2')
const ALGAE = ramp('#7f9c4a')
const HULL = ramp('#e6eef2', 0.85, '#4a6c98', '#ffffff')
const SEAM = ramp('#7f9ab2', 0.95, '#1c355c', '#f0faff')

const specOf = (st: Strip): OceanSpec => ({ w: FULL, surface: S, bed: B, phase: st.s.phase, tier: 1, seed: 4, cove: false, from: st.x0 + REACH, to: st.x1 + REACH })

/** Agua, arrecife lejano, algas y fondo de una pieza. `quiet` = sin piezas grandes (detrás de la base). */
function* seabed(st: Strip, quiet: boolean): Generator<void, void> {
  const o = specOf(st)
  const { phase } = st.s
  const hue = hues(phase)
  st.still(0, (p) => p.at(-REACH, () => volume(p, o, hue)), { k: 0 })
  yield
  st.still(0, (p) => p.at(-REACH, () => reefFar(p, o, hue)), { k: 0 })
  yield
  st.swing(1, B, 4, 2.7, (p) => {
    p.at(-REACH, () => kelpBeds(p, o))
    p.grade([1, 1, 1, 1, 0, 0, 0], hue.at(0.4), 0.12)
  }, 0.4)
  st.still(1, (p) => {
    p.at(-REACH, () => reefNear(p, quiet ? { ...o, seed: 9 } : o))
    p.grade([1, 1, 1, 1, 0, 0, 0], hue.at(0.4), 0.1)
  }, {
    k: 0.4,
    light: st.lit ? (p) => {
      for (let x = Math.ceil(st.x0 / 130) * 130 + 40; x < st.x1; x += 130) {
        p.glow(x, B - 2, 34, 38, rgb('#8fe6ff'), 0.34)
        p.rect(x - 2, B - 3, 5, 2, FOAM)
      }
    } : undefined,
  })
  yield
  // Velo de agua por delante de los animales y la superficie, vista desde abajo.
  st.still(2, (p) => {
    for (let y = S; y < GAME_HEIGHT; y++) for (let x = st.x0; x < st.x1; x++) {
      const d = (y - S) / (B - S)
      const net = Math.abs(p.noise(x, y * 1.7, 13, 2) - 0.5) + Math.abs(p.noise(x + 5, y * 1.7, 8, 8) - 0.5)
      if (net < 0.06 && d < 0.75) p.put(x, y, FOAM, 0.2 - d * 0.2)
      else p.put(x, y, hue.at(0.25 + d * 0.6), 0.08 + d * 0.09)
    }
    for (let x = st.x0; x < st.x1; x++) {
      const run = p.noise(x, 3, 7, 11)
      const y = S + Math.round(Math.sin(x * 0.05) * 1.2)
      p.put(x, y, FOAM, 0.6 + run * 0.4)
      if (run > 0.4) p.put(x, y + 1, FOAM, 0.55)
      if (run > 0.68) p.put(x, y + 2, FOAM, 0.35)
    }
  }, { k: 0 })
  const w = st.x1 - st.x0
  st.out.add(
    motion('glint', st.x0, S, w, 3, '#f4feff', { s: st.s.part, z: 2 }),
    motion('foam', st.x0, S, w, 2, '#f4feff', { s: st.s.part + 2, z: 2 }),
    motion('bubbles', st.x0 + w * 0.24, B - 4, 15, B - S - 8, '#e8fbff', { s: st.s.part, z: 1 }),
    motion('bubbles', st.x0 + w * 0.8, B - 4, 13, B - S - 8, '#e8fbff', { s: st.s.part + 3, z: 1 }),
    motion('fish', st.x0 + 20, S + 14, w - 40, 18, '#ffd166', { c2: '#ffffff', s: st.s.part, z: 1 }),
    motion('fish', st.x0 + 20, B - 34, w - 40, 14, '#ff8f5a', { c2: '#fff2c0', s: st.s.part + 5, z: 1 }),
    motion('jelly', st.x0 + w * 0.42, 58, 60, 24, '#ffc4e4', { c2: '#ffffff', s: st.s.part + 1, z: 1 }),
  )
}

/** Cabo de roca que separa las cuencas: un farallón del fondo casi hasta la superficie, con su cueva y sus corales. */
function headland(p: Painter, cx: number, seed: number): void {
  const top = (x: number): number => {
    const u = Math.abs(x - cx) / 50
    return u >= 1 ? 999 : B + 6 - 86 * Math.pow(1 - Math.pow(u, 1.5), 0.85) - (p.noise(x, 0, 7, seed) - 0.5) * 15
  }
  mass(p, cx - 50, cx + 50, top, B + 6, REEF, { facet: 10, moss: ALGAE, cap: ALGAE, capTo: 6, relief: 14, gully: 0.8, ridge: 1, seed, end: { ink: 0.5, shadow: 0.25 } })
  p.begin()
  p.area(cx - 13, 92, cx + 12, B + 3, (x, y) => (Math.hypot((x - cx) / 12, (y - B - 3) / 27) + (p.noise(x, y, 5, seed) - 0.5) * 0.3 > 1 ? null : tone(REEF, -1.2 + (B - y) * 0.012)))
  p.end({ ink: 0.4, shadow: 0 })
  for (const [d, r, h] of [[-38, 12, 12], [32, 14, 15], [44, 9, 8]] as const) rock(p, cx + d, B + 7, r, h, REEF, seed + d, { facet: 6, cap: ALGAE })
  branchCoral(p, cx - 27, 82, 16, PINK, CREAM, seed + 11)
  fanCoral(p, cx + 26, 78, 12, PURPLE, seed + 12)
  tubes(p, cx + 3, 42, 12, AMBER, seed + 13)
  anemone(p, cx - 20, B + 3, 8, TEAL, CREAM, seed + 14)
  p.life.push(motion('bubbles', cx - 6, 106, 10, 70, '#e8fbff', { s: seed }))
}

export function* aquaSection(st: Strip, part: 0 | 2): Generator<void, void> {
  yield* seabed(st, false)
  yield
  const gate = part === 0 ? GATES[0] : GATES[1]
  st.still(1, (p) => {
    headland(p, gate, gate)
    const sx = part === 0 ? gate - 106 : gate + 54
    if (st.s.species) speciesSign(p, sx, B + 3, st.s.species, true)
    else freeSign(p, sx + 6, B + 3)
    // Balizas de la ruta del submarino, posadas en la arena.
    for (let x = Math.ceil(st.x0 / 96) * 96 + 30; x < st.x1 - 20; x += 96) {
      p.begin()
      p.area(x - 6, 130, x + 7, 137, (px, y) => (Math.abs(px - x) > 2 + (y - 130) * 0.6 ? null : tone(STEEL, 0.4 - (px - x) * 0.12)))
      p.rect(x - 2, 127, 5, 3, st.lit ? rgb('#c8fff0') : tone(TEAL, 0.7))
      p.end({ ink: 0.55, shadow: 0.2 })
      p.life.push(motion('beacon', x, 127, 14, 10, '#7fffe0', { s: x * 0.06 }))
    }
  }, { k: 0.4 })
  st.lamps('water', part === 0 ? 20 : gate + 60, part === 0 ? gate - 60 : SAFARI.islandW - 20, { base: B + 3, k: 0.4 })
  st.swing(3, GAME_HEIGHT, 1.4, part + 1, (p) => {
    for (let x = Math.ceil(st.x0 / 74) * 74 + 20; x < st.x1; x += 74) kelp(p, x + hash(x, 3) * 30, GAME_HEIGHT + 3, 13 + hash(x, 5) * 6, ramp('#7d9a35', 1, '#173f3a', '#f2ffb0'), x)
  }, 0.4)
}

// ------------------------------------------------------------------ base submarina

export function* seaBase(st: Strip): Generator<void, void> {
  const on = st.lit
  yield* seabed(st, true)
  yield
  st.still(1, (p) => {
    for (const x of GATES) headland(p, x, x)
    dock(p, 484, 700, on)
    module(p, 762, 52, 34, 'garden')
    module(p, 872, 52, 38, 'lab')
    tubeLink(p, 794, 836, 82, on)
    tubeLink(p, 700, 730, 90, on)
  }, {
    k: 0.45,
    light: (p) => {
      const c = on ? rgb('#ffe08a') : rgb('#fff6d0')
      for (const [x, y, r] of [[762, 82, 38], [872, 80, 42], [590, 40, 90]] as const) p.glow(x, y, r, r * 0.6, c, on ? 0.34 : 0.05, true)
      p.life.push(...(on ? [motion('glow', 762, 82, 80, 60, '#ffe08a', { s: 2 }), motion('glow', 872, 80, 90, 64, '#ffe08a', { s: 5 })] : []), motion('glow', 590, 52, 210, 60, '#9fe8ff', { s: 1 }))
    },
  })
}

/** Dique del submarino: pórtico con pasarela, focos, mangueras de aire y brazos de amarre. */
function dock(p: Painter, x0: number, x1: number, on: boolean): void {
  for (const x of [x0 + 12, x1 - 12]) truss(p, x, 44, x, B + 4, 9, 12, SEAM, 22)
  truss(p, (x0 + x1) / 2, 40, (x0 + x1) / 2, 41, 2, 2, SEAM, 40)
  p.begin()
  p.area(x0, 36, x1, 46, (x, y) => tone(HULL, (y === 36 ? 0.9 : 0.35) - (y - 36) * 0.09 - (x % 22 === 0 ? 0.7 : 0)))
  p.area(x0, 46, x1, 49, (x, y) => (Math.floor((x + y) / 7) % 2 ? tone(AMBER, 0.45) : tone(DARK_STEEL, -0.4)))
  p.end({ ink: 0.6, shadow: 0.35 })
  // Focos que miran al vehículo.
  for (let i = 0; i < 4; i++) {
    const x = Math.round(x0 + 34 + (i * (x1 - x0 - 68)) / 3)
    p.begin()
    p.rect(x - 6, 49, 13, 5, tone(DARK_STEEL, 0.4))
    p.rect(x - 4, 54, 9, 2, tone(LIT, 0.95))
    p.end({ ink: 0.55, shadow: 0.2 })
    for (let y = 56; y < 112; y++) for (let k = -5 - (y - 56) * 0.28; k <= 5 + (y - 56) * 0.28; k++) p.put(x + k, y, rgb('#eaffff'), (on ? 0.2 : 0.11) * (1 - (y - 56) / 60))
  }
  // Mangueras de aire y de carga, y brazos de amarre plegados.
  for (const [x, r, d] of [[x0 + 52, RED, 24], [x1 - 58, TEAL, 30]] as const) for (let k = 0; k <= 40; k++) {
    const t = k / 40
    p.rect(x + Math.sin(t * Math.PI) * 9, 49 + t * d, 3, 1, tone(r, k % 4 < 2 ? 0.5 : -0.1))
  }
  for (const s of [-1, 1]) {
    const x = s < 0 ? x0 + 18 : x1 - 18
    bar(p, x, 62, x - s * 20, 74, 5, AMBER)
    bar(p, x - s * 20, 74, x - s * 9, 90, 4, AMBER)
    ball(p, x - s * 20, 74, 4, 4, DARK_STEEL)
    p.rect(x - s * 9 - 3, 89, 7, 4, tone(DARK_STEEL, 0.2))
  }
  // Cuna sobre la que descansa el casco y carga estibada.
  for (const x of [(x0 + x1) / 2 - 54, (x0 + x1) / 2 + 46]) {
    p.begin()
    p.area(x - 10, 112, x + 11, B + 5, (px, y) => (Math.abs(px - x) > 4 + (y - 112) * 0.6 ? null : tone(SEAM, 0.4 - (px - x) * 0.07)))
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  crate(p, x0 + 24, B + 5, 21, 17, TEAL, 3)
  crate(p, x0 + 27, B - 12, 15, 12, AMBER, 4)
  board(p, (x0 + x1) / 2 - 25, 33, 50, 14, TEAL, WHITE)
  emblem(p, (x0 + x1) / 2, 40, 4)
}

/** Módulo habitable: esfera de presión sobre patas, con un gran mirador a lo que ocurre dentro. */
function module(p: Painter, cx: number, top: number, r: number, inside: 'garden' | 'lab'): void {
  const cy = top + r - 4
  for (const s of [-1, 1]) {
    bar(p, cx + s * r * 0.66, cy + r * 0.6, cx + s * (r + 5), B + 3, 5, SEAM)
    p.begin()
    p.rect(cx + s * (r + 5) - 7, B + 1, 15, 4, tone(SEAM, 0.3))
    p.end({ ink: 0.55, shadow: 0.3 })
  }
  post(p, cx, cy + r - 5, B + 4, 13, SEAM, { bands: 6 })
  ball(p, cx, cy, r + 6, r, HULL, { gloss: 0.35, tex: (x, _y, dx, dy) => (Math.abs(dy) < 0.02 || Math.abs(((x - cx) / (r * 0.52)) % 1) < 0.02 ? -0.5 : Math.hypot(dx, dy) > 0.9 ? -0.25 : 0) })
  // Mirador panorámico: marco de acero y escena.
  const w = r * 0.86
  const h = r * 0.55
  p.begin()
  p.area(cx - w - 4, cy - h - 4, cx + w + 5, cy + h + 5, (x, y) => (Math.pow((x - cx) / (w + 3), 4) + Math.pow((y - cy) / (h + 3), 4) > 1 ? null : tone(SEAM, 0.5 - (y - cy) * 0.03)))
  p.end({ ink: 0.55, shadow: 0.25 })
  const pane = (x: number, y: number): boolean => Math.pow((x - cx) / w, 4) + Math.pow((y - cy) / h, 4) <= 1
  p.area(cx - w, cy - h, cx + w + 1, cy + h + 1, (x, y) => (pane(x, y) ? tone(INDOOR, 0.35 - (y - cy + h) * 0.016 + (Math.round(x - cx) % 12 === 0 ? -0.2 : 0)) : null))
  const put = (x: number, y: number, ww: number, hh: number, c: Ramp, l: number): void => p.area(x, y, x + ww, y + hh, (a, b) => (pane(a, b) ? tone(c, l - (b - y) * 0.03) : null))
  const floor = cy + h - 4
  put(cx - w, floor, w * 2 + 1, 5, SEAM, 0)
  if (inside === 'garden') {
    // Huerto hidropónico en tres baldas, con luz de cultivo rosa.
    for (let i = 0; i < 2; i++) {
      put(cx - w + 5, cy - 4 + i * 13, w * 2 - 10, 2, HULL, 0.4)
      put(cx - w + 5, cy - 15 + i * 13, w * 2 - 10, 1, PINK, 0.9)
      for (let k = 0; k < 9; k++) {
        const x = Math.round(cx - w + 8 + k * 6)
        const l = 3 + Math.round(hash(k, i, 5) * 3)
        put(x, cy - 4 + i * 13 - l, 3, l, ramp('#5fae3e'), 0.4)
        if (hash(k, i, 7) > 0.6) p.put(x + 1, cy - 3 + i * 13 - l, tone(RED, 0.5))
      }
    }
  } else {
    // Laboratorio: tanque con un amonites, monitor y banco.
    put(cx - w + 5, cy - 12, 21, h + 8, ramp('#3fb4d8'), 0.5)
    p.life.push(motion('bubbles', cx - w + 9, floor - 4, 9, 18, '#ffffff', { s: 7 }), motion('ammonite', cx - w + 15, cy, 14, 8, '#f0a060', { c2: '#fff0d0', s: 2 }))
    put(cx + 2, cy - 12, 19, 13, DARK_STEEL, 0)
    p.life.push(motion('scope', cx + 4, cy - 9, 14, 7, '#7fffe0', { s: 4 }))
    put(cx, floor - 9, 28, 3, HULL, 0.4)
    for (const [d, c] of [[3, TEAL], [9, RED], [15, AMBER]] as const) put(cx + d, floor - 14, 3, 5, c, 0.6)
  }
  for (const [o, ww] of [[-w * 0.7, 5], [-w * 0.45, 2]] as const) for (let y = cy - h; y < cy + h; y++) for (let k = 0; k < ww; k++) {
    const x = Math.round(cx + o + k + (cy - y) * 0.4)
    if (pane(x, y)) p.put(x, y, [255, 255, 255], 0.28)
  }
  // Escotilla superior con baliza y antena.
  p.begin()
  p.rect(cx - 9, top - 9, 19, 6, tone(SEAM, 0.4))
  p.rect(cx - 6, top - 13, 13, 4, tone(AMBER, 0.4))
  p.end({ ink: 0.55, shadow: 0.2 })
  p.life.push(motion('beacon', cx, top - 13, 14, 12, '#ffb03a', { s: cx % 7 }))
}

/** Pasillo de vidrio entre módulos. */
function tubeLink(p: Painter, x0: number, x1: number, cy: number, on: boolean): void {
  p.area(x0, cy - 12, x1, cy + 13, (x, y) => tone(INDOOR, (on ? 0.7 : 0.55) - Math.abs(y - cy) * 0.02 + ((x + y) % 19 < 3 ? 0.3 : 0)))
  p.begin()
  for (const y of [cy - 13, cy + 12]) p.rect(x0, y, x1 - x0, 3, tone(SEAM, y < cy ? 0.7 : 0))
  for (let x = x0 + 4; x < x1; x += 11) p.rect(x, cy - 12, 2, 25, tone(HULL, 0.4))
  p.end({ ink: 0.55, shadow: 0.25 })
}
