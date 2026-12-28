import { GAME_HEIGHT, GROUND_Y, PARK_MAP } from '../../game/config'
import { viewSpot } from '../../game/park/ParkMap'
import { AMBER, awning, ball, board, DARK_STEEL, dome, lamp, OAK, pane, PINE, post, rail, roof, wall, WHITE } from '../art/build'
import { fernBush } from '../art/flora'
import { clump, mass, spread, tuft } from '../art/nature'
import { clamp, Painter, ramp, rgb, tone, type RGB } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { paintArch, paintStatue } from '../DecorArt'
import { motion } from '../Motion'
import { dinoPortrait } from '../sprites/HdDinosaurs'
import { hash } from '../sprites/dino/Raster'
import { emblem } from '../Crest'
import {
  AQUA, backTrees, banner, bench, BRONZE, BULB, CORAL, CREAM, deck, EDGE, edged, FEET, FERN, FLAG, flowerBed, FOAM, INDOOR, isLit, LEAF, LEAF_D, LIGHTS, OCEAN, paving, PINK, promenadeRail, PURPLE, RED, RESERVE, SAND, SHINGLE, signpost, SKYWARD, smallBench, STONE, streetLamp, TEAL, TERRA, topiary, TURF, VERDIGRIS, WARM, WATER, YEL,
} from './parkKit'
import { type Floor, floorOf, fountainRamp, pergolaRamps, statueRamp } from './styleArt'
import { LAB_ART_W, labSteps } from './LabHouse'
import { visitorCenter } from './VisitorArt'
import { MINERAL_COLOR, MINERAL_IDS } from '../../game/world/Minerals'
import { MINERAL_CASE_Y, MINERAL_WING_H, MINERAL_WING_W, mineralCaseX, mineralLightsArt, mineralWingArt } from './MineralWing'
import { MUSEUM_SMALL_H, museumFacadeArt } from './MuseumFacade'
import { STALL_H, STALL_W, stallArt } from './StallArt'
import { infoPanel, landDivider } from './LandArt'
import { bellSheet, pedestalGlow, pedestals, pedestalSpots } from './PedestalArt'
import { PlotBuilder, statue, type PlotSpec } from './PlotArt'
import { shade } from './people'
import { EXHIBIT_H, exhibitBanner, favoriteWindow, TRIPOD, VIEW_HALF, viewStand, viewTripod } from './ViewArt'

/** Suelo de los pedestales, y ancho de la lámina de la campana. */
const PEDESTAL_Y = 129
const BELL_SHEET = 44
/** Cuánto oscurece la noche a lo que tiene focos propios. */
const FLOODLIT = 0.36
/** Suelos de siempre de la entrada y de la plaza. */
const COURT: Floor = { slab: FLAG, joint: FLAG, mosaic: TERRA }
const SQUARE: Floor = { slab: TERRA, joint: ramp('#a06a50'), mosaic: CREAM }

// ------------------------------------------------------------------ entrada

