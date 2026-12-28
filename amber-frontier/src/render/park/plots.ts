import { AMPHIBIAN, DISTRICTS, GAME_HEIGHT, GROUND_Y } from '../../game/config'
import { paintLantern } from '../DecorArt'
import { motion } from '../Motion'
import { POOL_Y, poolArt } from '../PoolArt'
import { PINE, post } from '../art/build'
import { Painter, ramp } from '../art/Painter'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { domeLampArt, festoon } from '../SanctuaryArt'
import { dinoPortrait } from '../sprites/HdDinosaurs'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { aerialGarden } from './AerialGarden'
import { aviarySteps } from './AviaryArt'
import { fossilGrove, groveOnRim, GROVE_BASE } from './FossilGrove'
import { deck, enrichment, LIGHTS, promenadeRail } from './parkKit'
import { infoPanel, landFlora, landFore, landGround, landWall, MEADOW_POND, type LandZone } from './LandArt'
import { oceanSteps, waterTint } from './OceanArt'
import { endSteps } from './EndArt'
import { gardenSteps, glasshouseSteps } from './GlassArt'
import { districtBadge, districtSign, habitatLights, meadowSign, meadowSignWidth } from './DistrictArt'
import { nurserySteps } from './NurseryArt'
import { genomicsSteps, heritageSteps } from './SummitArt'
import { entranceSteps, plazaSteps, trailSteps } from './PlazaArt'
import { isthmusSteps, tunnelSteps } from './TunnelArt'
import { rndSteps, wharfSteps } from './WorksArt'
import type { PlotBuilder, PlotSpec } from './PlotArt'

/**
 * Horneado de un tramo del Santuario, por pasos: cada `yield` es un buen sitio para seguir en el fotograma
 * siguiente. El dibujante avanza un tramo cada vez, así que recorrer el parque nunca da tirones.
 */
const FEET = GROUND_Y - 22
/** Cuánto asoma la vegetación de un recinto fuera de su tramo (px). */
const OVERHANG = 26
const PANEL = ramp('#e2c88a')
/** Hasta este ancho, la laguna es una cala natural; las mayores llevan graderío. */
const COVE = 650

export function plotSteps(s: PlotSpec, out: PlotBuilder, endBase: number): Generator<void, void> {
  switch (s.kind) {
    case 'land': return landSteps(s, out)
    case 'aviary': return airSteps(s, out)
    case 'lagoon': return seaSteps(s, out)
    case 'entrance': return entranceSteps(s, out)
    case 'trail': return trailSteps(s, out, s.id ? dinoPortrait(s.id) : null)
    case 'plaza': return plazaSteps(s, out)
    case 'glasshouse': return glasshouseSteps(s, out)
    case 'garden': return gardenSteps(s, out)
    case 'tunnel': return tunnelSteps(s, out, waterTint(s.phase))
    case 'isthmus': return isthmusSteps(s, out, waterTint(s.phase))
    case 'nursery': return nurserySteps(s, out)
    case 'genomics': return genomicsSteps(s, out)
    case 'heritage': return heritageSteps(s, out)
    case 'rnd': return rndSteps(s, out)
    case 'end': return endSteps(s, out, endBase)
    case 'wharf': return wharfSteps(s, out)
  }
}

