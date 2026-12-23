import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import { AMBER, awning, ball, bar, barrel, board, cable, CONCRETE, crate, DARK_STEEL, dome, GLASS, LIT, OAK, pane, PINE, poly, post, rail, roof, STEEL, truss, WHITE } from '../art/build'
import { treeFern } from '../art/flora'
import { clump, mass, rock, spread, tuft } from '../art/nature'
import { clamp, Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'
import { emblem } from '../Crest'
import {
  backTrees, BARK, BULB, CLIFF, CORAL, CREAM, deck, EDGE, edged, FEET, FOAM, GREEN, isLit, LEAF, LEAF_D, LIGHTS, LIME, PINK, promenadeRail, RED, SAND, smallBench, spill, STONE, streetLamp, TEAL, TURF, VERDIGRIS, WATER, YEL,
} from './parkKit'
import { landDivider, landFlora, landFore, landGround, landWall } from './LandArt'
import { PlotBuilder, type PlotSpec } from './PlotArt'
import { beachHuts, boathouse, boatKiosk, buoy, controlCabin, hangar, keeperHouse, motorLaunch, openSea, rangerStation, rowboat } from './HarborArt'

// ------------------------------------------------------------------ mirador del final

/**
 * Final del parque: casetas de playa, puerto con cobertizo y casa del farero, y lo que añade cada nivel —la
 * estación de guardaparques con su torre, y el aeródromo—. Si sobra sitio, tierra virgen por poblar.
 */
export function* endSteps(s: PlotSpec, out: PlotBuilder, base: number): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const E = EDGE
  const wild = Math.max(0, w - base)
  const x0 = wild > 60 ? wild : 0
  // De derecha a izquierda: faro, casa, cobertizo y muelle de la lancha; lo demás se reparte antes.
  const port = w - 372
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 6, port - 6, seed + 3, Math.round(port / 34))
  for (const [d, h] of [[128, 50], [204, 58], [292, 54]] as const) treeFern(trees, w - 372 + d, FEET, h, LIME, BARK, seed + d)
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  openSea(back, port, w, FEET, seed + 1)
  if (x0 > 0) deck(back, 0, x0, FEET)
  let x = x0 + 18
  beachHuts(back, x, FEET)
  x += 112
  if (s.level >= 4) {
    rangerStation(back, x, FEET, on)
    tower(back, x + 116, FEET, on)
    back.life.push(motion('cups', x + 12, FEET - 77, 4, 0, '#e2574c', { c2: '#8a2c30', s: 2, z: 0 }), motion('beacon', x + 116, FEET - 96, 14, 0, '#ff5a3c', { c2: '#ffe0b0', s: 4, z: 0 }))
    if (on) back.life.push(motion('glow', x + 116, FEET - 71, 60, 34, '#ffe9a8', { s: 1, z: 0 }), motion('glow', x + 70, FEET - 10, 54, 30, '#ffcf7a', { s: 3, z: 0 }))
    x += 150
  }
  yield
  if (s.level >= 5) {
    hangar(back, x, FEET, on)
    controlCabin(back, x + 110, FEET, on)
    heliport(back, x + 200, FEET, on)
    back.life.push(
      motion('rotor', x + 191, FEET - 54, 41, 0, '#4a5870', { c2: '#8a9ab0', s: 0, z: 0 }), motion('flag', x + 253, FEET - 40, 13, 5, '#f07a3c', { c2: '#fff0dc', s: 6, z: 0 }),
      motion('vane', x + 135, FEET - 60, 6, 0, '#e8eef4', { c2: '#9aa8b8', s: 3, z: 0 }), motion('beacon', x + 117, FEET - 63, 14, 0, '#5affa0', { c2: '#ffffff', s: 1, z: 0 }),
    )
    if (on) back.life.push(motion('glow', x + 52, FEET - 16, 86, 40, '#ffcf7a', { s: 6, z: 0 }), motion('glow', x + 126, FEET - 36, 46, 26, '#ffe9a8', { s: 8, z: 0 }))
  }
  boatKiosk(back, port - 58, FEET, on)
  smallBench(back, port - 12)
  boathouse(back, port + 124, FEET, on)
  keeperHouse(back, w - 128, FEET, on)
  lighthouse(back, w - 38, FEET + 1, on)
  // Muelle de la lancha: pilotes con farolillos.
  for (const d of [16, 56, 104]) {
    post(back, port + d, FEET - 9, FEET + 1, 3, BARK, { kind: 'wood', cap: true })
    back.rect(port + d - 1, FEET - 12, 3, 3, on ? BULB : tone(AMBER, 0.4))
  }
  gradeLit(back, s.phase, LIGHTS)
  back.life.push(
    motion('glint', port + 10, FEET - 15, 110, 12, '#f4feff', { s: seed + 4, z: 0 }), motion('smoke', w - 112, FEET - 64, 6, 20, '#ffffff', { c2: '#d4dce8', s: 5, z: 0 }),
    motion('bird', port - 40, 34, 420, 10, '#ffffff', { s: 4, z: 0 }), motion('flag', port + 169, FEET - 74, 12, 6, '#2f86c8', { c2: '#1f62a0', s: 2, z: 0 }),
  )
  if (on) back.life.push(motion('beam', w - 38, FEET - 78, 190, 26, '#fff2b8', { s: 0, z: 0 }), motion('glow', w - 38, FEET - 78, 46, 40, '#fff2b8', { s: 4, z: 0 }), motion('glow', w - 90, FEET - 16, 80, 40, '#ffcf7a', { s: 2, z: 0 }))
  out.still(back, 0)
  // La lancha del parque, mecida en su amarre.
  const launch = new Painter(w, GAME_HEIGHT)
  motorLaunch(launch, port + 26, FEET - 1)
  gradePhase(launch, s.phase)
  out.swing(launch, 0, FEET - 1, 1.3, seed + 6)
  yield
  if (x0 > 0) {
    // Parcelas por poblar: hábitats sin cerca, jalonados con estacas y cuerda.
    const n = Math.max(1, Math.round(x0 / 250))
    const pw = x0 / n
    const kinds = ['forest', 'water', 'rocky', 'plains', 'forest', 'swamp'] as const
    for (let i = 0; i < n; i++) {
      const z = { x0: 0, x1: Math.ceil(pw), habitat: kinds[(i + seed) % kinds.length] ?? 'forest', fence: 1, seed: seed * 3 + i * 17 }
      const a = new Painter(z.x1, GAME_HEIGHT)
      const l = new Painter(z.x1, GAME_HEIGHT)
      const r = new Painter(z.x1, GAME_HEIGHT)
      const c = new Painter(z.x1, GAME_HEIGHT)
      const f = new Painter(z.x1, GAME_HEIGHT)
      const at = Math.round(i * pw)
      promenadeRail(a, 0, z.x1, FEET - 8, on)
      landWall(a, z)
      gradePhase(a, s.phase)
      out.still(a, 1, at)
      yield
      landFlora(l, r, c, z)
      for (const q of [l, r]) {
        gradePhase(q, s.phase)
        out.swing(q, 1, GROUND_Y + 3, 1.9, z.seed + (q === l ? 0 : 2), at)
      }
      landGround(c, z)
      stakes(c, 14, z.x1 - 14)
      gradePhase(c, s.phase)
      out.still(c, 1, at)
      yield
      landFore(f, z)
      gradePhase(f, s.phase)
      out.still(f, 2, at)
      yield
    }
  }
  // Playa y embarcadero.
  const beach = edged(w)
  const shore = (px: number): number => FEET + 2 + Math.sin(px * 0.04 + seed) * 1.4
  mass(beach, E + x0, beach.w, shore, GAME_HEIGHT, SAND, { relief: 9, seed: seed + 5 })
  if (x0 === 0 && (s.prev === 'genomics' || s.prev === 'heritage')) spill(beach, E, -1, SAND, seed + 6)
  const sea = E + port - 40
  beach.area(E + x0 + 20, 118, beach.w, GAME_HEIGHT, (px, y) => {
    const edge = 121 + Math.sin(px * 0.05 + seed) * 3 + clamp((sea - px) / 46, 0, 1) * 22
    if (y < edge) return null
    const k = y - edge
    return k < 2 ? FOAM : tone(WATER, 0.55 - k * 0.05 + (Math.abs(beach.noise(px, y * 2.6, 12, 5) - 0.5) < 0.05 ? 0.4 : 0))
  })
  // Muelle de madera que entra en el agua hacia el espectador.
  const px0 = sea + 26
  for (const d of [4, 32, 60, 88, 112]) post(beach, px0 + d, 120, 140, 4, BARK, { kind: 'wood' })
  beach.begin()
  beach.area(px0, 112, px0 + 120, 120, (px, y) => (y < 113 ? tone(PINE, 0.75) : y < 117 ? tone(PINE, ((px - px0) % 8 === 0 ? -0.7 : 0.1) + (hash(Math.floor((px - px0) / 8), 3) - 0.5) * 0.5) : tone(OAK, -0.4)))
  beach.end({ ink: 0.6, shadow: 0.35 })
  rail(beach, px0 + 96, px0 + 118, 112, 24, PINE, 11, { ink: 0.5, shadow: 0.15 }, 2)
  buoy(beach, px0 + 306, 139, CORAL)
  buoy(beach, px0 + 366, 136, AMBER)
  barrel(beach, px0 + 10, 112, 13, 17, OAK, { wood: true, hoops: DARK_STEEL })
  crate(beach, px0 + 24, 112, 14, 13, PINE, 4)
  // Playa: tumbonas, toallas, castillo, balón y kayak; una sola sombrilla, donde no tapa ningún edificio.
  if (s.level >= 4) umbrella(beach, E + x0 + 264, 130, CORAL)
  for (const [k, r] of [TEAL, YEL, PINK, NAVY_SHADE, CORAL, TEAL].entries()) {
    const ux = E + x0 + 30 + k * 96
    if (ux > E + port - 110) break
    if (k % 3 === 0) lounger(beach, ux, 128, r)
    else if (k % 3 === 1) sandcastle(beach, ux + 10, 127)
    else towel(beach, ux, 124, r)
  }
  for (const [k, q] of spread(90, 5, rngOf(seed + 9)).entries()) tuft(beach, E + x0 + 14 + q, 116 + k * 4, 10, 5, TURF, seed + k, { spread: 0.7 })
  gradePhase(beach, s.phase)
  beach.life.push(motion('foam', sea - 10, 121, E + w - sea, 3, '#f4feff', { s: seed }), motion('crab', E + x0 + 74, 135, 60, 0, '#e8604a', { s: 7 }), motion('glint', sea, 126, E + w - sea, 11, '#f4feff', { s: seed + 2 }))
  out.still(beach, 1, -E)
  // Bote de remos amarrado al muelle.
  const boat = edged(w)
  rowboat(boat, px0 + 156, 136, TEAL)
  cable(boat, px0 + 118, 113, px0 + 160, 108, 5, [226, 206, 160])
  gradePhase(boat, s.phase)
  out.swing(boat, 1, 136, 1.6, seed + 8, -E)
  yield
  const front = edged(w)
  if (x0 === 0 && s.prev === 'land') landDivider(front, E, s.fenceL, on)
  // Farolas entre edificio y edificio.
  for (const q of s.level >= 5 ? [121, 386, 538] : [121]) streetLamp(front, E + x0 + q, GAME_HEIGHT - 3, on, seed + q)
  for (const [dx, ww, h] of [[6, 16, 12], [58, 11, 8]] as const) rock(front, E + w - dx, GAME_HEIGHT + 1, ww, h, CLIFF, seed + dx, { facet: 6, cap: dx === 6 ? LEAF : undefined })
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -E)
}