/** Laboratorio, plaza de llegada, pórtico y, cuando existen, Centro de Visitantes y Museo. */
export function* entranceSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const L = LAB_ART_W
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, L - 20, w - 6, seed + 3, Math.round((w - L) / 40))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  // Pórtico de llegada con taquillas; después, el Centro de Visitantes y el Museo.
  const gate = L + 108
  gateway(back, gate, on)
  let x = L + PARK_MAP.entrance.base - 14
  const glow: number[] = []
  if (s.level >= 3) {
    visitorCenter(back, x + 8, FEET, on)
    glow.push(x + 62, x + 158, x + 270)
    back.life.push(motion('smoke', x + 56, FEET - 64, 5, 14, '#ffffff', { c2: '#e4ecf4', s: 6, z: 0 }))
    x += PARK_MAP.entrance.centre
    yield
  }
  if (s.museum.length > 0) {
    back.paste(museumFacadeArt(s.museum, on), x + 4, FEET + 1 - MUSEUM_SMALL_H)
    glow.push(x + 90, x + 206, x + 322)
    yield
  }
  // (L5·2) Ala de Mineralogía, a continuación: cada pieza expuesta da su propia luz de noche.
  const wing = x + (s.museum.length > 0 ? PARK_MAP.entrance.museum : 0) + 4
  if (s.minerals !== 0) {
    back.paste(mineralWingArt(s.minerals, on), wing, FEET + 1 - MINERAL_WING_H)
    MINERAL_IDS.forEach((id, i) => {
      if ((s.minerals & (1 << i)) === 0) return
      const at = wing + mineralCaseX(i)
      if (on) back.life.push(motion('glow', at, FEET - MINERAL_CASE_Y, 22, 28, MINERAL_COLOR[id], { s: i * 0.9, z: 0 }))
      else if (i % 3 === 0) back.life.push(motion('sparkle', at, FEET - MINERAL_CASE_Y, 8, 10, '#ffffff', { s: i * 1.7, z: 0 }))
    })
    yield
  }
  smallBench(back, L + 22)
  gradeLit(back, s.phase, LIGHTS)
  // (L5·44) La lona de la exposición de la semana, sobre las dos alas del Museo y con sus focos.
  if (s.museum.length > 0 && s.exhibit) {
    const lit = new Painter(w, GAME_HEIGHT)
    for (const k of [0, 1] as const) lit.paste(exhibitBanner(s.exhibit, on, k === 1), x + 4 + (k ? 312 : 28), FEET + 1 - 55 - EXHIBIT_H)
    gradeLit(lit, s.phase, LIGHTS, FLOODLIT)
    back.over(lit)
  }
  if (on && s.minerals !== 0) back.paste(mineralLightsArt(s.minerals), wing, FEET + 1 - MINERAL_WING_H)
  if (on) for (const g of glow) back.glow(g, FEET - 14, 74, 34, WARM, 0.32)
  if (on) for (const d of [-22, 22]) back.life.push(motion('glow', gate + d, FEET - 33, 26, 24, '#ffb45a', { s: 11 + d, z: 0 }))
  back.life.push(motion('crest', gate - 21, FEET - 60, 1, 8, '#ffffff', { s: 1, z: 0 }), motion('crest', gate + 23, FEET - 60, 1, 8, '#ffffff', { s: 3, z: 0 }))
  if (s.decor & 2) {
    paintArch(back, gate, FEET, 0.42, on)
  }
  out.still(back, 0)
  yield
  // Suelo de losas con el laboratorio en primer plano.
  const fore = new Painter(w, GAME_HEIGHT)
  const floor = floorOf(COURT)
  paving(fore, 0, w, floor.slab, { seed, mosaic: floor.mosaic, joint: floor.joint, cx: gate })
  flowerBed(fore, L + 22, L + 84, GROUND_Y + 1, seed + 5, [PINK, YEL])
  bench(fore, L + 132, GROUND_Y + 5)
  flagpole(fore, L + 54)
  // Mobiliario del paseo: topiarias, bancos y parterres alternados cada pocos metros.
  for (let k = 0, q = L + 226; q < w - 50; k++, q += 118) {
    if (k % 3 === 2) bench(fore, q - 24, GROUND_Y + 6)
    else if (k % 3 === 1) flowerBed(fore, q - 30, q + 34, GROUND_Y + 2, seed + k * 7, k % 2 ? [YEL, CORAL] : [PINK, PURPLE])
    else topiary(fore, q, GROUND_Y + 8, 44, seed + k * 3, k % 2 === 1)
  }
  gradePhase(fore, s.phase)
  out.still(fore, 1)
  yield
  yield* labSteps(s.phase, out)
  yield
  const front = edged(w)
  // Farolas entre un edificio y otro, nunca delante de una puerta.
  const lamps = [L + 14, L + PARK_MAP.entrance.base - 12]
  if (s.level >= 3) lamps.push(L + PARK_MAP.entrance.base + 206)
  if (s.museum.length > 0) lamps.push(x + 104, x + 306)
  if (s.minerals !== 0) lamps.push(wing + MINERAL_WING_W + 6)
  lamps.forEach((q, k) => streetLamp(front, EDGE + q, GAME_HEIGHT - 3, on, seed + k))
  banner(front, EDGE + w - 26, GAME_HEIGHT - 4, 100, RESERVE, 'leaf')
  fernBush(front, EDGE + w - 34, GAME_HEIGHT + 1, 11, FERN, seed + 8)
  clump(front, EDGE + w - 14, GAME_HEIGHT, 13, 7, LEAF, seed + 9, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.2 })
  landDivider(front, EDGE + w, s.fenceR, on)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -EDGE)
}

