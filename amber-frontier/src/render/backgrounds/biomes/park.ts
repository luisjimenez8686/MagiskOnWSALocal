import { GAME_HEIGHT, GROUND_Y } from '../../../game/config'
import { AMBER, awning, bar, board, cable, dome, door, GLASS, OAK, pane, PINE, post, rail, roof, STEEL, tent, truss, wall, WHITE } from '../../art/build'
import { broadleaf, cycad, fernBush, treeFern } from '../../art/flora'
import { clump, ground, mass, rock, spread, tuft, water } from '../../art/nature'
import { ramp, rgb, tone, type Painter } from '../../art/Painter'
import { motion } from '../../Motion'
import { meadow, MID_BASE, SKY, W, wave, WILD_SCENE, windy, type Env, type Recipe } from '../biomeKit'
import { BARK, BARK_RED, FERN, flower, LEAF, LEAF_DEEP, LEAF_WARM, MOSS, STONE, woods } from './valley'

const LAWN = ramp('#6aa644', 0.95)
const CANVAS = ramp('#dcc08a')
const LAGOON = ramp('#3fa4cc', 1, '#124a80', '#ffffff')
const BEAM = ramp('#c3ccd6', 0.9, '#46587c', '#ffffff')
/** Suelo de los edificios del horizonte. Ahí la escala es de 4,5 px por metro (una persona mide 8 px). */
const BASE = 100
/** Carril del monorraíl: el tren de `SanctuaryRenderer` corre justo encima. */
export const BEAM_Y = BASE - 51
const POLES = [180, 230, 280, 420, 460] as const
const PYLONS = [10, 70, 130, 190, 250, 310, 370, 430] as const

function cabin(p: Painter, x: number, e: Env): void {
  wall(p, x - 13, BASE - 12, x + 14, BASE + 1, 'log', PINE, { size: 3, eave: 3, seed: x })
  roof(p, x - 16, x + 16, BASE - 22, BASE - 12, 5, 'shingle', ramp('#7f4f38'), { seed: x })
  post(p, x + 8, BASE - 26, BASE - 19, 3, STONE)
  door(p, x - 5, BASE + 1, 4, 9, OAK, { frame: OAK })
  pane(p, x + 3, BASE - 9, 6, 4, { lit: e.lit, cols: 2, frame: WHITE })
}

/** Centro de visitantes: gran cúpula acristalada con un bosque dentro, sobre un zócalo con entrada. */
function visitorDome(p: Painter, x: number, e: Env): void {
  const leaf = ramp('#4f9a4a')
  dome(p, x, BASE - 5, 31, 25, GLASS, {
    ribs: 9,
    rings: 4,
    lit: e.lit,
    inside: (px, py) => {
      const v = p.noise(px, py, 5, 9)
      const h = 9 + p.noise(px, 0, 7, 4) * 13
      return BASE - 5 - py < h ? tone(leaf, (v - 0.5) * 2) : null
    },
  })
  wall(p, x - 36, BASE - 6, x + 37, BASE + 2, 'panel', WHITE, { size: 9 })
  for (const k of [-26, -17, 17, 26] as const) pane(p, x + k - 2, BASE - 4, 5, 3, { lit: e.lit })
  roof(p, x - 11, x + 11, BASE - 13, BASE - 8, 9, 'metal', AMBER)
  door(p, x, BASE + 2, 9, 9, WHITE, { double: true, glass: 0.8, lit: e.lit, frame: AMBER })
}

/** Torre mirador con ascensor, anillo acristalado y antena. */
function tower(p: Painter, x: number, e: Env): void {
  truss(p, x, BASE + 1, x, BASE - 55, 13, 6, STEEL, 6)
  post(p, x, BASE - 55, BASE + 1, 3, WHITE, { bands: 5 })
  bar(p, x, BASE - 76, x, BASE - 65, 1.4, STEEL)
  p.begin()
  p.area(x - 14, BASE - 66, x + 15, BASE - 53, (px, py) => {
    const t = (py - (BASE - 66)) / 13
    const hw = t < 0.25 ? 5 + t * 24 : t < 0.72 ? 13 : 13 - (t - 0.72) * 30
    const u = (px - x) / hw
    if (Math.abs(u) > 1) return null
    if (t > 0.27 && t < 0.62) return tone(e.lit ? ramp('#ffcf6a') : GLASS, (px + 60) % 5 === 0 ? -0.7 : -0.1 - u * 0.4 + (t < 0.4 ? 0.4 : 0))
    return tone(WHITE, 0.25 - u * 0.6 - (t > 0.62 ? 0.35 : 0))
  })
  p.end()
  rail(p, x - 13, x + 12, BASE - 63, 4, STEEL, 5)
}

