import { AMPHIBIAN, GAME_HEIGHT, GROUND_Y, SAFARI } from '../../game/config'
import type { HabitatId } from '../../game/ParkSystem'
import { post } from '../art/build'
import { broadleaf, scaleTree, treeFern } from '../art/flora'
import { clump, conifer, mass, rock, spread } from '../art/nature'
import { clamp, ramp, type Ramp } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { motion } from '../Motion'
import { POOL_Y, poolArt } from '../PoolArt'
import { landDivider, landFlora, landFore, landGround, type LandZone } from '../park/LandArt'
import { BARK, FERN, LEAF, LEAF_D, LIME, PINK, STONE } from '../park/parkKit'
import { hash } from '../sprites/dino/Raster'
import { beach, freeSign, mirror, planks, speciesSign, track, type Strip } from './islandKit'

/** Loma que cierra cada recinto por detrás, del color de su hábitat. */
interface Rise {
  readonly rock: Ramp
  readonly moss: Ramp
  readonly cap?: Ramp
  /** Alto de la loma (px) y tamaño de las caras de roca (0 = ladera suave). */
  readonly h: number
  readonly facet: number
}

const SNOW = ramp('#e6eef6', 0.8, '#6a86b8', '#ffffff')
const PINEG = ramp('#3f7358')
const RISE: Readonly<Record<HabitatId, Rise>> = {
  forest: { rock: ramp('#7f9464', 1, '#26405a'), moss: LEAF, h: 40, facet: 0 },
  plains: { rock: ramp('#b9b05e', 1, '#4a4a5a', '#fff8d0'), moss: LIME, h: 25, facet: 0 },
  swamp: { rock: ramp('#6f8558', 1, '#203a4a'), moss: LEAF_D, h: 26, facet: 0 },
  rocky: { rock: ramp('#c0906a', 1, '#4a2a4a', '#ffe8c8'), moss: ramp('#b9a858'), h: 50, facet: 13 },
  snow: { rock: ramp('#98a4b4', 1, '#2a3a60', '#ffffff'), moss: SNOW, cap: SNOW, h: 48, facet: 12 },
  water: { rock: ramp('#86a06a', 1, '#24485a'), moss: LEAF, h: 30, facet: 0 },
}

const zoneOf = (part: 0 | 2): readonly [number, number] => {
  const z = SAFARI.zones[part === 0 ? 0 : 1]
  return part === 0 ? [z[0] - 2, z[1] + 10] : [z[0] - 10, z[1] + 2]
}

/** Perfil de la loma: sube desde la playa y vuelve a bajar en la puerta del recinto. */
function riseAt(x: number, a: number, b: number, h: number, seed: number): number {
  const u = clamp((x - a) / (b - a), 0, 1)
  return GROUND_Y - Math.pow(Math.sin(u * Math.PI), 0.7) * (h + Math.sin(x * 0.03 + seed) * h * 0.22 + Math.sin(x * 0.071 + seed * 2) * h * 0.1)
}

/** Loma del fondo con su arboleda, algo apagada por la distancia. */
export function rise(st: Strip, a: number, b: number, habitat: HabitatId, seed: number): void {
  const r = RISE[habitat]
  const top = (x: number): number => riseAt(x, a, b, r.h, seed)
  st.still(0, (p) => {
    mass(p, a, b, top, GROUND_Y + 6, r.rock, { moss: r.moss, relief: 18, facet: r.facet, gully: r.facet ? 0.6 : 0.25, ridge: 0.8, seed, ...(r.cap ? { cap: r.cap, capTo: 16 } : {}), end: { ink: 0.45, shadow: 0 } })
    p.grade([0.94, 1, 1, 1, 0, 0, 0], [184, 214, 226], 0.13)
  })
  st.swing(0, GROUND_Y - r.h * 0.6, 1.2, seed + 1.3, (p) => {
    for (const [i, q] of spread(b - a - 70, Math.round((b - a) / 26), rngOf(seed + 3)).entries()) {
      const x = a + 35 + q
      const y = top(x) + 4
      const k = hash(i, seed, 7)
      const h = 18 + k * 13
      if (habitat === 'snow') conifer(p, x, y, h + 6, h * 0.5, PINEG, BARK, seed + i, SNOW)
      else if (habitat === 'forest') k > 0.5 ? conifer(p, x, y, h + 8, h * 0.5, LEAF_D, BARK, seed + i) : broadleaf(p, x, y, h + 5, h * 0.9, i % 3 ? LEAF : LIME, BARK, seed + i, i % 4 ? {} : { dots: PINK, dotAmount: 0.08 })
      else if (habitat === 'swamp') k > 0.45 ? scaleTree(p, x, y, h + 9, LEAF, BARK, seed + i) : clump(p, x, y - 3, 11, 7, LEAF_D, seed + i, { leaf: 3, ragged: 0.8 })
      else if (habitat === 'water') k > 0.4 ? treeFern(p, x, y, h + 7, FERN, BARK, seed + i) : clump(p, x, y - 3, 10, 6, LEAF, seed + i, { leaf: 3, ragged: 0.8 })
      else if (k > 0.6) clump(p, x, y - 1, 7 + k * 5, 4, habitat === 'rocky' ? r.moss : LIME, seed + i, { leaf: 3, ragged: 0.7, flat: true })
    }
    p.grade([0.94, 1, 1, 1, 0, 0, 0], [184, 214, 226], 0.13)
  })
}