/** (L4·48) Mástil de la Reserva: poste blanco de dos metros y medio con su driza, y la bandera con el emblema. */
function flagpole(p: Painter, x: number): void {
  const base = GROUND_Y + 5
  wall(p, x - 9, base - 9, x + 10, base, 'stone', STONE, { size: 5, seed: 77 })
  post(p, x, 32, base - 8, 3, WHITE)
  ball(p, x, 31, 2.6, 2.6, AMBER, { end: { ink: 0.5, shadow: 0 } })
  p.line(x + 3, 36, x + 3, base - 18, 1, [226, 220, 205], 0.8)
  p.rect(x + 2, base - 22, 2, 3, tone(DARK_STEEL, 0.4))
  clump(p, x - 9, base + 1, 7, 4, LEAF, 78, { leaf: 3, ragged: 0.8, dots: PINK, dotAmount: 0.3 })
  clump(p, x + 10, base + 1, 7, 4, LEAF_D, 79, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.3 })
  p.life.push(motion('crest', x + 2, 36, 1, 18, '#ffffff', { s: 2 }))
}

const SKIN_T = ramp('#d8a070', 0.8)

function gateway(p: Painter, x: number, on: boolean): void {
  // Camino que llega desde el fondo.
  p.area(x - 22, FEET - 12, x + 23, FEET + 1, (px, y) => (Math.abs(px - x) < 5 + (y - FEET + 12) * 0.9 ? tone(FLAG, 0.2 + (hash(px >> 2, y, 3) - 0.5) * 0.6) : null))
  for (const d of [-1, 1] as const) {
    const c = x + d * 22
    wall(p, c - 7, FEET - 40, c + 7, FEET, 'stone', STONE, { size: 5, seed: 4 + d })
    wall(p, c - 9, FEET - 8, c + 9, FEET, 'stone', STONE, { size: 4, seed: 8 + d })
    roof(p, c - 10, c + 10, FEET - 51, FEET - 39, 8, 'shingle', ramp('#b8603c', 1, '#4a1c30', '#ffd9a8'), { seed: d + 3 })
    post(p, c, FEET - 60, FEET - 50, 1, WHITE)
    p.rect(c - 2, FEET - 34, 4, 5, on ? [255, 226, 150] : tone(AMBER, 0.2))
    clump(p, c + d * 8, FEET, 7, 5, LEAF, 12 + d, { leaf: 3, dots: PINK, dotAmount: 0.18 })
    clump(p, c + d * 5, FEET - 20, 4, 12, LEAF_D, 15 + d, { leaf: 3, ragged: 0.9 })
  }
  // Taquillas a cada lado, unidas a los torreones por un murete.
  for (const d of [-1, 1] as const) {
    const c = x + d * 58
    wall(p, Math.min(x + d * 30, c), FEET - 12, Math.max(x + d * 30, c), FEET, 'stone', STONE, { size: 5, seed: 21 + d })
    wall(p, c - 13, FEET - 25, c + 13, FEET, 'plank', PINE, { size: 4, eave: 3, seed: 25 + d })
    pane(p, c - 8, FEET - 19, 16, 9, { frame: OAK, lit: on, cols: 2 })
    p.rect(c - 5, FEET - 15, 3, 3, tone(SKIN_T, 0.2))
    p.rect(c - 6, FEET - 12, 5, 2, tone(d < 0 ? TEAL : RED, 0.2))
    p.begin()
    p.rect(c - 11, FEET - 9, 23, 2, tone(PINE, 0.7))
    p.end({ ink: 0.5, shadow: 0.3 })
    roof(p, c - 17, c + 17, FEET - 36, FEET - 24, 13, 'shingle', SHINGLE, { seed: 27 + d })
    awning(p, c - 13, c + 14, FEET - 23, 4, d < 0 ? TEAL : RED, CREAM, { stripe: 5, flare: 1 })
    clump(p, c + d * 16, FEET, 7, 5, LEAF, 29 + d, { leaf: 3, dots: YEL, dotAmount: 0.2 })
  }
  // Viga labrada con el rótulo y las puertas abiertas.
  for (const y of [FEET - 38, FEET - 26]) {
    p.begin()
    p.area(x - 17, y, x + 18, y + 4, (px, yy) => tone(OAK, 0.5 - (yy - y) * 0.3 + (p.noise(px, yy, 5, 3) - 0.5) * 0.5))
    p.end({ ink: 0.6, shadow: 0.35 })
  }
  board(p, x - 13, FEET - 35, 27, 9, PINE, AMBER)
  emblem(p, x, FEET - 30, 3)
  for (const d of [-1, 1] as const) {
    p.begin()
    p.area(d < 0 ? x - 15 : x + 11, FEET - 22, d < 0 ? x - 10 : x + 16, FEET, (px, y) => tone(PINE, (px % 2 ? 0.1 : -0.35) + (y % 9 === 0 ? -0.4 : 0)))
    p.end({ ink: 0.55, shadow: 0.2 })
  }
}