const GRASS = ramp('#6fae48', 0.9)
const CYAN = rgb('#7fe8ff')
const TRAVERTINE = ramp('#e2cfa6', 1, '#5a4460', '#fffdf0')
const BRONZE = ramp('#c08a3e', 1, '#4a2438', '#ffe9a8')
const VET = ramp('#3fae8c', 0.95, '#1c4a5a', '#e4fff0')
/** Eje de la Clínica, de la torre de Genómica y del monumento de la Reserva. */
const CLINIC_X = 449
const GENE_X = 141
const ARCH_X = 17

/** (L4·63) Clínica Veterinaria (12 m): nave clara con cruz, portón para animales grandes y establo de cuarentena. */
function clinic(p: Painter, e: Env): void {
  const x = CLINIC_X
  wall(p, x - 24, BASE - 15, x + 12, BASE + 2, 'siding', WHITE, { size: 3, eave: 2, seed: 5 })
  roof(p, x - 27, x + 15, BASE - 24, BASE - 15, 7, 'metal', VET, { seed: 5 })
  // Portón corredero con su cruz y ventanas de los boxes.
  door(p, x - 14, BASE + 2, 13, 13, VET, { frame: OAK })
  p.rect(x - 16, BASE - 6, 5, 1, tone(WHITE, 0.8))
  p.rect(x - 14, BASE - 8, 1, 5, tone(WHITE, 0.8))
  for (const k of [-3, 5]) pane(p, x + k, BASE - 10, 5, 5, { lit: e.lit, cols: 2, frame: VET })
  // Establo de cuarentena, con media puerta.
  wall(p, x + 13, BASE - 11, x + 27, BASE + 2, 'plank', PINE, { size: 3, eave: 2, seed: 8 })
  roof(p, x + 11, x + 29, BASE - 17, BASE - 11, 3, 'shingle', ramp('#7f4f38'), { seed: 8 })
  p.rect(x + 17, BASE - 7, 6, 4, tone(OAK, -0.9))
  p.rect(x + 17, BASE - 3, 6, 5, tone(VET, 0.1))
  // Mástil con el rótulo redondo: cruz blanca sobre verde.
  post(p, x - 28, BASE - 30, BASE + 2, 1, STEEL)
  p.begin()
  p.area(x - 33, BASE - 37, x - 22, BASE - 26, (px, y) => {
    const dx = Math.abs(px - x + 28)
    const dy = Math.abs(y - BASE + 32)
    if (Math.hypot(dx, dy) > 4.6) return null
    return (dx < 1 && dy < 3) || (dy < 1 && dx < 3) ? tone(WHITE, 0.95) : tone(VET, 0.35 - (y - BASE + 32) * 0.08)
  })
  p.end({ ink: 0.5, shadow: 0.1 })
}

