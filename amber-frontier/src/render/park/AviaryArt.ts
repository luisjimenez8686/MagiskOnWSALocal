import { DISTRICTS, GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { AMBER, ball, cable, OAK, PINE, post, STEEL, WHITE } from '../art/build'
import { broadleaf, cycad, fernBush, treeFern, trunk } from '../art/flora'
import { waterfall } from '../art/geo'
import { clump, limb, mass, rock, spread, tuft } from '../art/nature'
import { clamp, Painter, ramp, rgb, tone, type RGB } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import type { PlotBuilder } from './PlotArt'
import { pileRamp, styledDeck, styledRail, styleNow } from './styleArt'

/**
 * Gran Aviario: un palacio de hierro blanco y cristal, tan alto como la franja, con su propio paisaje dentro
 * —acantilado con cascada, árboles altos, nidos y posaderos— y una pasarela para el público. Tres capas: la
 * arcada del fondo con el paisaje, los posaderos (por delante de la pasarela) y la fachada, de vanos abiertos.
 */
const CLIFF = ramp('#b3a184', 1, '#3a3454', '#fff2d0')
const CLIFF_D = ramp('#8f8576', 1, '#2c2f50', '#fff0d8')
const LEAF = ramp('#5c9c3c')
const LEAF_D = ramp('#3f7d3a')
const LIME = ramp('#8dba48')
const FERN = ramp('#6fae3e')
const BARK = ramp('#8b6a48')
const TURF = ramp('#79ad44')
const SOIL = ramp('#9a7248')
const NEST = ramp('#b8905a')
const PINK = ramp('#ec7aa4', 1, '#5a1a50', '#ffe6ee')
const FALL = ramp('#bfeaf6', 0.8, '#3f8fc8', '#ffffff')
const GLEAM: RGB = rgb('#f2f7ff')
const PANE: RGB = rgb('#c4e8f0')
const POOL = ramp('#4fb0b8', 0.9, '#1c4a66', '#eafff8')

const FLOOR = DISTRICTS.floor
const TOP = 9
/** Suelo de la pasarela del público. */
const WALK = GROUND_Y - 22

/** Cornisa de la fachada, arranque de los arcos y lo que quedan más atrás y más bajos los del fondo. */
const CORNICE = 13
const SPRING = 52
const FAR_DROP = 13

/** Columnas del palacio: un número impar de vanos, de ~140 px, con el mayor en el centro. */
function columns(w: number, inset: number): readonly number[] {
  const n = Math.max(3, Math.round(((w - inset * 2) / 140 - 1) / 2) * 2 + 1)
  return Array.from({ length: n + 1 }, (_, i) => Math.round(inset + ((w - inset * 2) * i) / n))
}

interface Bay { readonly a: number; readonly b: number; readonly mid: boolean }
const bayAt = (x: number, c: readonly number[]): Bay | null => {
  for (let i = 1; i < c.length; i++) {
    const a = c[i - 1] ?? 0
    const b = c[i] ?? 0
    if (x >= a && x <= b) return { a, b, mid: i * 2 === c.length }
  }
  return null
}
/** Remate del tejado: recto, y en frontón curvo sobre el vano central. */
const cornice = (x: number, v: Bay): number => CORNICE - (v.mid ? Math.sin(((x - v.a) / (v.b - v.a)) * Math.PI) * 8 : 0)
/** Intradós del arco: media elipse de columna a columna. */
function archAt(x: number, v: Bay): number {
  const t = ((x - v.a) / (v.b - v.a)) * 2 - 1
  const crown = cornice((v.a + v.b) / 2, v) + 6
  return SPRING - (SPRING - crown) * Math.sqrt(Math.max(0, 1 - t * t))
}

/**
 * Arcada de hierro blanco: cornisa con crestería, arcos con abanicos de vidrio en las enjutas y columnas
 * finas. El vano queda abierto, sin nada que tape a los animales ni el cielo.
 */
function arcade(p: Painter, glass: Painter, w: number, c: readonly number[], far: boolean): void {
  const D = far ? FAR_DROP : 0
  const x0 = c[0] ?? 0
  const x1 = c[c.length - 1] ?? w
  const ends = far ? {} : { ink: 0.45, shadow: 0 }
  if (!far) p.begin()
  for (let x = x0; x <= x1; x++) {
    const v = bayAt(x, c)
    if (!v) continue
    const top = cornice(x, v) + D
    const arc = archAt(x, v) + D
    const next = archAt(Math.min(v.b, x + 1), v) + D
    const m = (v.a + v.b) / 2
    // Enjuta: vidrio con varillas radiales y un arquillo concéntrico (a lo lejos ya no se distinguen).
    if (!far) for (let y = Math.round(top) + 3; y < arc; y++) {
      const ang = Math.atan2(SPRING + D - y, x - m) / Math.PI
      const spoke = Math.abs(ang * 16 - Math.round(ang * 16)) < 0.4 / Math.max(1, Math.hypot(x - m, y - SPRING - D) / 16)
      const ring = Math.abs(Math.hypot((x - m) / ((v.b - v.a) / 2), (y - SPRING - D) / (SPRING - CORNICE - 6)) - 1.2) < 0.022
      if (spoke || ring) p.put(x, y, tone(WHITE, 0.35))
      else glass.put(x, y, (x + y) % 34 < 5 ? GLEAM : PANE, (x + y) % 34 < 5 ? 0.5 : 0.24)
    }
    // Rosca del arco.
    for (let y = Math.round(Math.min(arc, next)); y <= Math.max(arc, next) + (far ? 0 : 1); y++) p.put(x, y, tone(WHITE, y < arc + 1 ? 0.75 : 0.05))
    if (!far) for (let y = 0; y < 3; y++) p.put(x, Math.round(top) + y, tone(WHITE, y === 0 ? 0.9 : y === 1 ? 0.35 : -0.35))
    else p.put(x, Math.round(top), tone(WHITE, 0.3))
  }
  if (!far) p.end(ends)
  // Crestería de forja.
  if (!far) for (let x = x0 + 4; x < x1; x += 5) {
    const v = bayAt(x, c)
    if (v) p.rect(x, Math.round(cornice(x, v)) - 2, 1, 2, tone(WHITE, 0.55))
  }
  c.forEach((x, i) => {
    const edge = !far && (i === 0 || i === c.length - 1)
    const hw = far ? 1 : edge ? 3 : 2
    if (!far) p.begin()
    p.area(x - hw, CORNICE + D + 2, x + hw + 1, FLOOR + (far ? 0 : 6), (px, y) => {
      const u = (px - x) / hw
      if (!far && Math.abs(u) > 0.9 && y > SPRING + 3 && y < FLOOR - 6 && !edge) return null
      return tone(WHITE, 0.62 - u * 0.5 - (y > SPRING - 2 && y < SPRING + 3 ? -0.2 : 0) - (y > FLOOR - 6 ? 0.25 : 0))
    })
    if (!far) {
      // Capitel, basa y, en los extremos, remate con la gota de ámbar.
      p.rect(x - hw - 2, SPRING - 1, hw * 2 + 5, 2, tone(WHITE, 0.8))
      p.rect(x - hw - 1, SPRING + 1, hw * 2 + 3, 2, tone(WHITE, 0.1))
      p.rect(x - hw - 2, FLOOR - 4, hw * 2 + 5, 9, tone(WHITE, 0))
      p.rect(x - hw - 2, FLOOR - 4, hw * 2 + 5, 1, tone(WHITE, 0.8))
      p.end({ ink: 0.5, shadow: 0.2 })
      if (edge) ball(p, x, CORNICE - 5, 4, 4, AMBER)
      else {
        p.begin()
        p.rect(x - 1, CORNICE - 5, 3, 5, tone(WHITE, 0.5))
        p.end({ ink: 0.4, shadow: 0 })
      }
    }
  })
}

/** Enredaderas que cuelgan de los capiteles y de la clave de los arcos (en su propia lámina: el aire las mece). */
function hangings(p: Painter, c: readonly number[], seed: number): void {
  const strand = (x: number, y: number, n: number, k: number): void => {
    for (let i = 0; i < n; i++) {
      const r = hash(k * 31 + i, seed) > 0.72 ? PINK : i % 3 ? LEAF : LIME
      const px = x + Math.sin(i * 0.5 + k) * 1.2
      p.put(px, y + i, tone(r, 0.2))
      if (i % 2 === 0 && i < n - 2) p.put(px + (i % 4 ? 1 : -1), y + i, tone(r, i % 4 ? -0.2 : 0.6))
      if (r === PINK) p.put(px + 1, y + i, tone(PINK, 0.7))
    }
  }
  c.forEach((x, i) => {
    for (let k = 0; k < 7; k++) {
      const d = (k - 3) * 4
      const v = bayAt(x + d, c)
      if (v) strand(x + d, Math.round(archAt(x + d, v)) + 1, 7 + Math.round(hash(k + i * 9, seed, 3) * 15), k + i * 9)
    }
  })
}

function nest(p: Painter, x: number, y: number, w: number, seed: number, eggs: boolean): void {
  if (eggs) for (let i = 0; i < 3; i++) p.area(x - 5 + i * 4, y - 5, x - 1 + i * 4, y, (px, py) => (Math.hypot((px - x + 3.5 - i * 4) / 2, (py - y + 2.5) / 2.6) < 1 ? tone(WHITE, px < x - 3 + i * 4 ? 0.5 : -0.1) : null))
  p.begin()
  for (let i = 0; i < w * 3; i++) {
    const a = hash(i, seed) * w - w / 2
    const yy = y - 1 + hash(i, seed, 3) * 4 - Math.abs(a / w) * 2.4
    const l = 3 + hash(i, seed, 5) * 5
    const s = (hash(i, seed, 7) - 0.5) * 0.7
    for (let k = 0; k < l; k++) if (Math.abs(a + k - l / 2) < w / 2) p.put(x + a + k - l / 2, yy + k * s, tone(NEST, hash(i, seed, 11) * 1.4 - 0.8))
  }
  p.end({ ink: 0.55, shadow: 0.3 })
}

export function* aviarySteps(w: number, phase: DayPhase, seed: number, out: PlotBuilder): Generator<void, void> {
  const D = DISTRICTS
  const lit = phase === 'night' || phase === 'dusk'
  const cols = columns(w, 14)

  // ------------------------------------------------ paisaje del fondo
  const back = new Painter(w, GAME_HEIGHT)
  // Arcada del fondo: la misma, más baja y desvaída por la distancia.
  const farIron = new Painter(w, GAME_HEIGHT)
  arcade(farIron, back, w, columns(w, 40), true)
  farIron.grade([1, 1, 1, 1, 0, 0, 0], rgb('#b8d8ea'), 0.42)
  back.over(farIron)
  const land = new Painter(w, GAME_HEIGHT)
  const cx = w * 0.5
  const peak = (x: number): number => {
    const d = Math.abs(x - cx) / (w * 0.34)
    return FLOOR - 74 * Math.pow(clamp(1 - d, 0, 1), 0.55) - 12 * clamp(1.4 - d, 0, 1) + Math.sin(x * 0.19) * 2.4 + Math.sin(x * 0.07 + 2) * 4
  }
  mass(land, 12, w - 12, peak, FLOOR + 6, CLIFF, { facet: 13, moss: LEAF, relief: 16, seed, gully: 0.75, ridge: 1, end: { ink: 0.5, shadow: 0 } })
  waterfall(land, Math.round(cx - w * 0.07), Math.round(peak(cx - w * 0.07)) + 5, FLOOR - 8, 13, FALL, seed + 3)
  if (w > 300) waterfall(land, Math.round(cx + w * 0.1), Math.round(peak(cx + w * 0.1)) + 6, FLOOR - 14, 7, FALL, seed + 5)
  for (const x of spread(w * 0.62, Math.round(w / 34), rngOf(seed + 9))) {
    const px = w * 0.19 + x
    clump(land, px, peak(px) + 2, 9 + hash(Math.round(px), 3) * 5, 5, hash(Math.round(px), 5) > 0.5 ? LEAF : LIME, Math.round(px), { leaf: 3, ragged: 0.7, dots: PINK, dotAmount: hash(Math.round(px), 7) > 0.6 ? 0.12 : 0 })
  }
  // Arboleda alta a los lados, con troncos que se pierden en la copa.
  back.over(land)
  gradePhase(back, phase)
  out.still(back, 0)
  yield
  const grove = [new Painter(w, GAME_HEIGHT), new Painter(w, GAME_HEIGHT)] as const
  const trees = w > 560 ? [0.065, 0.16, 0.255, 0.77, 0.86, 0.945] : [0.09, 0.2, 0.8, 0.92]
  trees.forEach((f, i) => {
    const x = w * f
    const h = 84 + hash(i, seed, 5) * 14
    const at = f < 0.5 ? grove[0] : grove[1]
    if (i % 3 === 1) treeFern(at, x, FLOOR + 4, h * 0.72, FERN, BARK, seed + i)
    else broadleaf(at, x, FLOOR + 5, Math.min(h, FLOOR - TOP - 14), 52, i % 2 ? LEAF : LEAF_D, BARK, seed + i * 7, i === 0 ? { dots: PINK, dotAmount: 0.08 } : {})
  })
  for (const [i, g] of grove.entries()) {
    gradePhase(g, phase)
    out.swing(g, 0, FLOOR, 2, seed + i * 2.1)
  }
  // Pasarela colgante por la que el público cruza el aviario, entre las copas.
  const walk = new Painter(w, GAME_HEIGHT)
  walkway(walk, w, lit)
  gradePhase(walk, phase)
  out.still(walk, 0)
  yield

  // ------------------------------------------------ posaderos y suelo
  const mid = new Painter(w, GAME_HEIGHT)
  const ground = (x: number): number => FLOOR - 1 + Math.sin(x * 0.05 + seed) * 1.6 + Math.sin(x * 0.13) * 0.8
  mass(mid, 0, w, ground, GAME_HEIGHT, SOIL, { relief: 9, seed: seed + 2 })
  for (let x = 0; x < w; x++) {
    const y0 = Math.round(ground(x))
    const n = 5 + mid.noise(x, 0, 6, seed + 6) * 5
    for (let y = y0 - 1; y < y0 + n; y++) mid.put(x, y, tone(TURF, 0.55 - (y - y0) * 0.14 + (hash(x, y, seed) - 0.5) * 0.7))
  }
  // Poza al pie de la cascada, con su orilla de cantos.
  const px0 = Math.round(cx - w * 0.07)
  const prx = clamp(w * 0.085, 34, 62)
  mid.begin()
  mid.area(px0 - prx, FLOOR, px0 + prx + 1, FLOOR + 13, (x, y) => {
    const d = Math.hypot((x - px0) / prx, (y - FLOOR - 6) / 6) + (mid.noise(x, y, 6, seed) - 0.5) * 0.16
    if (d > 1) return null
    return tone(POOL, d > 0.88 ? -0.7 : Math.abs(mid.noise(x, y * 2.6, 9, seed + 3) - 0.5) < 0.07 ? 0.95 : 0.3 - (y - FLOOR) * 0.05)
  })
  mid.end({ ink: 0.5, shadow: 0 })
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2
    rock(mid, px0 + Math.cos(a) * prx, FLOOR + 9 + Math.sin(a) * 6, 4 + hash(i, seed) * 3, 4 + hash(i, seed, 5) * 2, i % 2 ? CLIFF : CLIFF_D, seed + i, { facet: 4 })
  }
  mid.life.push(motion('glint', px0 - prx * 0.7, FLOOR + 2, prx * 1.4, 8, '#f4feff', { s: seed }))
  // Rocas bajas: donde se posan los grandes.
  for (const [i, q] of D.lowPerches.entries()) {
    const x = Math.round(w * (q[0] ?? 0))
    const y = q[1] ?? 0
    const rx = clamp(w * 0.07, 17, 30)
    rock(mid, x, FLOOR + 6, rx, FLOOR + 6 - y + 1, i % 2 ? CLIFF : CLIFF_D, seed + i * 13, { facet: 7, cap: LEAF, sharp: 5 })
    clump(mid, x - rx, FLOOR + 5, 8, 6, LIME, seed + i, { leaf: 3, ragged: 0.7 })
    fernBush(mid, x + rx + 2, FLOOR + 6, 9, FERN, seed + i + 3)
  }
  // Posaderos altos: troncos con rama en cruz; los alternos sostienen un nido.
  for (const [i, q] of D.highPerches.entries()) {
    const x = Math.round(w * (q[0] ?? 0))
    const y = q[1] ?? 0
    trunk(mid, x + 5, y - 7, FLOOR + 5, 5, BARK, seed + i * 5, { moss: LEAF, flare: 1.8 })
    limb(mid, [[x + 7, y + 7], [x - 2, y + 2], [x - 15, y + 1]], 4, 2, BARK, seed + i, {})
    limb(mid, [[x + 4, y + 9], [x + 11, y + 2], [x + 16, y + 1]], 3, 1.6, BARK, seed + i + 2, {})
    clump(mid, x - 17, y - 1, 6, 4, i % 2 ? LEAF : LIME, seed + i + 21, { leaf: 3, ragged: 0.8 })
    clump(mid, x + 18, y, 6, 4, LEAF, seed + i + 31, { leaf: 3, ragged: 0.8 })
    clump(mid, x + 6, y - 11, 8, 5, LEAF_D, seed + i + 41, { leaf: 3, ragged: 0.8 })
    if (i % 2 === 0) nest(mid, x - 5, y + 1, 17, seed + i, false)
  }
  nest(mid, Math.round(w * 0.43), FLOOR + 3, 24, seed + 77, true)
  for (const x of spread(w - 30, Math.round(w / 40), rngOf(seed + 17))) tuft(mid, 15 + x, ground(x) + 4, 9, 6, TURF, Math.round(x), { spread: 0.7 })
  walkRail(mid, w)
  gradePhase(mid, phase)
  if (lit) for (const q of D.highPerches) {
    // Farolillos cálidos en cada posadero.
    const x = Math.round(w * (q[0] ?? 0)) + 12
    const y = (q[1] ?? 0) + 8
    mid.glow(x, y, 22, 20, rgb('#ffcf6a'), 0.5)
    mid.rect(x - 1, y - 2, 3, 4, rgb('#fff2b0'))
    mid.rect(x - 1, y - 3, 3, 1, rgb('#4a3a30'))
    mid.life.push(motion('glow', x, y, 40, 36, '#ffcf6a', { s: 10 + x % 5 }))
  }
  out.still(mid, 1)
  yield

  // ------------------------------------------------ fachada
  const front = new Painter(w, GAME_HEIGHT)
  const iron = new Painter(w, GAME_HEIGHT)
  arcade(iron, front, w, cols, false)
  front.over(iron)
  for (const [i, x] of cols.entries()) {
    const edge = i === 0 || i === cols.length - 1
    if (edge) rock(front, x, FLOOR + 12, 11, 9, CLIFF_D, i + 3, { facet: 5, cap: LEAF })
    else if (i % 2) clump(front, x, FLOOR + 6, 7, 6, LEAF, seed + i, { leaf: 3, ragged: 0.7, dots: PINK, dotAmount: 0.15 })
  }
  const vines = new Painter(w, GAME_HEIGHT)
  hangings(vines, cols, seed)
  // Vegetación baja del borde.
  const herbs = new Painter(w, GAME_HEIGHT)
  for (const x of spread(w - 40, Math.round(w / 70), rngOf(seed + 29))) {
    if (hash(Math.round(x), 9) > 0.5) fernBush(herbs, 20 + x, GAME_HEIGHT + 1, 11, FERN, Math.round(x))
    else clump(herbs, 20 + x, GAME_HEIGHT, 11, 6, LEAF, Math.round(x), { leaf: 3, ragged: 0.7, dots: PINK, dotAmount: 0.15 })
  }
  if (w > 220) cycad(herbs, 8, GAME_HEIGHT - 6, 22, FERN, OAK, seed + 5)
  gradePhase(front, phase)
  gradePhase(herbs, phase)
  gradePhase(vines, phase)
  // Farol colgado de la clave de cada arco.
  for (let i = 1; i < cols.length; i++) {
    const x = Math.round(((cols[i - 1] ?? 0) + (cols[i] ?? 0)) / 2)
    const v = bayAt(x, cols)
    if (!v) continue
    const y = Math.round(archAt(x, v)) + 2
    front.begin()
    front.rect(x, y, 1, 3, tone(STEEL, 0))
    front.rect(x - 2, y + 3, 5, 1, tone(AMBER, 0.3))
    front.rect(x - 1, y + 4, 3, 4, lit ? rgb('#fff2b0') : tone(AMBER, 0.75))
    front.put(x, y + 8, tone(AMBER, 0))
    front.end({ ink: 0.5, shadow: 0 })
    if (lit) front.life.push(motion('glow', x, y + 6, 54, 46, '#ffcf6a', { s: i * 2 }))
  }
  out.still(front, 2)
  out.swing(vines, 2, CORNICE, 2.2, seed + 4)
  out.swing(herbs, 2, GAME_HEIGHT, 1.2, seed + 9)
}