// ------------------------------------------------------------------ sendero entre recintos

/** Sendero de servicio que baja del paseo entre dos cercas, con el panel del recinto siguiente. */
export function* trailSteps(s: PlotSpec, out: PlotBuilder, sil: HTMLCanvasElement | null): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const back = new Painter(w, GAME_HEIGHT)
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 4, w - 4, seed + 7, 2)
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.3, seed)
  deck(back, 0, w, FEET)
  gradePhase(back, s.phase)
  out.still(back, 0)
  const mid = new Painter(w, GAME_HEIGHT)
  const c = w / 2
  mass(mid, 0, w, () => FEET + 3, GAME_HEIGHT, TURF, { relief: 7, seed })
  mid.area(0, FEET + 2, w, GAME_HEIGHT, (x, y) => {
    const t = (y - FEET - 2) / (GAME_HEIGHT - FEET - 2)
    const m = c + Math.sin(t * 3 + seed) * 5
    const hw = 6 + t * 17 + (mid.noise(x, y, 5, seed) - 0.5) * 3
    if (Math.abs(x - m) > hw) return null
    const step = Math.floor(Math.pow(t, 0.7) * 6)
    const lip = Math.floor(Math.pow((y - FEET - 1) / (GAME_HEIGHT - FEET - 2), 0.7) * 6) !== step
    // Escalones de tronco con la tierra pisada entre medias.
    return lip ? tone(PINE, 0.55 - Math.abs(x - m) * 0.03) : tone(SAND, -0.05 + mid.relief(x, y, 6, seed) * 1.1 - (Math.abs(x - m) > hw - 2 ? 0.5 : 0))
  })
  for (const [k, q] of spread(w - 10, 5, rngOf(seed + 2)).entries()) {
    const y = 114 + ((k * 7) % 22)
    if (Math.abs(5 + q - c) < 13 + (y - 104) * 0.4) continue
    if (k % 2) clump(mid, 5 + q, y, 6, 4, LEAF, seed + k, { leaf: 3, ragged: 0.8, dots: k % 3 ? PINK : YEL, dotAmount: 0.25 })
    else tuft(mid, 5 + q, y, 9, 5, TURF, seed + k, { spread: 0.7 })
  }
  promenadeRail(mid, 0, 14, FEET - 8, false)
  promenadeRail(mid, w - 18, w, FEET - 8, false)
  infoPanel(mid, Math.round(c - 9), FEET + 1, sil, ramp('#e2c88a'))
  gradePhase(mid, s.phase)
  out.still(mid, 1)
  yield
  const front = edged(w)
  lamp(front, EDGE + c + 13, GROUND_Y - 6, 30, DARK_STEEL, { lit: on, arm: 0 })
  landDivider(front, EDGE, s.fenceL, on)
  landDivider(front, EDGE + w, s.fenceR, on)
  gradeLit(front, s.phase, LIGHTS)
  if (on) {
    front.life.push(motion('glow', EDGE + c + 13, GROUND_Y - 34, 40, 36, '#ffcf6a', { s: seed % 5, z: 2 }))
    for (const [x, f] of [[0, s.fenceL], [w, s.fenceR]] as const) {
      if (f === 3 || f === 4) front.life.push(motion('spark', EDGE + x, GROUND_Y - 34, 7, 7, '#fef08a', { s: seed + x, z: 2 }))
      if (f >= 5) front.life.push(motion('glow', EDGE + x, GROUND_Y - 46, 38, 34, '#ffcf6a', { s: seed % 5, z: 2 }))
    }
  }
  out.still(front, 2, -EDGE)
}

// ------------------------------------------------------------------ plaza de la fuente