/** (L4·64) Nv. 7: torre de Genómica (14 m) con la doble hélice dentro y dos alas de cubierta verde. */
function geneTower(p: Painter, e: Env): void {
  const x = GENE_X
  for (const d of [-1, 1]) {
    const a = x + d * 21
    wall(p, a - 14, BASE - 15, a + 14, BASE + 2, 'panel', WHITE, { size: 6, eave: 2, seed: 3 + d })
    mass(p, a - 16, a + 17, (px) => BASE - 19 - 3 * (1 - Math.pow((px - a) / 17, 2)), BASE - 14, GRASS, { relief: 4, seed: 5 + d })
    pane(p, a - 11, BASE - 11, 22, 4, { lit: e.lit, cols: 5, frame: WHITE })
  }
  const top = BASE - 62
  const air = e.lit ? ramp('#2f6f9a', 0.9, '#0c2050', '#d8f8ff') : ramp('#a8dcea', 0.9, '#2f6a94', '#ffffff')
  p.begin()
  p.area(x - 9, top, x + 10, BASE + 2, (px, y) => {
    const u = (px - x) / 9
    return Math.abs(u) > 0.9 || (y - top) % 13 === 0 ? tone(WHITE, 0.45 - u * 0.5) : tone(air, 0.4 - u * 0.4 + (px - x === -4 ? 0.6 : 0))
  })
  p.end({ ink: 0.5, shadow: 0.25 })
  dome(p, x, top + 1, 10, 7, GLASS, { ribs: 5, rings: 1, lit: false })
  p.rect(x - 10, top, 21, 2, tone(VET, 0.5))
  post(p, x, top - 13, top - 6, 1, STEEL)
  p.life.push(motion('helix', x, top + 5, 5, 50, '#5ae0ff', { c2: '#c88aff', s: 2 }))
}

