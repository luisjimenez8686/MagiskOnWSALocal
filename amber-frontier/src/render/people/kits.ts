import type { SpecialistId } from '../../game/SpecialistSystem'
import { AMBER, STEEL, WHITE } from '../art/build'
import { ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { inSkull, shine, tube, type Bones } from './Figure'
import { BLACK, tierRamp } from './gear'
import { divingDome, goggles, headlamp, strapAway } from './headwear'
import { isOuterBiome, isSea, type BiomeId, type OuterBiomeId, type SeaBiomeId } from '../../game/world/biomes'

/**
 * Ropa y protección de cada bioma: el equipo se la pone solo al llegar. Botas de pescador y mascarilla en el manglar,
 * parka con capucha en el bosque boreal, chaqueta ignífuga y visor en la caldera, turbante y gafas en las dunas,
 * capa y arnés en el dosel, sombrero de paja con velo en las magnolias, respirador en el Pérmico, gafas de espejo en
 * el salar, manta de lana a cuadros, bufanda y una hoja de ginkgo en el bosque dorado, y traje de buceo completo bajo el agua. En la mina, casco con lámpara y arnés reflectante; en los pilares del
 * cielo, casco de escalada con gafas, arnés con mosquetón y un pañuelo al viento.
 */
export type Kit = 'tar_marsh' | 'frost_plateau' | 'ash_peaks' | 'dive' | 'mine' | 'sky' | Exclude<OuterBiomeId, SeaBiomeId>

export function kitOf(biome: BiomeId): Kit | null {
  if (isSea(biome)) return 'dive'
  if (biome === 'geothermal_rift') return 'ash_peaks'
  if (biome === 'tar_marsh' || biome === 'frost_plateau' || biome === 'ash_peaks' || isOuterBiome(biome)) return biome
  return null
}

/** Color de abrigo, traje y capa de cada especialista: se les reconoce aunque vayan tapados. */
export const COAT: Readonly<Record<SpecialistId, Ramp>> = {
  tracker: ramp('#6fa038', 1, '#1f3a44', '#f2ffc8'),
  vet: ramp('#35b0a4', 1, '#163e66', '#eafff6'),
  photographer: ramp('#e09a30', 1, '#6a2430', '#fff2c0'),
  paleontologist: ramp('#d06a38', 1, '#541a34', '#ffe6bc'),
  ranger: ramp('#4f86c8', 1, '#1c2a60', '#ecf6ff'),
  engineer: ramp('#2fa868', 1, '#123f4a', '#ecffd8'),
}

export const NEOPRENE = ramp('#3c4660', 1, '#141830', '#b0c4ea')
export const WADER = ramp('#6a7440', 1, '#22303a', '#e6e8a8')
export const FUR = ramp('#e6ddce', 0.9, '#7a6478', '#ffffff')
export const SILVER = ramp('#a9b0ba', 1, '#3a3450', '#ffffff')
const SCARF = ramp('#e2873c', 1, '#6a2230', '#ffeeb8')
const SAND_CAPE = ramp('#e6cf9c', 1, '#7a5048', '#fffae0')
const RAIN = ramp('#4f9a54', 1, '#163c44', '#e8ffc0')
const WEB = ramp('#f07a2a', 1, '#7a2020', '#ffeab0')
const STRAW = ramp('#e8c878', 1, '#7a4a3a', '#fffbe0')
const PETAL = ramp('#f4a2c4', 1, '#9a3a70', '#ffffff')
const FILTER = ramp('#8a4ac0', 1, '#2c1658', '#f4d8ff')
const GAITER = ramp('#eef2f6', 0.9, '#6a78a8', '#ffffff')
const SKYBAND = ramp('#2f9fe0')
const FIRE_LENS = ramp('#f2702a', 1, '#8a1420', '#fff0a0')
const MIRROR = ramp('#6cc4f4', 1, '#8a78d0', '#ffffff')
const LEAF = ramp('#7dbb48', 1, '#1f4a3a', '#f4ffb8')
const TARTAN = ramp('#b9502c', 1, '#4a1a34', '#ffd8a0')
const TARTAN_GOLD = ramp('#f0bc48', 1, '#8a4a22', '#fff6c8')
const TARTAN_PINE = ramp('#4f6a3c', 1, '#1f2c3a', '#d8e8a0')
const GINKGO = ramp('#f6cc3c', 1, '#a05a1c', '#fffbc0')
const HIVIS = ramp('#ff9a2e', 1, '#8a2a1c', '#fff2b4')
const CORD = ramp('#e8c868', 1, '#7a4a2a', '#fffbe0')
const REFLEX = ramp('#e8f0f4', 0.9, '#6a78a0', '#ffffff')

/** Casco de minero en el color de cada cual: nervio central, ala corta y banda reflectante. `turned`: de espaldas. */
function hardHat(p: Painter, b: Bones, id: SpecialistId, k: number, turned: boolean): void {
  const [x, y] = at(b)
  const r = COAT[id]
  p.begin()
  for (let dy = -13; dy <= -3; dy++) for (let dx = -10; dx <= 10; dx++) {
    const u = (dx - 0.4) / 9.6
    const v = (dy + 3) / 10
    if (u * u + v * v > 1) continue
    const rib = Math.abs(dx - (turned ? 0 : 1 - k)) < 1 && dy < -5
    p.put(x + dx, y + dy, dy >= -5 && dy < -3 ? tone(REFLEX, 0.35 - u * 0.4) : tone(r, shine(u, (dy + 8) / 9) + 0.1 + (rib ? 0.5 : 0)))
  }
  p.end({ ink: 0.62, shadow: 0.28 })
  // Ala: por delante sobresale como una visera.
  p.begin()
  const front = turned ? 10 : 12 - k * 2
  for (let dx = -10; dx <= front; dx++) for (let j = 0; j < 2; j++) p.put(x + dx, y - 3 + j + (dx > 8 ? 1 : 0), tone(r, j === 0 ? 0.55 - dx * 0.03 : -0.45))
  p.end({ ink: 0.6, shadow: 0.42 })
}

/** Casco de escalada: calota lisa con respiraderos y una franja clara, sin ala. */
function climbHelmet(p: Painter, b: Bones, id: SpecialistId, k: number, turned: boolean): void {
  const [x, y] = at(b)
  const r = COAT[id]
  p.begin()
  for (let dy = -13; dy <= -2; dy++) for (let dx = -10; dx <= 10; dx++) {
    const u = (dx - 0.2) / 9.7
    const v = (dy + 2) / 10.6
    if (u * u + v * v > 1) continue
    // Tres ranuras a cada lado y una franja blanca que recorre la coronilla.
    const mid = turned ? 0 : 3.4 - k * 3.4
    const vent = dy > -10 && dy < -6 && Math.abs(Math.abs(dx - mid) - 4.4) < 0.9
    const band = Math.abs(dx - mid + (dy + 8) * 0.12) < 1.5
    p.put(x + dx, y + dy, vent ? tone(BLACK, 0.2) : tone(band ? WHITE : r, shine(u, (dy + 7) / 9) + 0.12 - (dy > -4 ? 0.35 : 0)))
  }
  p.end({ ink: 0.62, shadow: 0.28 })
}

/** Arnés de escalada: tirantes, cinturón con mosquetón, perneras y una vuelta de cuerda al costado. */
function climbHarness(p: Painter, b: Bones, turned: boolean): void {
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  for (const s of turned ? [-1, 1] : [-1, 0.7]) for (let j = 0; j < 13; j++) p.rect(Math.round(x + s * (turned ? 4.4 - j * 0.6 : 4.7 - j * 0.12)), y + 1 + j, 2, 1, tone(WEB, 0.42 - s * 0.2 - j * 0.02))
  p.begin()
  p.rect(x - 7, y + 13, 14, 3, tone(WEB, 0.3))
  p.rect(x - 7, y + 13, 14, 1, tone(WEB, 0.7))
  p.end({ ink: 0.5, shadow: 0.2 })
  if (turned) return
  p.begin()
  p.area(x + 2, y + 13, x + 6, y + 19, (i, j) => ((i === x + 3 || i === x + 4) && j > y + 13 && j < y + 18 ? null : tone(STEEL, 0.6)))
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.area(x - 9, y + 12, x - 2, y + 21, (i, j) => {
    const d = Math.hypot((i - x + 5.5) / 3.4, (j - y - 16.5) / 4.4)
    return d > 1 || d < 0.4 ? null : tone(CORD, (i + j) % 3 === 0 ? -0.3 : 0.4)
  })
  p.end({ ink: 0.5, shadow: 0.1 })
}

/** Arnés reflectante: dos tirantes y una banda en la cintura. `far` = separación de los tirantes. */
function harness(p: Painter, b: Bones, turned: boolean): void {
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  for (const s of turned ? [-1, 1] : [-1, 0.72]) for (let j = 0; j < 13; j++) {
    const k = turned ? 4.4 - j * 0.62 : 4.6 - Math.abs(j - 7) * 0.1
    const px = Math.round(x + s * k)
    p.rect(px, y + 1 + j, 2, 1, tone(HIVIS, 0.4 - s * 0.2))
    p.rect(px + (s < 0 ? 1 : 0), y + 1 + j, 1, 1, tone(REFLEX, 0.6 - s * 0.2))
  }
  p.rect(x - 7, y + 12, 14, 3, tone(HIVIS, 0.3))
  p.rect(x - 7, y + 13, 14, 1, tone(REFLEX, 0.7))
}

/** Tela a cuadros: franjas doradas y de pino que se cruzan sobre el teja. `x` e `y`, en px de la tela. */
const plaid = (x: number, y: number): Ramp => {
  const i = ((Math.round(x) % 7) + 7) % 7
  const j = ((Math.round(y) % 7) + 7) % 7
  return i === 0 || j === 0 ? TARTAN_GOLD : i === 3 || j === 3 ? TARTAN_PINE : TARTAN
}

/** Hoja de ginkgo: un abanico con su hendidura y su rabillo. */
function ginkgo(p: Painter, x: number, y: number): void {
  p.begin()
  p.area(x - 5, y - 6, x + 6, y + 2, (i, j) => {
    const dx = i - x
    const dy = y - j
    const d = Math.hypot(dx, dy)
    return dy < 0 || d > 5.4 || Math.abs(dx) > dy * 1.15 + 0.4 || (Math.abs(dx) < 0.5 && dy > 3) ? null : tone(GINKGO, 0.55 - Math.abs(dx) * 0.09 + (Math.round(dx + dy) % 2 === 0 ? 0.12 : -0.12))
  })
  p.line(x, y, x - 1, y + 3, 1, tone(GINKGO, -0.5))
  p.end({ ink: 0.55, shadow: 0.2 })
}

const at = (b: Bones): readonly [number, number] => [Math.round(b.head[0]), Math.round(b.head[1])]

/** Tela lisa o con dibujo. */
type Cloth = Ramp | ((x: number, y: number) => Ramp)
const dye = (c: Cloth, x: number, y: number): Ramp => (typeof c === 'function' ? c(x, y) : c)

/** Capa por la espalda, con vuelo: se abomba sobre la mochila (`pack` = px de bulto). */
function cape(p: Painter, b: Bones, r: Cloth, len: number, sway: number, pack: number, hem?: Ramp): void {
  const [cx, cy] = b.chest
  p.begin()
  for (let j = 0; j < len; j++) {
    const k = j / len
    const hump = Math.min(1, j / 4) * pack * (1 - Math.max(0, k - 0.55) * 0.5)
    const left = cx - 7 - hump - k * 5 - Math.max(0, k - 0.4) * sway * 4 - Math.sin(k * 5 + sway) * 0.7
    const right = cx + 3 - k * 4
    for (let x = Math.floor(left); x < right; x++) {
      const u = (x - left) / Math.max(1, right - left)
      p.put(x, cy - 1 + j, tone(hem && j > len - 3 ? hem : dye(r, x - left, j), 0.3 - u * 0.7 + Math.sin(u * 9 + k * 2) * 0.28 - k * 0.15))
    }
  }
  p.end({ ink: 0.62, shadow: 0.2 })
}

/** La capa vista por detrás: cae desde los hombros y se abre abajo. */
function capeAway(p: Painter, b: Bones, r: Cloth, len: number, sway: number, hem?: Ramp): void {
  const [cx, cy] = b.chest
  p.begin()
  for (let j = 0; j < len; j++) {
    const k = j / len
    const w = Math.min(8.6, 3.6 + j * 2.4) + k * 3.4
    const mid = cx - Math.max(0, k - 0.4) * sway
    for (let x = Math.floor(mid - w); x <= mid + w; x++) {
      const u = (x - mid) / w
      p.put(x, cy - 2 + j, tone(hem && j > len - 3 ? hem : dye(r, x - mid, j), 0.18 - u * 0.4 + Math.sin(u * 8 + k * 1.6) * 0.26 - k * 0.15))
    }
  }
  p.end({ ink: 0.62, shadow: 0.2 })
}

/** Lo que se ve de la ropa del bioma por la espalda. */
export function kitAway(p: Painter, kit: Kit, b: Bones, sway: number): void {
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  switch (kit) {
    case 'ochre_dunes': return capeAway(p, b, SAND_CAPE, 31, sway, SCARF)
    case 'primordial_canopy': return capeAway(p, b, RAIN, 29, sway)
    case 'mirror_salt': return capeAway(p, b, GAITER, 28, sway, SKYBAND)
    case 'golden_grove': return capeAway(p, b, plaid, 17, sway * 0.5, TARTAN_GOLD)
    case 'ash_peaks':
      tube(p, [[x - 5.4, y - 0.4, 2.6], [x + 5.4, y - 0.4, 2.6]], SILVER, { l: 0.05 })
      p.rect(x - 7, y + 9, 15, 2, tone(AMBER, 0.6))
      p.rect(x - 7, y + 10, 15, 1, tone(AMBER, 0.95))
      return
    case 'permian_basin':
      tube(p, [[x - 5.4, y, 2.2], [x + 5.4, y, 2.2]], FILTER, { l: 0.05 })
      return
    case 'mine':
      return harness(p, b, true)
    case 'sky':
      return climbHarness(p, b, true)
    default:
      return
  }
}

/** Lo que cubre la cabeza por detrás. */
export function kitHeadAway(p: Painter, kit: Kit, id: SpecialistId, b: Bones, tier: number, sway: number): void {
  const [x, y] = at(b)
  /** Tela que rodea el cuello y la nuca, anudada. */
  const wrap = (r: Ramp, from: number, stripe?: Ramp): void => {
    p.begin()
    for (let dy = from; dy <= 10; dy++) for (let dx = -8; dx <= 8; dx++) if (inSkull(-Math.abs(dx) * 0.9, Math.min(6.6, dy * 0.75), 0.6)) p.put(x + dx, y + dy, tone(stripe && dy === from + 3 ? stripe : r, shine(dx / 9, (dy - 5) / 9) + ((dy * 2 + dx) % 5 === 0 ? -0.25 : 0.08)))
    p.end({ ink: 0.58, shadow: 0.2 })
  }
  switch (kit) {
    case 'tar_marsh':
      p.rect(x - 7, y + 3, 15, 1, tone(BLACK, 0.4))
      strapAway(p, b, id === 'paleontologist' || id === 'ranger' ? -9 : -6, BLACK, 1.6)
      return
    case 'frost_plateau':
      // Pelo que asoma por el borde, capucha de tres paños cosidos y su cordón en la nuca.
      p.begin()
      for (let dy = -13; dy <= 9; dy++) for (let dx = -13; dx <= 13; dx++) if (inSkull(-Math.abs(dx), dy * 0.94, 4.4 + ((dx * 5 + dy * 3) % 4 === 0 ? 0.8 : 0))) p.put(x + dx, y + dy, tone(FUR, shine(dx / 13, dy / 14) + ((dx + dy * 2) % 3 === 0 ? -0.3 : 0.15)))
      p.end({ ink: 0.55, shadow: 0.2 })
      p.begin()
      for (let dy = -11; dy <= 11; dy++) for (let dx = -10; dx <= 10; dx++) {
        if (!inSkull(-Math.abs(dx), dy * 0.92, 2.2)) continue
        const seam = Math.abs(Math.abs(dx) - 3.4 - dy * 0.05) < 0.5
        const fold = dy > 3 && (dy + Math.round(Math.abs(dx) * 0.4)) % 3 === 0
        p.put(x + dx, y + dy, tone(COAT[id], shine(dx / 10, dy / 12) * 0.85 + (seam ? -0.42 : 0) + (fold ? -0.28 : 0.04)))
      }
      p.end({ ink: 0.62, shadow: 0.24 })
      p.rect(x - 4, y + 7, 9, 1, tone(BLACK, 0.4))
      p.rect(x - 1, y + 6, 3, 3, tone(AMBER, 0.5))
      return
    case 'ash_peaks':
      strapAway(p, b, 0, BLACK)
      return
    case 'ochre_dunes':
      wrap(SCARF, 2)
      for (const s of [-1, 1] as const) tube(p, [[x + s, y + 5, 2.2], [x + s * 4 - sway * 0.4, y + 10, 2], [x + s * 4.6 - sway, y + 15, 0.8]], SCARF, { fold: 1, l: s < 0 ? 0.1 : -0.15 })
      strapAway(p, b, 0, BLACK)
      return
    case 'magnolia_vale':
      kitHead(p, kit, id, b, tier, sway, 1)
      return
    case 'permian_basin':
      strapAway(p, b, 0, BLACK)
      strapAway(p, b, 5, BLACK, 0.8)
      return
    case 'mirror_salt':
      wrap(GAITER, 3, SKYBAND)
      strapAway(p, b, 0, SKYBAND)
      return
    case 'golden_grove':
      wrap(COAT[id], 5)
      for (const s of [-1, 1] as const) tube(p, [[x + s, y + 8, 2.4], [x + s * 2.6 - sway * 0.3, y + 13, 2.2], [x + s * 3 - sway * 0.6, y + 18, 1.8]], COAT[id], { fold: 1, l: s < 0 ? 0.15 : -0.1 })
      return
    case 'dive':
      divingDome(p, b, COAT[id])
      return
    case 'mine':
      hardHat(p, b, id, 0, true)
      return
    case 'sky':
      wrap(COAT[id], 4)
      climbHelmet(p, b, id, 0, true)
      strapAway(p, b, -6, BLACK, 1.8)
      return
    default:
      return
  }
}

/** Lo que va por detrás del cuerpo. */
export function kitBack(p: Painter, kit: Kit, b: Bones, sway: number, pack: number): void {
  if (kit === 'ochre_dunes') cape(p, b, SAND_CAPE, 31, sway, pack, SCARF)
  else if (kit === 'primordial_canopy') cape(p, b, RAIN, 29, sway, pack)
  else if (kit === 'mirror_salt') cape(p, b, GAITER, 28, sway, pack, SKYBAND)
  else if (kit === 'golden_grove') cape(p, b, plaid, 18, sway * 0.6, pack * 0.75, TARTAN_GOLD)
  else if (kit === 'sky') {
    // Las dos puntas del pañuelo, que se lleva el viento.
    const [x, y] = at(b)
    for (const [d, l] of [[0, 14], [3, 10]] as const) tube(p, [[x - 5, y + 9 + d * 0.4, 2], [x - 5 - l * 0.55 - sway, y + 9 + d + sway * 0.6, 2], [x - 5 - l - sway * 1.8, y + 10 + d * 1.4 - sway, 0.9]], SCARF, { fold: 1, l: d ? -0.15 : 0.1 })
  }
}

/** Lo que va sobre el pecho y los hombros. */
export function kitChest(p: Painter, kit: Kit, b: Bones, tier: number): void {
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  switch (kit) {
    case 'primordial_canopy': {
      // Capa sobre los hombros y arnés de escalada con mosquetón.
      for (let i = 0; i < 12; i++) {
        p.rect(x - 4 + i * 0.62, y + 3 + i, 2, 1, tone(WEB, 0.4 - i * 0.04))
        p.rect(x + 6 - i * 0.5, y + 3 + i, 1, 1, tone(WEB, 0))
      }
      p.begin()
      p.rect(x - 6, y + 15, 13, 2, tone(WEB, 0.3))
      p.end({ ink: 0.5, shadow: 0.2 })
      p.begin()
      p.area(x + 2, y + 13, x + 6, y + 19, (i, j) => ((i === x + 3 || i === x + 4) && j > y + 13 && j < y + 18 ? null : tone(STEEL, 0.6)))
      p.end({ ink: 0.5, shadow: 0 })
      tube(p, [[x - 7, y + 1, 2.4], [x, y - 0.6, 2.2], [x + 6, y + 1, 2]], RAIN, { fold: 0.7 })
      return
    }
    case 'ash_peaks':
      // Cuello alto ignífugo con ribete reflectante.
      tube(p, [[x - 5.4, y - 0.4, 2.6], [x + 5.4, y - 0.4, 2.6]], (s) => (Math.abs(s - 5) < 0.7 ? BLACK : SILVER), { l: 0.05 })
      p.rect(x - 7, y + 9, 14, 2, tone(AMBER, 0.6))
      p.rect(x - 7, y + 10, 14, 1, tone(AMBER, 0.95))
      return
    case 'permian_basin':
      tube(p, [[x - 5.4, y, 2.2], [x + 5.4, y, 2.2]], FILTER, { l: 0.05 })
      p.rect(x - 6, y + 3, 3, 4, tone(FILTER, 0.4))
      p.rect(x - 5, y + 4, 1, 2, tone(AMBER, 0.9))
      return
    case 'mirror_salt':
      tube(p, [[x - 7, y + 1.4, 2.4], [x, y, 2.4], [x + 6, y + 1.4, 2]], GAITER, { fold: 0.6 })
      return
    case 'ochre_dunes':
      tube(p, [[x - 7, y + 1.4, 2.4], [x - 1, y + 0.6, 2.6], [x + 6, y + 1.6, 2]], SAND_CAPE, { fold: 0.8 })
      return
    case 'golden_grove': {
      // Manta de lana a cuadros sobre los hombros, en pico por delante, con su fleco.
      p.begin()
      for (let j = -1; j <= 11; j++) {
        const w = Math.min(8, 5.4 + (j + 1) * 1.1)
        for (let dx = -Math.ceil(w); dx <= Math.ceil(w); dx++) {
          if (Math.abs(dx) > w || j > 11 - Math.abs(dx - 1.5) * 0.62) continue
          const edge = j > 10 - Math.abs(dx - 1.5) * 0.62
          p.put(x + dx, y + j, edge ? tone(TARTAN_GOLD, (dx & 1) === 0 ? 0.35 : -0.35) : tone(plaid(dx + 1, j + 2), 0.35 - (dx / w) * 0.4 - j * 0.03))
        }
      }
      p.end({ ink: 0.6, shadow: 0.24 })
      return
    }
    case 'mine':
      return harness(p, b, false)
    case 'sky':
      tube(p, [[x - 5, y + 0.6, 2.2], [x, y - 0.4, 2.4], [x + 5.4, y + 0.8, 2]], SCARF, { fold: 0.8 })
      return climbHarness(p, b, false)
    case 'dive': {
      // Chaleco de flotabilidad: franjas, manómetro y tubo del regulador.
      const m = tierRamp(tier)
      p.rect(x - 6, y + 3, 2, 12, tone(BLACK, 0.4))
      p.rect(x + 5, y + 4, 1, 11, tone(BLACK, 0.2))
      p.rect(x - 6, y + 8, 13, 1, tone(BLACK, 0.3))
      p.rect(x - 6, y + 15, 13, 2, tone(m, 0.3))
      p.begin()
      p.rect(x - 5, y + 5, 4, 4, tone(m, 0.5))
      p.rect(x - 4, y + 6, 2, 2, tone(WHITE, 0.8))
      p.end({ ink: 0.5, shadow: 0.2 })
      return
    }
    default:
      return
  }
}

/** Lo que tapa la cara o la cabeza, por encima del sombrero propio. */
export function kitHead(p: Painter, kit: Kit, id: SpecialistId, b: Bones, tier: number, sway: number, k = 0): void {
  const [x, y] = at(b)
  switch (kit) {
    case 'tar_marsh':
      // Mascarilla de campo con válvula, y linterna.
      p.begin()
      for (let dy = 2; dy <= 8; dy++) for (let dx = -1; dx <= 8; dx++) if (inSkull(dx * 0.92, dy * 0.92) && !(dy === 2 && dx < 2)) p.put(x + dx, y + dy, tone(GAITER, shine(dx / 9, (dy - 4) / 8) - (dy === 5 ? 0.4 : 0)))
      p.end({ ink: 0.55, shadow: 0.2 })
      p.line(x - 5, y + 1, x, y + 4, 1, tone(BLACK, 0.4))
      p.rect(x + 4, y + 5, 2, 2, tone(COAT[id], 0.3))
      headlamp(p, b, id === 'paleontologist' || id === 'ranger' ? -8 : -6, tier, 5 - k * 4)
      return
    case 'frost_plateau': {
      // Capucha con ribete de piel alrededor de la cara.
      p.begin()
      for (let dy = -12; dy <= 10; dy++) for (let dx = -12; dx <= 10; dx++) {
        if (!inSkull(dx, dy * 0.94, 3.4) || inSkull(dx - 2, dy, -0.4)) continue
        if (dx > 2 && dy > -6) continue
        p.put(x + dx, y + dy, tone(COAT[id], shine((dx + 1) / 12, dy / 13) + 0.05 + (Math.abs(dy - 2) < 0.6 && dx < -4 ? -0.4 : 0)))
      }
      p.end({ ink: 0.62, shadow: 0.24 })
      p.begin()
      for (let i = 0; i <= 40; i++) {
        const a = -2.35 + (i / 40) * 4.55
        const fx = x + 1.8 + Math.sin(a) * 7.9 * (a > 1.6 ? 0.9 : 1)
        const fy = y + 0.6 - Math.cos(a) * 8.6
        for (let k = 0; k < 5; k++) p.put(fx + ((k * 7 + i) % 3) - 1, fy + ((k * 5 + i * 2) % 3) - 1, tone(FUR, ((i * 7 + k * 3) % 5) * 0.22 - 0.1 - (a > 0.6 ? 0.25 : 0)))
      }
      p.end({ ink: 0.35, shadow: 0.3 })
      return
    }
    case 'ash_peaks':
      goggles(p, b, 0, BLACK, FIRE_LENS, BLACK, true)
      return
    case 'ochre_dunes':
      // Pañuelo enrollado sobre nariz y boca, con la punta al viento.
      if (k === 0) tube(p, [[x - 6, y + 5, 2.6], [x - 12 - sway, y + 6 + sway * 0.5, 2.4], [x - 18 - sway * 2, y + 9 - sway, 1]], SCARF, { fold: 1 })
      p.begin()
      for (let dy = 2; dy <= 10; dy++) for (let dx = -7; dx <= 8; dx++) {
        if (dy < 3 - dx * 0.12 || !inSkull(dx * 0.9, Math.min(6.6, dy * 0.75), 0.6)) continue
        p.put(x + dx, y + dy, tone(SCARF, shine(dx / 9, (dy - 5) / 9) + ((dy * 2 + dx) % 5 === 0 ? -0.35 : 0.08)))
      }
      p.end({ ink: 0.58, shadow: 0.2 })
      goggles(p, b, 0, ramp('#a8702c'), AMBER, BLACK, true)
      return
    case 'golden_grove': {
      // Bufanda de punto en el color de cada cual, con la punta colgando, y una hoja de ginkgo prendida.
      const c = COAT[id]
      if (k === 0) tube(p, [[x - 3, y + 10, 2.4], [x - 4 - sway * 0.3, y + 15, 2.3], [x - 4.6 - sway * 0.8, y + 20, 2]], (s) => (Math.round(s) % 4 === 0 ? TARTAN_GOLD : c), { fold: 0.6 })
      p.begin()
      for (let dy = 6; dy <= 12; dy++) for (let dx = -7; dx <= 7; dx++) if (Math.hypot(dx / 7.4, (dy - 9) / 3.4) <= 1) p.put(x + dx, y + dy, tone(c, shine(dx / 9, (dy - 9) / 5) + ((dx + dy * 2) % 3 === 0 ? -0.28 : 0.12)))
      p.end({ ink: 0.58, shadow: 0.24 })
      ginkgo(p, x - 6, y - 6)
      return
    }
    case 'primordial_canopy':
      // Hoja prendida en la cinta.
      p.begin()
      p.area(x - 9, y - 13, x - 3, y - 5, (i, j) => (Math.abs(i - x + 6 - (j - y + 9) * 0.3) > 2.4 - Math.abs(j - y + 9) * 0.45 ? null : tone(LEAF, i < x - 6 ? 0.6 : 0)))
      p.end({ ink: 0.55, shadow: 0.2 })
      return
    case 'magnolia_vale': {
      // Pamela de paja con cinta, una magnolia prendida y velo contra el polen.
      for (let dy = -4; dy <= 8; dy++) for (let dx = -8; dx <= 9; dx++) if (inSkull(dx * 0.86, dy * 0.8, 0.6)) p.put(x + dx, y + dy, rgb('#fff4fa'), (dx + dy) % 3 === 0 ? 0.42 : 0.16)
      p.begin()
      for (let dy = -13; dy <= -4; dy++) for (let dx = -7; dx <= 8; dx++) {
        const w = Math.min(7, 4 + (dy + 13) * 1.6)
        if (Math.abs(dx - 0.5) > w) continue
        p.put(x + dx, y + dy, dy >= -6 ? tone(PETAL, 0.1 - dx * 0.06) : tone(STRAW, shine(dx / 8, (dy + 6) / 10) + 0.15 + ((dx + dy * 2) % 3 === 0 ? -0.25 : 0)))
      }
      p.end({ ink: 0.6, shadow: 0.24 })
      p.begin()
      for (let dx = -14; dx <= 15; dx++) {
        const u = (dx - 0.5) / 14.5
        const c = -4 + u * u * 2.2
        for (let k = 0; k < 3; k++) p.put(x + dx, y + Math.round(c) + k - 1, tone(STRAW, (k === 0 ? 0.7 : k === 1 ? 0.15 : -0.6) + (dx % 3 === 0 ? -0.2 : 0)))
      }
      p.end({ ink: 0.6, shadow: 0.45 })
      p.begin()
      for (const [dx, dy, l] of [[-1, 0, 0.3], [1, 0, 0.1], [0, -1, 0.9], [0, 1, -0.1], [-1, -1, 0.6], [1, -1, 0.5], [-2, 0, 0.2], [2, 0, 0], [0, -2, 0.8], [-1, 1, 0], [1, 1, -0.2]] as const) p.put(x - 3 + dx, y - 7 + dy, tone(PETAL, l + 0.3))
      p.end({ ink: 0.45, shadow: 0.2 })
      p.put(x - 3, y - 7, tone(AMBER, 0.8))
      return
    }
    case 'permian_basin':
      // Respirador de doble filtro y visor panorámico.
      goggles(p, b, 0, BLACK, AMBER, BLACK, true)
      p.begin()
      for (let dy = 3; dy <= 8; dy++) for (let dx = 0; dx <= 8; dx++) if (inSkull(dx * 0.9, dy * 0.9)) p.put(x + dx, y + dy, tone(BLACK, 0.5 - (dy - 3) * 0.14))
      p.end({ ink: 0.55, shadow: 0.2 })
      for (const dx of [0, 7]) {
        p.begin()
        p.area(x + dx - 2, y + 4, x + dx + 3, y + 9, (i, j) => (Math.hypot(i - x - dx, j - y - 6.2) > 2.6 ? null : tone(FILTER, 0.5 - (j - y - 4) * 0.2)))
        p.end({ ink: 0.55, shadow: 0.2 })
      }
      p.line(x - 6, y + 1, x - 2, y + 5, 1, tone(BLACK, 0.3))
      return
    case 'mirror_salt':
      p.begin()
      for (let dy = 3; dy <= 10; dy++) for (let dx = -7; dx <= 8; dx++) if (inSkull(dx * 0.92, Math.min(6.6, dy * 0.75), 0.4) && dy >= 4 - dx * 0.12) p.put(x + dx, y + dy, tone(dy === 6 ? SKYBAND : GAITER, shine(dx / 9, (dy - 5) / 9) + 0.1))
      p.end({ ink: 0.55, shadow: 0.2 })
      goggles(p, b, 0, WHITE, MIRROR, SKYBAND, true)
      return
    case 'mine':
      hardHat(p, b, id, k, false)
      headlamp(p, b, -7, tier, 6 - k * 5)
      return
    case 'sky':
      climbHelmet(p, b, id, k, false)
      goggles(p, b, -6, BLACK, MIRROR, BLACK, true)
      // Barbuquejo.
      p.line(x - 3, y + 1, x + 1, y + 8, 1, tone(BLACK, 0.3))
      return
    default:
      return
  }
}