/** Plaza central: la gran fuente con la escultura de bronce, los puestos, los árboles y los postes de cada parque. */
export function* plazaSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const on = isLit(s.phase)
  const { w, seed } = s
  const cx = Math.round(w / 2)
  // (L5·10) Los pedestales, a los lados de la fuente y en su mismo plano.
  const honour = s.honour.length > 0
  const spots = honour ? pedestalSpots(w, s.cafe > 0 ? STALL_W : 0, s.shop > 0 ? STALL_W : 0) : []
  const [out0 = 0, in0 = 0, in1 = 0, out1 = 0] = spots
  const trees = new Painter(w, GAME_HEIGHT)
  backTrees(trees, 10, w - 10, seed + 3, Math.round(w / 36))
  gradePhase(trees, s.phase)
  out.swing(trees, 0, FEET, 1.4, seed)
  yield
  const back = new Painter(w, GAME_HEIGHT)
  // Pérgola con glicinas al fondo, y los puestos a cada lado.
  pergola(back, cx - 58, cx + 58, on)
  bandstand(back, 56, FEET, on)
  carousel(back, w - 62, FEET, on)
  const stalls: number[] = []
  if (s.cafe > 0) {
    back.paste(stallArt('cafe', s.cafe, on), cx - 70 - STALL_W, FEET + 1 - STALL_H)
    stalls.push(cx - 70 - STALL_W / 2)
  }
  if (s.shop > 0) {
    back.paste(stallArt('shop', s.shop, on, s.showcase), cx + 70, FEET + 1 - STALL_H)
    stalls.push(cx + 70 + STALL_W / 2)
  }
  for (const x of [cx - 32, cx + 18]) smallBench(back, x)
  // (L5·43) Con el Mirador, el tiranosaurio de ámbar es el suyo.
  const view = s.viewpoint ? viewSpot(w, s.cafe > 0, s.shop > 0, honour) : 0
  if (!s.viewpoint && (s.decor & 1)) {
    paintStatue(back, honour ? Math.round((in1 + out1) / 2) : (s.shop > 0 ? cx + 78 + STALL_W : cx + 78) + 26, FEET, 0.4)
  }
  gradeLit(back, s.phase, LIGHTS)
  // De noche el Mirador y el escaparate siguen con sus focos: se ven casi a todo color.
  if (s.viewpoint || (on && s.shop > 0 && s.showcase)) {
    const lit = new Painter(w, GAME_HEIGHT)
    if (s.viewpoint) viewStand(lit, view, FEET, on)
    if (on && s.shop > 0 && s.showcase) favoriteWindow(lit, s.showcase, cx + 81, FEET - 24, 36, 16, on)
    gradeLit(lit, s.phase, LIGHTS, FLOODLIT)
    back.over(lit)
  }
  if (on) for (const x of [...stalls, cx]) back.glow(x, FEET - 18, 40, 24, WARM, 0.42)
  if (s.cafe > 0) back.life.push(motion('smoke', cx - 70 - STALL_W + 13, FEET - 47, 5, 14, '#d8d4d0', { c2: '#a8a4ac', s: 8, z: 0 }), motion('smoke', cx - 70 - STALL_W + 42, FEET - 53, 5, 12, '#ffffff', { c2: '#e4ecf4', s: 2, z: 0 }))
  out.still(back, 0)
  yield
  const fore = new Painter(w, GAME_HEIGHT)
  const floor = floorOf(SQUARE)
  paving(fore, 0, w, floor.slab, { seed, mosaic: floor.mosaic, joint: floor.joint, cx })
  if (s.viewpoint) viewTripod(fore, view + TRIPOD.dx, FEET + TRIPOD.dy)
  fountain(fore, cx, on)
  const hung = honour ? pedestals(fore, spots, s.honour, PEDESTAL_Y, on, seed).bell : -1
  gradeLit(fore, s.phase, LIGHTS)
  if (on) fore.glow(cx, 120, 88, 26, rgb('#a8f0ff'), 0.32)
  if (on && honour) pedestalGlow(fore, spots, s.honour, PEDESTAL_Y)
  // Surtidores: seis arcos que caen hacia el centro y uno alto por detrás de la escultura.
  for (const [k, d] of [-62, -40, 40, 62].entries()) fore.life.push(motion('jet', cx + d, 126, -d * 0.55, 20 + (k % 2) * 6, '#f4feff', { s: k * 3 }))
  fore.life.push(motion('glint', cx - 68, 123, 136, 6, '#f4feff', { s: seed }))
  if (on) fore.life.push(motion('glow', cx, 104, 120, 90, '#7fe0ff', { s: 3 }))
  out.still(fore, 1)
  if (hung >= 0) {
    const b = bellSheet(BELL_SHEET, GAME_HEIGHT, BELL_SHEET / 2, PEDESTAL_Y)
    gradePhase(b.p, s.phase)
    if (on) b.p.glow(BELL_SHEET / 2, b.hook + 16, 22, 24, WARM, 0.3)
    out.swing(b.p, 1, b.hook, 1.6, seed + 5, hung - BELL_SHEET / 2)
  }
  yield
  const front = edged(w)
  const B = GAME_HEIGHT - 4
  // Ninguna farola delante del Mirador: la que caiga ahí se corre a su lado.
  const lampAt = (x: number, k: number): void => streetLamp(front, EDGE + (s.viewpoint && Math.abs(x - view) < VIEW_HALF ? view + (x < view ? -VIEW_HALF : VIEW_HALF) : x), B, on, seed + k)
  lampAt(cx - 104, 1)
  // Con tienda, en la esquina de la casa: ni el escaparate ni la puerta quedan tapados.
  lampAt(cx + (s.shop > 0 ? 157 : 104), 2)
  const sign = s.shop > 0 ? (honour ? Math.min(216, in1 - cx - 46) : 216) : 92
  signpost(front, EDGE + cx + sign, B + 1)
  if ((!honour || s.cafe > 0) && !(s.viewpoint && Math.abs(view - cx + 138) < VIEW_HALF + 28)) bench(front, EDGE + cx - 92 - 74, B - 1)
  topiary(front, EDGE + 40, B, 48, seed + 5, true)
  if (w > 520) {
    // Con pedestales, las farolas de fuera quedan entre los dos de cada lado y el seto deja el sitio libre.
    lampAt(honour ? Math.round((out0 + in0) / 2) : cx - 250, 3)
    lampAt(honour ? Math.round((in1 + out1) / 2) : cx + 264, 4)
    if (!honour && s.shop === 0) topiary(front, EDGE + cx + sign - 40, B, 42, seed + 6)
  }
  banner(front, EDGE + w - 24, B, 100, s.next === 'tunnel' ? OCEAN : SKYWARD, s.next === 'tunnel' ? 'wave' : 'wing')
  clump(front, EDGE + w - 10, GAME_HEIGHT, 14, 8, LEAF, seed + 9, { leaf: 3, ragged: 0.8, dots: YEL, dotAmount: 0.2 })
  if (s.prev === 'land') landDivider(front, EDGE, s.fenceL, on)
  gradeLit(front, s.phase, LIGHTS)
  out.still(front, 2, -EDGE)
}