/** Recinto de la Reserva: paseo elevado detrás, muro de roca, hábitat propio y, para los semiacuáticos, su poza. */
function* landSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const { w, seed, phase } = s
  const shore = s.amphibious ? Math.round(w * AMPHIBIAN.shore) : undefined
  const z: LandZone = { x0: 0, x1: w, habitat: s.habitat, fence: s.fence, seed, meadow: s.mate !== null, ...(shore === undefined ? {} : { shore }) }
  const back = new Painter(w, GAME_HEIGHT)
  deck(back, 0, w, FEET)
  if (s.decor & 4) for (let x = 34; x < w - 20; x += 92) {
    paintLantern(back, x, FEET, 0.29, s.lit)
    if (s.lit) back.life.push(motion('glow', x, FEET - 22, 34, 30, '#fbbf24', { s: x % 7, z: 0 }))
  }
  gradeLit(back, phase, LIGHTS)
  out.still(back, 0)
  const wall = new Painter(w, GAME_HEIGHT)
  promenadeRail(wall, 0, w, FEET - 8, s.lit)
  landWall(wall, z)
  gradeLit(wall, phase, LIGHTS)
  if (s.lit) for (let x = 48; x < w - 10; x += 132) wall.life.push(motion('glow', x + 3, FEET - 21, 34, 30, '#ffcf6a', { s: x % 5 }))
  out.still(wall, 1)
  if (s.festival) {
    const flags = new Painter(w, GAME_HEIGHT)
    // Colgadas de postes, por encima de las cabezas del público.
    const span = w / Math.max(1, Math.round(w / 52))
    for (let x = 0; x <= w; x += span) post(flags, Math.round(x), FEET - 33, FEET - 6, 1.6, PINE)
    festoon(flags, 0, w, FEET - 33, s.festival, span, 6)
    gradePhase(flags, phase, 0.7)
    out.still(flags, 1)
  }
  yield
  // Las copas y las rocas de los costados pueden asomar sobre el sendero vecino.
  const O = OVERHANG
  const zo: LandZone = { ...z, x0: O, x1: w + O, ...(shore === undefined ? {} : { shore: shore + O }) }
  const left = new Painter(w + O * 2, GAME_HEIGHT)
  const right = new Painter(w + O * 2, GAME_HEIGHT)
  const ground = new Painter(w + O * 2, GAME_HEIGHT)
  landFlora(left, right, ground, zo)
  gradePhase(left, phase)
  gradePhase(right, phase)
  const stiff = s.habitat === 'snow' ? 1.3 : s.habitat === 'rocky' ? 1 : 2.1
  out.swing(left, 1, GROUND_Y + 3, stiff, seed, -O)
  out.swing(right, 1, GROUND_Y + 3, stiff, seed + 2.4, -O)
  // (L5·17/60) La arboleda fósil entre las plantas de los costados.
  if (s.flora > 0) fossilGrove(out, w, 70, (shore ?? w) - 60, GROVE_BASE, s.flora, seed, phase)
  yield
  landGround(ground, zo)
  if (s.enrich && s.diet) enrichment(ground, s.diet, O + (shore === undefined ? w - DISTRICTS.enrich : Math.max(40, shore - 34)))
  gradePhase(ground, phase)
  // Vida del recinto: brillo del agua en las charcas, mariposas de polen o brasas de nieve.
  if (shore === undefined && (s.habitat === 'water' || s.habitat === 'swamp')) ground.life.push(motion('glint', O + w * 0.36, GROUND_Y + 2, w * 0.36, 6, '#eaffff', { s: seed }))
  if (s.mate !== null) meadowLife(s, ground, O)
  out.still(ground, 1, -O)
  // (L5·2) Orquídeas y brotes del Cielo, colgados del borde del paseo.
  if (s.aerial) aerialGarden(out, w, 14, w - 14, FEET + 2, seed, phase)
  // En la Pradera Mixta el centro es de su rótulo: el del distrito se corre a un lado.
  lights(s, out, 0, shore ?? w, s.mate !== null ? w * 0.2 : (shore ?? w) / 2)
  if (s.mate !== null && s.id !== null && s.meadowName !== null) {
    const body = new Painter(w, GAME_HEIGHT)
    const glow = new Painter(w, GAME_HEIGHT)
    meadowSign(body, glow, s.meadowName, dinoPortrait(s.id), dinoPortrait(s.mate), Math.max(meadowSignWidth(s.meadowName) / 2 + 4, w / 2), s.lit)
    gradeLit(body, phase, LIGHTS)
    body.over(glow)
    out.still(body, 1)
  }
  if (s.dome) {
    const l = domeLampArt(phase)
    const c = createCanvas(w, GAME_HEIGHT)
    ctx2d(c).drawImage(l, 8, GROUND_Y - 2 - l.height)
    out.still(c, 1)
  }
  yield
  if (shore !== undefined) {
    const pool = poolArt(w - shore, false, seed)
    const b = new Painter(w, GAME_HEIGHT)
    b.paste(pool.back, shore, POOL_Y)
    gradePhase(b, phase)
    out.still(b, 1)
    out.add(motion('fall', w - 32, POOL_Y + 26, 12, 40, '#ffffff', { s: seed }))
    const f = new Painter(w, GAME_HEIGHT)
    f.paste(pool.front, shore, POOL_Y)
    gradePhase(f, phase)
    out.still(f, 2)
    out.add(motion('glint', shore + 24, GROUND_Y - AMPHIBIAN.surface, w - shore - 40, 9, '#f2fdff', { s: seed + 3, z: 2 }))
    yield
  }
  const front = new Painter(w, GAME_HEIGHT)
  landFore(front, z)
  gradePhase(front, phase)
  out.swing(front, 2, GAME_HEIGHT, 0.9, seed + 5)
}

/** (L5·37) Vida de la Pradera Mixta: el agua que brilla, pajarillos que corretean, mariposas de día y luciérnagas de noche. */
function meadowLife(s: PlotSpec, p: Painter, O: number): void {
  const { w, seed } = s
  const c = O + w / 2
  if (s.habitat !== 'swamp' && s.habitat !== 'water') p.life.push(motion('glint', c - MEADOW_POND * 0.8, GROUND_Y + 3, MEADOW_POND * 1.6, 6, '#eaffff', { s: seed }))
  if (s.phase === 'night') {
    for (let i = 0; i < 5; i++) p.life.push(motion('moth', O + w * (0.14 + i * 0.17), GROUND_Y - 30 - (i % 2) * 12, 48, 22, '#d6ff7a', { c2: '#ffffff', s: seed + i * 3 }))
    return
  }
  for (const [i, k] of (['#ffd24a', '#ff9ac0', '#8fc8ff', '#ffffff'] as const).entries()) p.life.push(motion('flit', O + w * (0.1 + i * 0.22), GROUND_Y - 30 - (i % 2) * 10, 84, 24, k, { c2: i % 2 ? '#5a2a60' : '#7a3a10', s: seed + i * 4 }))
  // Pequeños corredores entre las patas de los grandes: bajan a beber y a picotear.
  for (const [i, k] of (['#e8b04a', '#7fb86a', '#d8785a'] as const).entries()) p.life.push(motion('chick', c - MEADOW_POND - 70 + i * 26, GROUND_Y + 1 + i, 210, 0, k, { c2: '#fff4d8', s: seed + i * 3 }))
}