/** Faro de piedra encalada con franjas y linterna de cobre (9 m). */
function lighthouse(p: Painter, x: number, B: number, on: boolean): void {
  p.begin()
  p.area(x - 14, B - 70, x + 15, B, (px, y) => {
    const v = (y - B + 70) / 70
    const hw = 7.5 + v * 5.5
    const u = (px - x) / hw
    if (Math.abs(u) > 1) return null
    const band = Math.floor((v * 5 + u * 0.12) % 2)
    return tone(band ? RED : CREAM, 0.45 - u * 0.7 + p.relief(px, y, 5, 9) * 0.5)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  for (const [dy, dx] of [[56, 2], [36, -3], [18, 1]] as const) pane(p, x + dx - 1, B - dy, 4, 6, { frame: STONE, lit: on, arched: true })
  p.begin()
  p.rect(x - 11, B - 73, 23, 3, tone(STONE, 0.5))
  p.end({ ink: 0.55, shadow: 0.3 })
  rail(p, x - 10, x + 9, B - 73, 5, WHITE, 5, { ink: 0.35, shadow: 0 })
  p.begin()
  p.area(x - 5, B - 84, x + 6, B - 73, (px) => ((px - x + 5) % 5 === 0 ? tone(DARK_STEEL, 0.2) : on ? BULB : tone(GLASS, 0.5)))
  p.end({ ink: 0.5, shadow: 0 })
  dome(p, x, B - 84, 7, 6, VERDIGRIS, { ribs: 3, rings: 1 })
  post(p, x, B - 95, B - 90, 1, DARK_STEEL)
  clump(p, x - 13, B, 8, 5, LEAF, 5, { leaf: 3, dots: YEL, dotAmount: 0.15 })
}

function umbrella(p: Painter, x: number, base: number, r: Ramp): void {
  post(p, x, base - 44, base, 2, WHITE)
  awning(p, x - 17, x + 18, base - 52, 9, r, CREAM, { stripe: 7, flare: 4 })
  lounger(p, x + 7, base, r)
}

/** Tumbona de madera con colchoneta y su toalla. */
function lounger(p: Painter, x: number, base: number, r: Ramp): void {
  for (const d of [6, 32]) post(p, x + d, base - 6, base, 2, OAK, { kind: 'wood' })
  bar(p, x + 1, base - 6, x + 36, base - 6, 1.8, PINE)
  bar(p, x + 34, base - 6, x + 46, base - 20, 1.8, PINE)
  p.begin()
  p.area(x + 1, base - 22, x + 46, base - 7, (px, y) => {
    const k = px - x
    const t = k < 33 ? base - 10 : base - 10 - (k - 33) * 1.15
    return y < t || y > t + 2.6 ? null : tone(k % 8 < 4 ? r : CREAM, 0.5 - (y - t) * 0.25)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
}

/** Castillo de arena con foso, cubo y pala, y el balón al lado. */
function sandcastle(p: Painter, x: number, base: number): void {
  const wet = ramp('#d8a860', 0.95, '#6a4028', '#fff0c0')
  for (const [d, h, ww] of [[-13, 11, 9], [13, 12, 9], [0, 18, 13]] as const) {
    p.begin()
    p.area(x + d - ww / 2, base - h - 3, x + d + ww / 2 + 1, base, (px, y) => (y < base - h && (px - Math.round(x + d - ww / 2)) % 4 > 1 ? null : tone(wet, 0.35 - (px - x - d) * 0.09 + (p.noise(px, y, 3, 4) - 0.5) * 0.6)))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  mass(p, x - 22, x + 23, (px) => base - 5 + Math.abs(px - x) * 0.12, base + 1, wet, { relief: 4, seed: 3 })
  p.rect(x - 1, base - 11, 3, 6, tone(wet, -0.8))
  p.line(x, base - 22, x, base - 29, 1, tone(OAK, -0.2))
  p.rect(x + 1, base - 29, 6, 4, tone(RED, 0.3))
  barrel(p, x + 27, base, 7, 7, TEAL)
  ball(p, x - 32, base - 5, 6, 6, WHITE, { gloss: 0.4, tex: (_, __, dx, dy) => (Math.floor((Math.atan2(dy, dx) + 3.2) * 0.96) % 2 ? -0.55 : 0.2) })
}

/** Toalla extendida, con libro, sombrero y crema. */
function towel(p: Painter, x: number, base: number, r: Ramp): void {
  poly(p, [[x, base], [x + 9, base - 8], [x + 58, base - 8], [x + 53, base]], (px) => tone((px - x) % 12 < 6 ? r : CREAM, 0.4))
  p.begin()
  p.area(x + 38, base - 13, x + 54, base - 4, (px, y) => (Math.hypot((px - x - 46) / 7.5, (y - base + 6) / 2.4) < 1 || Math.hypot((px - x - 46) / 4, (y - base + 9) / 4) < 1 ? tone(PINE, y > base - 8 && y < base - 5 && Math.abs(px - x - 46) < 5 ? -0.5 : 0.6) : null))
  p.end({ ink: 0.55, shadow: 0.25 })
  p.begin()
  p.rect(x + 15, base - 7, 9, 4, tone(CORAL, 0.2))
  p.rect(x + 19, base - 7, 1, 4, tone(CREAM, 0.7))
  p.end({ ink: 0.5, shadow: 0.2 })
}

/** Estacas con cuerda y cartel: aquí irá el próximo recinto. */
function stakes(p: Painter, x0: number, x1: number): void {
  const y = GROUND_Y + 6
  for (let x = x0; x < x1; x += 34) {
    post(p, x, y - 19, y, 3, PINE, { kind: 'wood' })
    p.rect(x - 1, y - 21, 3, 3, tone(CORAL, 0.2))
    if (x + 34 < x1) cable(p, x + 1, y - 16, x + 34, y - 16, 3, [236, 214, 160])
  }
  const c = Math.round((x0 + x1) / 2)
  for (const d of [-14, 14]) post(p, c + d, y - 34, y + 2, 3, OAK, { kind: 'wood' })
  board(p, c - 19, y - 42, 39, 22, PINE, OAK)
  // Huella de tres dedos pintada en el tablero.
  for (const [dx, dy, r] of [[0, 5, 4], [-6, -3, 2.4], [0, -5, 2.6], [6, -3, 2.4]] as const) for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) if (Math.hypot(i, j * 0.8) < r) p.put(c + dx + i, y - 31 + dy + j, tone(OAK, -0.7))
}

const NAVY_SHADE = ramp('#3f7fc0', 1, '#1a2c5a', '#cfe8ff')

/** Torre de observación: celosía de acero, mirador acristalado de 2,3 m y tejadillo. */
function tower(p: Painter, x: number, B: number, lit: boolean): void {
  truss(p, x - 9, B - 58, x - 13, B, 4, 5, STEEL, 9)
  truss(p, x + 9, B - 58, x + 13, B, 4, 5, STEEL, 9)
  for (let y = B - 8; y > B - 56; y -= 13) {
    bar(p, x - 11, y, x + 10, y - 12, 1.2, STEEL, { ink: 0.4, shadow: 0 })
    bar(p, x + 11, y, x - 10, y - 12, 1.2, STEEL, { ink: 0.4, shadow: 0 })
  }
  // Ascensor central.
  p.begin()
  p.rect(x - 2, B - 58, 5, 58, tone(GLASS, -0.3))
  p.rect(x - 2, B - 58, 1, 58, tone(GLASS, 0.7))
  p.rect(x - 1, B - 34, 3, 7, tone(AMBER, 0.2))
  p.end({ ink: 0.5, shadow: 0 })
  poly(p, [[x - 13, B - 57], [x + 13, B - 57], [x + 19, B - 64], [x - 19, B - 64]], CONCRETE)
  p.begin()
  p.area(x - 18, B - 78, x + 19, B - 64, (px, y) => {
    if ((px - x + 18) % 7 === 0) return tone(DARK_STEEL, 0.2)
    if (y === B - 65) return tone(DARK_STEEL, 0)
    return tone(lit ? LIT : GLASS, lit ? 0.6 - (y - B + 78) * 0.06 : -0.2 + ((px + y) % 13 < 4 ? 0.6 : 0))
  })
  p.end()
  // Guarda con prismáticos.
  p.rect(x + 4, B - 73, 3, 3, tone(ramp('#c68a56'), 0.2))
  p.rect(x + 3, B - 74, 5, 1, tone(OAK, 0))
  p.rect(x + 3, B - 70, 5, 5, tone(GREEN, 0))
  p.rect(x + 7, B - 72, 2, 1, tone(DARK_STEEL, -0.6))
  rail(p, x - 20, x + 20, B - 68, 4, WHITE, 5, { ink: 0.35, shadow: 0 })
  roof(p, x - 21, x + 21, B - 87, B - 77, 14, 'metal', TEAL, { seed: 3 })
  post(p, x, B - 95, B - 87, 1, STEEL)
  p.rect(x - 1, B - 96, 3, 2, rgb(lit ? '#ff6a4a' : '#c8402c'))
  clump(p, x - 13, B, 7, 5, LEAF, 31, { leaf: 3 })
  clump(p, x + 13, B, 7, 5, LEAF_D, 32, { leaf: 3 })
}

/** Helipuerto elevado con el helicóptero ligero del parque (9 m ≈ 82 px con palas). */
function heliport(p: Painter, x: number, B: number, lit: boolean): void {
  for (const dx of [-40, -14, 14, 40]) truss(p, x + dx, B - 13, x + dx, B, 4, 4, DARK_STEEL, 6)
  p.begin()
  p.area(x - 50, B - 18, x + 51, B - 12, (px, y) => {
    const k = y - B + 18
    if (k === 0) return tone(CONCRETE, 0.7)
    if (k < 3) return Math.abs(px - x) > 36 ? tone(AMBER, (px + y) % 6 < 3 ? 0.3 : -0.9) : tone(CONCRETE, 0.1)
    return tone(DARK_STEEL, (px - x + 50) % 9 === 0 ? -0.6 : 0)
  })
  p.end()
  for (const dx of [-49, 49]) p.rect(x + dx - 1, B - 21, 3, 3, rgb(lit ? '#6affc8' : '#3f9a7a'))
  const y = B - 34
  // Patines y crucetas.
  bar(p, x - 27, y + 14, x + 10, y + 14, 1.4, DARK_STEEL)
  for (const dx of [-17, 0]) bar(p, x + dx, y + 13, x + dx + 2, y + 6, 1.2, DARK_STEEL, { ink: 0.4, shadow: 0 })
  // Botalón, deriva y rotor de cola.
  poly(p, [[x + 2, y - 6], [x + 40, y - 6], [x + 42, y - 3], [x + 2, y + 4]], (px, yy) => tone(AMBER, 0.3 - (yy - y + 6) * 0.13 - (px > x + 22 && px < x + 26 ? 0.8 : 0)))
  poly(p, [[x + 34, y - 6], [x + 41, y - 17], [x + 46, y - 17], [x + 42, y - 4]], TEAL)
  poly(p, [[x + 26, y - 4], [x + 35, y - 4], [x + 33, y - 1], [x + 24, y - 1]], TEAL)
  p.begin()
  p.rect(x + 42, y - 17, 1, 14, tone(WHITE, 0.4))
  p.end({ ink: 0.4, shadow: 0 })
  // Cabina: burbuja delantera, puerta de altura de visitante y franja turquesa.
  ball(p, x - 11, y - 1, 18, 11, AMBER, { gloss: 0.5 })
  p.begin()
  p.area(x - 30, y - 11, x - 9, y + 5, (px, yy) => {
    const u = (px - x + 12) / 18
    const v = (yy - y + 1) / 10.4
    if (u * u + v * v > 1 || px > x - 15 + (yy - y) * 0.3) return null
    return tone(lit ? LIT : GLASS, 0.1 - v * 0.3 + (Math.abs(px - x + 25 - (yy - y) * 0.4) < 1.6 ? 0.8 : 0))
  })
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.rect(x - 12, y - 8, 9, 8, tone(lit ? LIT : GLASS, 0.2))
  p.rect(x - 12, y - 8, 3, 3, tone(GLASS, 0.9))
  p.end({ ink: 0.5, shadow: 0 })
  for (let i = -26; i < 6; i++) if (p.has(x + i, y + 4)) p.rect(x + i, y + 3, 1, 2, tone(TEAL, 0.1 - i * 0.012))
  emblem(p, x + 1, y - 2, 2)
  // Mástil, cabeza del rotor y palas.
  post(p, x - 9, y - 18, y - 10, 3, STEEL)
  ball(p, x - 9, y - 18, 4, 2, DARK_STEEL)
  // Manga de viento.
  post(p, x + 52, B - 40, B, 1, WHITE)
}