/** Quiosco de música: tarima de piedra, columnas blancas, cúpula de cobre y el cuarteto del parque. */
function bandstand(p: Painter, x: number, B: number, on: boolean): void {
  p.begin()
  p.area(x - 34, B - 9, x + 35, B + 1, (px, y) => (Math.abs(px - x) > 32 - (y < B - 7 ? -1 : 0) ? null : tone(STONE, (y === B - 9 ? 0.8 : 0.1) - (px - x) * 0.012 + ((px - x + 64) % 12 === 0 && y > B - 7 ? -0.5 : 0) + p.relief(px, y, 4, 3) * 0.5)))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (let s = 0; s < 3; s++) p.rect(x - 7 - s, B - 6 + s * 3, 15 + s * 2, 1, tone(STONE, 0.9))
  for (const d of [-20, 20]) post(p, x + d, B - 34, B - 9, 1, WHITE)
  // Cuarteto: contrabajo, violín, flauta y tambor.
  const c: RGB = on ? [86, 54, 60] : [60, 66, 92]
  for (const [d, k] of [[-19, 2], [-7, 4], [5, 6], [16, 12]] as const) {
    shade(p, x + d, B - 9, k, c)
    p.rect(x + d + 1, B - 24, 3, 2, tone(k % 4 ? RED : TEAL, 0.3))
  }
  ball(p, x - 12, B - 13, 2.6, 4, OAK, { end: { ink: 0.5, shadow: 0 } })
  p.line(x - 12, B - 17, x - 12, B - 24, 1, tone(OAK, -0.3))
  p.line(x, B - 20, x + 4, B - 22, 1, tone(PINE, 0.5))
  p.begin()
  p.rect(x + 19, B - 16, 7, 6, tone(RED, 0.2))
  p.rect(x + 19, B - 16, 7, 1, tone(CREAM, 0.7))
  p.end({ ink: 0.5, shadow: 0 })
  rail(p, x - 31, x - 9, B - 16, 7, WHITE, 4, { ink: 0.35, shadow: 0 })
  rail(p, x + 9, x + 31, B - 16, 7, WHITE, 4, { ink: 0.35, shadow: 0 })
  for (const d of [-31, -11, 11, 31]) post(p, x + d, B - 36, B - 9, 3, WHITE, { cap: true })
  for (const [a, b] of [[-31, -11], [-11, 11], [11, 31]] as const) for (let i = a; i <= b; i++) {
    const u = ((i - a) / (b - a)) * 2 - 1
    p.put(x + i, B - 35 + Math.pow(Math.abs(u), 2.6) * 6, tone(WHITE, 0.4))
  }
  dome(p, x, B - 39, 33, 18, VERDIGRIS, { ribs: 7, rings: 2, frame: VERDIGRIS })
  p.begin()
  p.rect(x - 35, B - 40, 71, 4, tone(CREAM, 0.3))
  p.rect(x - 35, B - 40, 71, 1, tone(CREAM, 0.8))
  p.end({ ink: 0.55, shadow: 0.4 })
  for (let i = -7; i <= 7; i++) p.rect(x + i * 5 - 1, B - 38, 2, 2, on ? BULB : tone(AMBER, 0.3))
  ball(p, x, B - 60, 2.4, 3.4, AMBER, { gloss: 0.9 })
  for (const d of [-37, 37]) clump(p, x + d, B, 7, 5, LEAF, 60 + d, { leaf: 3, dots: PINK, dotAmount: 0.22 })
}