const STIFF: Readonly<Record<HabitatId, number>> = { forest: 2.1, plains: 2.1, swamp: 2.1, rocky: 1, snow: 1.3, water: 2.1 }

/** Recinto terrestre: la loma, el paisaje de su hábitat, la puerta con la cerca y el cartel de quien vive en él. */
export function* landSection(st: Strip, part: 0 | 2, shore = false): Generator<void, void> {
  const { s } = st
  const { seed, habitat } = s
  const [a0, b0] = zoneOf(part)
  // En la ribera, la mitad que da al mar es poza: el suelo seco empieza donde acaba el agua.
  const cut = SAFARI.zones[0][0] + AMPHIBIAN.safariPool
  const a = shore && part === 0 ? cut - 6 : a0
  const b = shore && part === 2 ? SAFARI.islandW - cut + 6 : b0
  const z: LandZone = { x0: a, x1: b, habitat, fence: s.fence, seed }
  rise(st, a0 - (part === 0 ? 0 : 6) + (shore && part === 0 ? 30 : 0), b0 + (part === 0 ? 6 : 0) - (shore && part === 2 ? 30 : 0), habitat, seed)
  yield
  st.trio((l, r, c) => landFlora(l, r, c, z), STIFF[habitat], seed, (c) => {
    landGround(c, z)
    if (habitat === 'water' || habitat === 'swamp') c.life.push(motion('glint', a + (b - a) * 0.36, GROUND_Y + 2, (b - a) * 0.36, 4, '#eaffff', { s: seed }))
  })
  yield
  const gate = part === 0 ? st.x1 - 6 : st.x0 + 6
  st.still(1, (p) => {
    if (!shore) beach(p, part === 0 ? -1 : 1, seed)
    track(p, part === 0 ? (shore ? cut - 10 : 4) : st.x0, part === 0 ? st.x1 : shore ? SAFARI.islandW - cut + 10 : SAFARI.islandW - 5)
    landDivider(p, gate, s.fence, st.lit)
    const sx = part === 0 ? gate - 70 : gate + 18
    if (s.species) speciesSign(p, sx, GROUND_Y + 3, s.species)
    else freeSign(p, sx + 4, GROUND_Y + 3)
  })
  st.lamps(habitat, part === 0 ? a + 30 : a + 70, part === 0 ? b - 70 : b - 30)
  if (shore) {
    yield
    riverside(st, part, seed)
  }
  yield
  st.swing(3, GAME_HEIGHT, 0.8, seed + 5, (p) => landFore(p, { ...z, x0: a + 24, x1: b - 10, seed: seed + 9 }))
}

/** Poza de la ribera, del lado del mar, y la pasarela de tablones por la que el Rover la cruza. */
function riverside(st: Strip, part: 0 | 2, seed: number): void {
  const w = AMPHIBIAN.safariPool
  const x0 = part === 0 ? SAFARI.zones[0][0] : SAFARI.zones[1][1] - w
  const pool = poolArt(w, false, seed)
  const [back, front] = part === 0 ? [mirror(pool.back), mirror(pool.front)] : [pool.back, pool.front]
  const sea = part === 0 ? x0 : x0 + w
  const d = part === 0 ? -1 : 1
  st.still(1, (p) => {
    // Malecón de roca que cierra la poza por el lado del mar.
    for (let i = 0; i < 6; i++) rock(p, sea + d * (4 + i * 7), 134 + i * 1.6, 13 - i, 27 - i * 4, STONE, seed + i, { facet: 7, cap: i < 4 ? LEAF : undefined })
    p.paste(back, x0, POOL_Y)
    p.life.push(motion('fall', part === 0 ? x0 + 20 : x0 + w - 32, POOL_Y + 26, 12, 40, '#ffffff', { s: seed }), motion('foam', Math.min(sea + d * 10, sea + d * 52), 136, 42, 3, '#f6feff', { s: seed }))
  })
  st.still(2, (p) => {
    p.paste(front, x0, POOL_Y)
    for (const [i, k] of [2, 12, 23].entries()) rock(p, sea + d * k, GROUND_Y + 8 + i * 2, 11 - i * 2, 15 - i * 4, STONE, seed + 20 + i, { facet: 6, cap: i ? undefined : LEAF })
    p.life.push(motion('glint', x0 + 22, GROUND_Y - AMPHIBIAN.surface, w - 44, 9, '#f2fdff', { s: seed + 3 }))
    // Pasarela sobre pilotes, baja: la poza se ve entera por detrás.
    const a = part === 0 ? 0 : x0 - 14
    const b = part === 0 ? x0 + w + 14 : SAFARI.islandW
    for (let x = Math.ceil(a / 40) * 40 + 6; x < b; x += 40) post(p, x, 125, GAME_HEIGHT, 4, BARK, { kind: 'wood', cap: true })
    planks(p, a, b, 129, 11)
  })
}