/** (L4·64) Nv. 8: arco de la Reserva Patrimonio Mundial (15 m) con la esfera de bronce y sus banderas. */
function worldArch(p: Painter): void {
  const x = ARCH_X
  for (const d of [-1, 1]) wall(p, x + d * 10 - 4, BASE - 50, x + d * 10 + 5, BASE + 2, 'stone', TRAVERTINE, { size: 5, seed: 9 + d })
  p.begin()
  p.area(x - 16, BASE - 60, x + 17, BASE - 48, (px, y) => {
    const k = y - BASE + 60
    return k < 2 ? tone(TRAVERTINE, 0.95) : k > 3 && k < 7 && (px - x + 40) % 4 < 2 ? tone(BRONZE, 0.3) : tone(TRAVERTINE, 0.3 - k * 0.04)
  })
  // Enjutas: la rosca del vano.
  p.area(x - 6, BASE - 48, x + 7, BASE - 40, (px, y) => (Math.hypot(px - x, y - BASE + 41) < 6 ? null : tone(TRAVERTINE, 0.2)))
  p.end({ ink: 0.55, shadow: 0.3 })
  p.begin()
  p.area(x - 7, BASE - 74, x + 8, BASE - 60, (px, y) => {
    const u = (px - x) / 6.4
    const v = (y - BASE + 67) / 6.4
    if (u * u + v * v > 1) return null
    return tone(BRONZE, 0.7 - (u + v) * 0.55 + (Math.abs(v) < 0.1 || Math.abs(u) < 0.1 ? 0.35 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.1 })
  for (const [d, c, c2] of [[-14, '#5aa84a', '#9ad86a'], [14, '#3f8fd0', '#9ad0f4']] as const) {
    post(p, x + d, BASE - 73, BASE - 60, 1, STEEL)
    p.life.push(motion('flag', x + d + 1, BASE - 73, 9, 5, c, { c2, s: d }))
  }
}

/** (L4·64) Nv. 8: globo mirador que sube sobre la Reserva, con su barquilla (mismo aire que las lomas). */
function skyBalloon(p: Painter, x: number, y: number): void {
  const R = 14
  for (const d of [-1, 1]) cable(p, x + d * 7, y + 12, x + d * 3, y + 24, 0, [96, 74, 60])
  p.begin()
  p.area(x - R, y - R, x + R + 1, y + 17, (px, py) => {
    const v = (py - y) / R
    const hw = v < 0.2 ? Math.sqrt(Math.max(0, 1 - Math.pow((v - 0.0) / 1.02, 2))) : Math.sqrt(1 - 0.04) * (1 - Math.pow((v - 0.2) / 1.05, 1.5) * 0.72)
    const u = (px - x) / (R * hw)
    if (Math.abs(u) > 1) return null
    const g = Math.floor((Math.asin(u) / Math.PI + 0.5) * 7)
    return tone(Math.abs(v) < 0.14 ? WHITE : g % 2 ? AMBER : VET, 0.55 - u * 0.6 - v * 0.25)
  })
  p.end({ ink: 0.55, shadow: 0 })
  p.begin()
  p.rect(x - 3, y + 24, 7, 5, tone(OAK, 0.3))
  p.rect(x - 3, y + 24, 7, 1, tone(AMBER, 0.5))
  p.end({ ink: 0.55, shadow: 0 })
}

function horizon(p: Painter, e: Env): void {
  const lv = e.level
  if (lv === WILD_SCENE) return
  // 6: la laguna queda detrás de todo.
  if (lv >= 6) {
    p.begin()
    p.area(104, BASE - 2, 178, BASE + 9, (x, y) => {
      const d = Math.hypot((x - 141) / 36, (y - BASE - 3) / 5) + (p.noise(x, y, 8, 3) - 0.5) * 0.2
      return d > 1 ? null : d > 0.86 ? tone(ramp('#e8d8a8'), 0.2) : tone(LAGOON, 0.45 - d * 0.6 + (p.noise(x, y * 3, 6, 5) > 0.66 ? 0.6 : 0))
    })
    p.end({ ink: 0.25, shadow: 0 })
    p.life.push(motion('glint', 110, BASE + 1, 62, 6, '#ffffff', { s: 3 }), motion('glint', 110, BASE + 1, 62, 6, '#ffffff', { s: 7 }))
  }
  if (lv >= 7) geneTower(p, e)
  if (lv >= 8) worldArch(p)
  if (lv >= 3) for (let i = 0; i < POLES.length; i++) {
    const x = POLES[i] ?? 0
    post(p, x, BASE - 27, BASE + 1, 2, OAK, { kind: 'wood', end: { ink: 0.45, shadow: 0.1 } })
    bar(p, x - 5, BASE - 25, x + 5, BASE - 25, 1.4, OAK, { ink: 0.45, shadow: 0 })
    p.rect(x - 2, BASE - 29, 5, 2, tone(STEEL, 0.4))
    const n = POLES[i + 1]
    if (n && n - x < 60) for (const k of [-5, 5] as const) cable(p, x + k, BASE - 26, n + k, BASE - 26, 5, [52, 58, 78], 0.8)
  }
  for (const [x, w] of [[40, 21], [63, 18], [300, 20]] as const) tent(p, x, BASE + 1, w, 12, CANVAS, { lit: e.lit, seed: x })
  // Fogata del campamento.
  p.begin()
  bar(p, 49, BASE + 1, 54, BASE - 2, 1.4, OAK, undefined, true)
  bar(p, 54, BASE + 1, 49, BASE - 2, 1.4, OAK, undefined, true)
  p.end({ ink: 0.5, shadow: 0 })
  p.life.push(motion('smoke', 52, BASE - 4, 12, 26, '#e8e4e0', { c2: '#cfc8c4', s: 2 }))
  if (lv >= 2) {
    for (const x of [99, 339]) p.life.push(motion('smoke', x, BASE - 27, 14, 18, '#eae6e2', { c2: '#d2ccc8', s: x % 5 }))
    for (let x = 112; x < 170; x += 4) {
      const h = 9 + (x % 3)
      post(p, x, BASE - h, BASE + 1, 3, PINE, { kind: 'wood', end: { ink: 0.45, shadow: 0 } })
    }
    bar(p, 111, BASE - 5, 169, BASE - 5, 1.6, OAK)
    cabin(p, 91, e)
    cabin(p, 331, e)
  }
  if (e.clinic) clinic(p, e)
  if (lv >= 4) visitorDome(p, 205, e)
  if (lv >= 5) {
    tower(p, 257, e)
    for (const x of PYLONS) {
      post(p, x, BASE - 47, BASE + 3, 3, BEAM, { end: { ink: 0.5, shadow: 0.15 } })
      p.begin()
      for (let k = 0; k < 4; k++) p.rect(x - 1 - (3 - k), BASE - 48 + k, 3 + (3 - k) * 2, 1, tone(BEAM, 0.35 - k * 0.3))
      p.end({ ink: 0.5, shadow: 0 })
    }
    p.begin()
    for (let x = 0; x < W; x++) {
      const j = x % 30 === 0
      p.put(x, BEAM_Y, tone(BEAM, 0.95))
      p.put(x, BEAM_Y + 1, tone(BEAM, j ? -0.5 : 0.25))
      p.put(x, BEAM_Y + 2, tone(BEAM, j ? -0.8 : -0.2))
      p.put(x, BEAM_Y + 3, tone(BEAM, -0.75))
    }
    p.end({ ink: 0.55, shadow: 0.2 })
  }
  if (lv >= 6) {
    // Arco de entrada con huesos de ámbar y helipuerto con manga de viento.
    for (const x of [349, 375] as const) {
      wall(p, x - 4, BASE - 23, x + 5, BASE + 2, 'stone', STONE, { size: 6, seed: x })
      p.begin()
      p.rect(x - 5, BASE - 26, 11, 3, tone(STONE, 0.45))
      p.end()
      post(p, x, BASE - 47, BASE - 34, 1, STEEL)
      p.life.push(motion('flag', x + 1, BASE - 47, 10, 5, '#f08a3a', { c2: '#ffb060', s: x }))
    }
    board(p, 344, BASE - 34, 37, 9, OAK, AMBER)
    p.begin()
    p.area(357, BASE - 34, 369, BASE - 24, (x, y) => (Math.hypot(x - 362.5, y - BASE + 29.5) < 4.2 ? tone(AMBER, 0.6 - (x - 359 + y - BASE + 33) * 0.12) : null))
    p.end({ ink: 0.4, shadow: 0 })
    p.begin()
    p.area(382, BASE - 4, 418, BASE + 4, (x, y) => {
      const d = Math.hypot((x - 400) / 17, (y - BASE + 1) / 2.6)
      return d > 1 ? (y > BASE - 1 && Math.abs(x - 400) < 17 && y < BASE + 2 ? tone(STEEL, -0.6) : null) : d > 0.72 && d < 0.88 ? [250, 214, 90] : tone(STEEL, 0.1 - (x - 400) * 0.02)
    })
    p.end()
    post(p, 414, BASE - 15, BASE, 1, STEEL)
    awning(p, 415, 422, BASE - 15, 3, ramp('#f08a3a'), WHITE, { stripe: 2, flare: 0 })
  }
}

function lights(p: Painter, e: Env): void {
  if (e.level === WILD_SCENE) return
  // Fogata del campamento: arde siempre.
  p.life.push(motion('ember', 46, BASE - 3, 12, 18, '#ff9a3c', { c2: '#ffe08a', s: 2 }), motion('glow', 51, BASE - 3, 26, 20, '#ff9a3c', { s: 11 }))
  if (!e.lit) return
  const L = rgb('#ffe08a')
  const lv = e.level
  const at = (x: number, y: number, r: number, a = 0.5): void => p.glow(x, y, r, r * 0.8, L, a, true)
  p.glow(51, BASE - 2, 13, 9, rgb('#ff9a3c'), 0.7, true)
  p.rect(50, BASE - 4, 3, 4, rgb('#ffdc7a'))
  for (const x of [40, 63, 300] as const) p.glow(x, BASE - 4, 8, 7, L, 0.35)
  if (lv >= 2) for (const x of [91, 331] as const) {
    at(x + 6, BASE - 7, 9)
    p.rect(x + 3, BASE - 9, 6, 4, rgb('#fff0b0'))
  }
  if (lv >= 3) for (const x of POLES) {
    at(x, BASE - 27, 9)
    p.rect(x - 1, BASE - 28, 3, 2, rgb('#fffbe0'))
  }
  if (lv >= 4) {
    p.glow(205, BASE - 14, 42, 28, L, 0.34, true)
    for (const k of [-26, -17, 17, 26] as const) p.rect(205 + k - 2, BASE - 4, 5, 3, rgb('#fff0b0'))
    p.rect(202, BASE - 5, 3, 6, rgb('#fff6d0'))
    p.rect(206, BASE - 5, 3, 6, rgb('#fff6d0'))
  }
  if (lv >= 5) {
    at(257, BASE - 60, 20, 0.45)
    for (let k = -11; k <= 11; k++) if ((257 + k + 60) % 5) p.rect(257 + k, BASE - 62, 1, 4, rgb('#ffe9a0'))
    p.glow(257, BASE - 77, 5, 5, rgb('#ff5a4a'), 0.7, true)
    p.put(257, BASE - 77, rgb('#ffd0c0'))
    for (const x of PYLONS) p.put(x, BASE - 45, rgb('#bfe6ff'))
  }
  if (lv >= 6) {
    for (const x of [349, 375] as const) at(x, BASE - 27, 8)
    p.glow(362, BASE - 30, 7, 6, L, 0.6)
    for (const x of [384, 392, 408, 416] as const) p.put(x, BASE - 1, rgb('#8affc0'))
  }
  if (e.clinic) {
    at(CLINIC_X + 3, BASE - 7, 16, 0.42)
    for (const k of [-3, 5]) p.rect(CLINIC_X + k, BASE - 10, 5, 5, rgb('#fff0b0'))
    p.glow(CLINIC_X - 28, BASE - 32, 11, 9, rgb('#8affd0'), 0.75, true)
    for (const [dx, dy, w, h] of [[-30, -32, 5, 1], [-28, -34, 1, 5]] as const) p.rect(CLINIC_X + dx, BASE + dy, w, h, rgb('#f4fff8'))
  }
  if (lv >= 7) {
    p.glow(GENE_X, BASE - 34, 24, 38, CYAN, 0.42, true)
    for (const d of [-1, 1]) {
      at(GENE_X + d * 21, BASE - 9, 17, 0.36)
      for (let k = 0; k < 22; k++) if (k % 5) p.rect(GENE_X + d * 21 - 11 + k, BASE - 11, 1, 4, rgb('#ffe9a0'))
    }
    p.glow(GENE_X, BASE - 76, 5, 5, rgb('#5affd0'), 0.8, true)
    p.put(GENE_X, BASE - 75, rgb('#eafff8'))
  }
  if (lv >= 8) {
    p.glow(ARCH_X, BASE - 20, 18, 30, rgb('#ffc860'), 0.45, true)
    p.glow(ARCH_X, BASE - 67, 15, 12, L, 0.55, true)
    for (const d of [-10, 10]) for (let k = 0; k < 9; k++) p.rect(ARCH_X + d - 2, BASE - 1 - k * 2, 5, 1, rgb('#ffe9a0'), 0.6 - k * 0.06)
  }
}

const slope = (x: number): number => 93 + wave(x, [4, 3, 2], [2, 7, 1])

export const PARK: Recipe = {
  seed: 37,
  sky: SKY,
  stars: 60,
  far: [
    {
      haze: 0.55,
      paint(p) {
        mass(p, 0, W, (x) => 74 + wave(x, [9, 2, 2.4], [6, 5, 0.6], [2, 11, 1]) - p.noise(x, 0, 24, 5) * 6, GROUND_Y, ramp('#8d9aa6', 0.95, '#3a4a78'), { facet: 12, moss: ramp('#6f9a68', 0.8), relief: 26, gully: 0.35, seed: 6 })
      },
    },
    {
      haze: 0.3,
      paint(p) {
        mass(p, 0, W, (x) => slope(x) + 2, GROUND_Y, ramp('#5a9246', 0.9), { relief: 22, seed: 8 })
      },
    },
    { haze: 0.3, move: windy(0.8, 1.2), paint: (p, e) => woods(p, slope, 6.5, 2, [ramp('#4c8a44'), ramp('#5f9a48'), ramp('#79a648')], e.r) },
    {
      haze: 0.16,
      move: { k: 'drift', amp: 5 },
      paint(p, e) {
        if (e.level >= 8) skyBalloon(p, 316, 44)
      },
      glow(p, e) {
        if (e.lit && e.level >= 8) p.glow(316, 52, 15, 17, rgb('#ffb84a'), 0.5)
      },
    },
    {
      haze: 0.13,
      paint(p, e) {
        // Explanada donde se levanta el santuario.
        mass(p, 0, W, () => BASE, GROUND_Y, LAWN, { relief: 14, seed: 12 })
        horizon(p, e)
        for (const x of [16, 28, 76, 108, 176, 244, 272, 316, 392, 440, 472]) clump(p, x, BASE + 2, 7 + (x % 4), 5, x % 3 ? LEAF : LEAF_WARM, x, { flat: true, leaf: 3 })
      },
      glow: lights,
    },
  ],
  mid: [
    {
      haze: 0.06,
      paint(p) {
        mass(p, 0, W, (x) => 115 + wave(x, [2, 3, 1], [1, 8, 0]), GAME_HEIGHT, LAWN, { relief: 12, seed: 14 })
        rock(p, 334, MID_BASE + 2, 13, 13, STONE, 8, { cap: MOSS })
        water(p, 348, 392, 116, GROUND_Y, LAGOON, 5, { glint: rgb('#ffffff') })
        p.life.push(motion('glint', 350, 117, 40, 6, '#ffffff', { s: 4 }), motion('glint', 350, 117, 40, 6, '#ffffff', { s: 1 }))
      },
    },
    {
      haze: 0.06,
      move: windy(2.2),
      paint(p) {
        broadleaf(p, 10, MID_BASE, 60, 46, LEAF, BARK, 7)
        broadleaf(p, 156, MID_BASE, 62, 46, LEAF_WARM, BARK, 12)
        broadleaf(p, 424, MID_BASE, 56, 44, LEAF_DEEP, BARK, 17)
      },
    },
    {
      haze: 0.06,
      move: windy(2.6, 2.3),
      paint(p) {
        treeFern(p, 122, MID_BASE + 1, 44, FERN, BARK_RED, 5)
        cycad(p, 236, MID_BASE + 1, 26, ramp('#4f9a58'), ramp('#8a6a44'), 6)
        treeFern(p, 284, MID_BASE + 1, 50, ramp('#6fae3e'), BARK_RED, 9)
        for (const [x, rx] of [[58, 13], [118, 12], [184, 14], [264, 12], [312, 11], [398, 12], [464, 14]] as const) clump(p, x, MID_BASE - 3, rx, 8, LEAF, x, { flat: true, dots: ramp(x % 4 ? '#f083ac' : '#f6d060'), dotAmount: 0.16 })
      },
    },
  ],
  ground: [
    {
      haze: 0,
      paint(p) {
        ground(p, (x) => 121 + wave(x, [0.5, 4, 0]), GAME_HEIGHT, ramp('#80593a'), { turf: LAWN, blades: 3, turfH: 4, stones: ramp('#b0a594'), stoneAmount: 0.05, path: { y: 4, h: 8, r: ramp('#cdb98c', 0.85) }, seed: 9 })
        // Bordillo de cantos a los dos lados del camino de grava.
        for (let x = 2; x < W; x += 9) {
          p.rect(x, 125, 6, 1, tone(STONE, 0.6))
          p.rect(x, 126, 6, 1, tone(STONE, -0.4))
        }
      },
    },
    {
      haze: 0,
      move: windy(1.5, 0.7),
      paint(p, e) {
        meadow(p, e.r, [LAWN, ramp('#86bb54')], 24, 6)
        for (const x of [24, 108, 196, 268, 344, 438]) for (let k = 0; k < 4; k++) flower(p, x + k * 4, 120 - (k % 2) * 2, ramp(x % 3 ? '#f083ac' : '#f6d060'))
      },
    },
  ],
  near: [
    {
      haze: 0,
      move: windy(1.8, 2.2),
      paint(p, e) {
        for (const x of spread(W, 5, e.r)) {
          clump(p, x, GAME_HEIGHT - 2, 13, 7, LEAF, Math.round(x), { flat: true, dots: ramp('#f083ac'), dotAmount: 0.2 })
          fernBush(p, x + 18, GAME_HEIGHT + 3, 12, ramp('#4f8a3c'), Math.round(x))
          tuft(p, x + 32, GAME_HEIGHT + 1, 9, 6, LAWN, Math.round(x))
        }
      },
    },
  ],
}