/** Tiovivo de dinosaurios (ocho metros): plataforma, eje de espejos y toldo a gajos con bombillas. */
function carousel(p: Painter, x: number, B: number, on: boolean): void {
  p.begin()
  p.area(x - 42, B - 6, x + 43, B + 1, (px, y) => (Math.abs(px - x) > 41 - (y < B - 4 ? 0 : 2) ? null : tone(y < B - 4 ? PINE : RED, y === B - 6 ? 0.8 : 0.1 - (px - x) * 0.01 + ((px - x + 82) % 9 === 0 ? -0.5 : 0))))
  p.end({ ink: 0.55, shadow: 0.3 })
  for (let i = -6; i <= 6; i++) p.rect(x + i * 6 - 1, B - 3, 2, 2, on ? BULB : tone(AMBER, 0.5))
  // Eje con espejos y volutas doradas.
  p.begin()
  p.area(x - 11, B - 38, x + 12, B - 6, (px, y) => {
    const k = (px - x + 11) % 6
    return k === 0 ? tone(AMBER, 0.2) : (y - B + 38) % 11 === 0 ? tone(AMBER, 0.5) : tone(on ? INDOOR : AQUA, 0.4 - Math.abs(px - x) * 0.06 + ((px + y) % 9 < 2 ? 0.5 : 0))
  })
  p.end({ ink: 0.5, shadow: 0 })
  // Toldo a gajos con faldón festoneado.
  p.begin()
  p.area(x - 44, B - 61, x + 45, B - 38, (px, y) => {
    const t = (y - B + 61) / 17
    const hw = t < 1 ? 3 + 40 * Math.pow(Math.max(0, t), 0.8) : 43
    const u = (px - x) / Math.max(1, hw)
    if (Math.abs(u) > 1) return null
    const gore = Math.floor((Math.asin(u) / Math.PI + 0.5) * 10)
    if (t >= 1) {
      const f = Math.abs((((px - x + 88) % 8) + 8) % 8 - 4)
      if (y > B - 42 + (4 - f) * 0.8) return null
      return tone(gore % 2 ? AMBER : TEAL, 0.3 - u * 0.4)
    }
    return tone(gore % 2 ? CREAM : RED, 0.45 - u * 0.55 + t * 0.1)
  })
  p.end({ ink: 0.58, shadow: 0.4 })
  p.begin()
  p.rect(x - 44, B - 45, 89, 2, tone(AMBER, 0.5))
  p.end({ ink: 0.45, shadow: 0.1 })
  for (let i = -8; i <= 8; i++) p.rect(x + i * 5 - 1, B - 47, 2, 2, on ? BULB : tone(CREAM, 0.7))
  ball(p, x, B - 63, 3, 3, AMBER, { gloss: 0.9 })
  p.life.push(motion('ride', x, B - 8, 33, 31, '#f0c860', { c2: '#ffffff', z: 0 }), motion('flag', x + 1, B - 73, 12, 6, '#d8483c', { c2: '#a83030', s: 2, z: 0 }))
  post(p, x, B - 74, B - 65, 1, AMBER)
  if (on) p.life.push(motion('glow', x, B - 26, 90, 60, '#ffcf6a', { s: 5, z: 0 }))
}