/** (L4·61, 67) Luz propia del hábitat entre `x0` y `x1`, y rótulo o chapa del distrito en `at`. */
function lights(s: PlotSpec, out: PlotBuilder, x0: number, x1: number, at: number, o: { base?: number; rim?: number } = {}): void {
  const body = new Painter(s.w, GAME_HEIGHT)
  const glow = new Painter(s.w, GAME_HEIGHT)
  if (s.district && s.districtName) districtSign(body, glow, s.district, s.districtName, at, s.lit, o.rim)
  else if (s.district) districtBadge(body, s.district, Math.round(at), o.rim === undefined ? undefined : o.rim - 7)
  habitatLights(body, glow, s.kind === 'aviary' ? 'sky' : s.kind === 'lagoon' ? 'water' : s.habitat, x0, x1, s.lit, s.seed, o.base)
  gradeLit(body, s.phase, LIGHTS)
  body.over(glow)
  out.still(body, 1)
}

/** Gran Aviario de una especie, con su panel y su comedero. */
function* airSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  yield* aviarySteps(s.w, s.phase, s.seed, out)
  const p = new Painter(s.w, GAME_HEIGHT)
  infoPanel(p, 34, FEET + 1, s.id ? dinoPortrait(s.id) : null, PANEL)
  if (s.enrich) feeder(p, Math.round(s.w * 0.43))
  gradePhase(p, s.phase)
  out.still(p, 1)
  if (s.aerial) aerialGarden(out, s.w, 60, s.w - 40, FEET + 3, s.seed, s.phase, { drop: 16 })
  if (s.flora > 0) fossilGrove(out, s.w, 80, s.w - 90, GROVE_BASE, s.flora, s.seed, s.phase)
  lights(s, out, 50, s.w - 30, s.w * 0.82)
  out.add(motion('glint', s.w * 0.4, GROUND_Y - 6, 40, 4, '#f4feff', { s: s.seed }))
}

/** Columpio-comedero con fruta, colgado de la red. */
function feeder(p: Painter, x: number): void {
  for (const d of [-9, 9]) p.line(x + d, 24, x + d, 62, 1, [214, 188, 132])
  p.begin()
  p.rect(x - 13, 62, 27, 3, [168, 120, 72])
  p.rect(x - 13, 62, 27, 1, [214, 168, 108])
  p.end({ ink: 0.55, shadow: 0.2 })
  for (const [d, c] of [[-9, [232, 92, 72]], [-4, [244, 188, 72]], [2, [232, 92, 72]], [7, [150, 200, 84]]] as const) {
    p.begin()
    p.rect(x + d, 58, 4, 4, c)
    p.put(x + d, 58, [255, 240, 210])
    p.end({ ink: 0.5, shadow: 0 })
  }
}

/** Laguna del Oceanario: gradas para las especies grandes; cala con cascadas para las demás. */
function* seaSteps(s: PlotSpec, out: PlotBuilder): Generator<void, void> {
  const tier = s.fence >= 5 ? 3 : s.fence >= 3 ? 2 : 1
  yield* oceanSteps({ w: s.w, surface: DISTRICTS.surface, bed: DISTRICTS.bed, phase: s.phase, tier, seed: s.seed, cove: s.w < COVE }, out)
  if (s.aerial) aerialGarden(out, s.w, 12, s.w - 12, DISTRICTS.surface - 9, s.seed, s.phase, { step: 74, drop: 9 })
  if (s.flora > 0) groveOnRim(out, s.w, 20, s.w - 20, DISTRICTS.surface - 9, s.flora, s.seed, s.phase)
  lights(s, out, 0, s.w, s.w * 0.27, { base: DISTRICTS.bed, rim: DISTRICTS.surface - 1 })
  const S = DISTRICTS.surface
  out.show = [0.14, 0.32, 0.68, 0.86].flatMap((f, i) => [
    motion('jet', s.w * f, S, i < 2 ? 34 : -34, i % 3 === 0 ? 40 : 48, '#f4feff', { s: i * 2 }),
    motion('jet', s.w * f, S, i < 2 ? 14 : -14, i % 3 === 0 ? 30 : 36, '#dff8ff', { s: i * 2 + 1 }),
  ])
}