/** Suelo de la pasarela: tablones colgados de tirantes, a la altura del paseo. */
function walkway(p: Painter, w: number, lit: boolean): void {
  const y = WALK
  for (let x = 14; x < w; x += 30) cable(p, x, y, x + 6, y - 46, 0, [96, 84, 76], 0.7)
  if (styleNow() !== 'timber') return styledDeck(p, 0, w, y)
  p.begin()
  p.area(0, y, w, y + 4, (x, yy) => (yy === y ? tone(PINE, 0.7) : tone(PINE, (x % 6 === 0 ? -0.85 : 0) - (yy - y) * 0.18)))
  p.end({ ink: 0.55, shadow: 0.25 })
  if (lit) for (let x = 24; x < w; x += 44) p.rect(x, y - 1, 2, 1, rgb('#fff2b0'))
}

/** Barandilla de cuerda por delante del público, con sus pilotes. */
function walkRail(p: Painter, w: number): void {
  const y = WALK
  if (styleNow() !== 'timber') {
    for (let x = 11; x < w; x += 44) post(p, x, y + 3, FLOOR + 4, 2, pileRamp(BARK), { end: { ink: 0.6, shadow: 0 } })
    return styledRail(p, 0, w, y - 8, false, false)
  }
  for (let x = 11; x < w; x += 44) post(p, x, y - 8, FLOOR + 4, 2, BARK, { kind: 'wood', end: { ink: 0.6, shadow: 0 } })
  for (let x = 11; x < w - 4; x += 44) for (const o of [-7, -4]) cable(p, x + 1, y + o, Math.min(w, x + 44), y + o, 1.6, [226, 200, 146])
}