function pergola(p: Painter, x0: number, x1: number, on: boolean): void {
  const [posts, beams] = pergolaRamps(CREAM, PINE)
  for (let x = x0; x <= x1; x += (x1 - x0) / 4) post(p, x, FEET - 33, FEET, 3, posts, { cap: true, bands: 12 })
  p.begin()
  p.rect(x0 - 6, FEET - 37, x1 - x0 + 13, 4, tone(beams, 0.1))
  p.rect(x0 - 6, FEET - 37, x1 - x0 + 13, 1, tone(beams, 0.7))
  for (let x = x0 - 4; x < x1 + 5; x += 6) p.rect(x, FEET - 40, 2, 3, tone(beams, 0.35))
  p.end({ ink: 0.55, shadow: 0.35 })
  for (let k = 0; k < 11; k++) {
    const x = x0 - 2 + (k * (x1 - x0 + 4)) / 10
    clump(p, x, FEET - 38 + (k % 3), 8, 4, k % 2 ? LEAF : LEAF_D, k + 40, { leaf: 3, ragged: 0.8, dots: PURPLE, dotAmount: 0.3 })
    for (let j = 0; j < 4 + (k % 3) * 2; j++) p.rect(x - 1 + (j % 2), FEET - 34 + j, 2 - (j >> 2), 1, tone(PURPLE, 0.5 - j * 0.12))
  }
  if (on) for (let k = 0; k < 9; k++) p.rect(x0 + 5 + k * 10, FEET - 30 + (k % 2), 2, 2, [255, 236, 170])
}

/** Fuente: vaso de piedra de 4 m, agua viva y un braquiosaurio de bronce con su cría sobre el pedestal. */
function fountain(p: Painter, cx: number, on: boolean): void {
  const stone = fountainRamp(STONE)
  const cy = 127
  const rx = 76
  const ry = 9
  p.begin()
  p.area(cx - rx - 4, cy - ry - 3, cx + rx + 5, cy + ry + 11, (x, y) => {
    const u = (x - cx) / (rx + 3)
    const top = cy + Math.sqrt(Math.max(0, 1 - u * u)) * ry
    const rim = Math.hypot((x - cx) / (rx + 3), (y - cy) / (ry + 1.6))
    if (rim <= 1) return tone(stone, 0.72 - rim * 0.1 + (Math.floor((x - cx + 200) / 13) % 2 ? -0.12 : 0))
    if (Math.abs(u) > 1 || y < top || y > top + 9) return null
    const k = y - top
    return tone(stone, (k < 1.4 ? 0.5 : -0.05) - u * 0.4 + (Math.floor(Math.asin(clamp(u, -1, 1)) * 11) !== Math.floor(Math.asin(clamp((x + 1 - cx) / (rx + 3), -1, 1)) * 11) ? -0.5 : 0) + p.relief(x, y, 5, 7) * 0.6)
  })
  p.end({ ink: 0.6, shadow: 0.35 })
  p.area(cx - rx, cy - ry, cx + rx + 1, cy + ry, (x, y) => {
    const d = Math.hypot((x - cx) / (rx - 3), (y - cy) / (ry - 1.2))
    if (d > 1) return null
    const v = Math.abs(p.noise(x, y * 3, 11, 5) - 0.5)
    return tone(WATER, d > 0.9 ? -0.5 : v < 0.06 ? 0.9 : 0.15 + (cy - y) * 0.04)
  })
  // Pedestal octogonal con carátulas de las que mana el agua.
  p.begin()
  p.area(cx - 32, cy - 20, cx + 33, cy + 4, (x, y) => {
    const v = (y - cy + 20) / 24
    const hw = v < 0.16 ? 32 : v > 0.82 ? 31 : 27
    if (Math.abs(x - cx) > hw) return null
    const f = Math.floor((x - cx + 27) / 14)
    return tone(stone, (v < 0.05 ? 0.85 : v < 0.16 ? 0.4 : 0.1) - (f - 1.5) * 0.18 + ((x - cx + 27) % 14 === 0 ? -0.5 : 0) + p.relief(x, y, 5, 3) * 0.5)
  })
  p.end({ ink: 0.6, shadow: 0.4 })
  for (const dx of [-19, 0, 19]) ball(p, cx + dx, cy - 9, 3.2, 3.2, AMBER, { gloss: 0.8, end: { ink: 0.55, shadow: 0.3 } })
  statue(p, dinoPortrait('brachiosaurus'), cx - 3, cy - 18, statueRamp(BRONZE))
  if (on) for (const dx of [-48, 48]) p.rect(cx + dx - 2, cy - 3, 5, 2, FOAM)
}
