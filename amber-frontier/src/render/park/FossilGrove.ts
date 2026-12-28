import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import { plantOf, type PlantId } from '../../game/paleoFlora'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { motion } from '../Motion'
import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { clump, crown, limb, tuft } from '../art/nature'
import { fernBush } from '../art/flora'
import { PLANT_ART } from '../art/fossilPlants'
import { gradePhase } from '../backgrounds/biomeKit'
import { hash } from '../sprites/dino/Raster'
import type { PlotBuilder } from './PlotArt'

/**
 * (L5·17) Arboleda fósil: ginkgos jóvenes nacidos de las semillas que guardaban las raíces de la mina, dorados como en
 * otoño, con cicas al pie y el suelo alfombrado de hojas en abanico. En las lagunas van en jardineras, sobre el borde.
 * (L5·60) Y las otras once plantas de la paleobotánica, cada una con su silueta y lo que crece o cae a su pie.
 */
const GOLD = ramp('#e8b23a', 1.05, '#7a3f1c', '#fff6b0')
const LIME = ramp('#c3c04a', 1, '#4a5a1e', '#fbffb8')
const BARK = ramp('#8d7a68', 1, '#3a2a34', '#e6d6bc')
const CYCAD = ramp('#5f9a55', 1, '#17403a', '#e2ffa0')
const POT = ramp('#b9a68c', 1, '#4a3a44', '#fff2d8')
const FERN = ramp('#6aa84e', 1, '#1d4a3a', '#e6ff9e')
const FAN = ramp('#f2c248', 1, '#a05a20', '#fff6b8')

/** Un ginkgo de `h` px con el pie en `base`: tronco recto, ramas que suben y pisos de hoja sueltos, más anchos abajo. */
function ginkgo(p: Painter, x: number, base: number, h: number, s: number): void {
  const lean = (hash(s, 3) - 0.5) * 4
  limb(p, [[x, base], [x + lean * 0.4, base - h * 0.5], [x + lean, base - h * 0.92]], Math.max(2.4, h * 0.075), 1, BARK, s, { bark: 0.7 })
  const tiers = Math.max(3, Math.round(h / 11))
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1)
    const y = base - h * (0.4 + t * 0.52)
    const w = h * (0.27 - t * 0.17)
    const side = i % 2 ? 1 : -1
    const cx = x + lean * (0.4 + t * 0.6)
    const reach = w * (0.75 + hash(i, s) * 0.3)
    limb(p, [[cx, y + h * 0.12], [cx + side * reach * 0.5, y + 2], [cx + side * reach, y - 2]], 1.6, 0.8, BARK, s + i)
    limb(p, [[cx, y + h * 0.1], [cx - side * reach * 0.6, y + 3]], 1.4, 0.8, BARK, s + i + 9)
    // Hojas en abanico, en manojos aplastados; los de abajo aún verdean.
    const r = t < 0.3 && hash(i, s, 5) > 0.35 ? LIME : GOLD
    clump(p, cx + side * reach * 0.62, y - 2, w * 0.62, h * 0.085 + 1, r, s + i * 3, { leaf: 3, ragged: 0.72, flat: true, dots: FAN, dotAmount: 0.16, end: { ink: 0.4, shadow: 0.14 } })
    clump(p, cx - side * reach * 0.5, y + 1, w * 0.55, h * 0.075 + 1, i % 3 === 0 ? LIME : GOLD, s + i * 3 + 1, { leaf: 3, ragged: 0.72, flat: true, dots: FAN, dotAmount: 0.16, end: { ink: 0.4, shadow: 0.14 } })
  }
  clump(p, x + lean, base - h * 0.95, h * 0.085 + 1, h * 0.07 + 1, GOLD, s + 77, { leaf: 3, ragged: 0.6, dots: FAN, dotAmount: 0.2, end: { ink: 0.4, shadow: 0.1 } })
}

/** Un ejemplar joven de la planta elegida. */
function sapling(p: Painter, kind: PlantId, x: number, base: number, h: number, s: number): void {
  if (kind === 'ginkgo') ginkgo(p, x, base, h, s)
  else PLANT_ART[kind].paint(p, x, base, h * PLANT_ART[kind].tall, s)
}

/** Lo que crece al pie: cicas con los ginkgos, helechos con las demás. */
function under(p: Painter, kind: PlantId, x: number, base: number, k: number, s: number): void {
  if (kind === 'ginkgo') crown(p, x, base, 13 * k, k < 1 ? 9 : 11, CYCAD, s, { leaf: k < 1 ? 2.4 : 3, spread: 0.95 })
  else fernBush(p, x, base + 3, 11 * k, kind === 'nypa' || kind === 'calamites' ? CYCAD : FERN, s)
}

/** Hojas caídas alrededor del pie: abanicos de dos píxeles, más espesos cerca del tronco. */
function carpet(p: Painter, x: number, base: number, r: number, s: number, leaf: Ramp = FAN, other: Ramp = LIME): void {
  for (let k = 0; k < r * 2.4; k++) {
    const u = (hash(k, s, 11) - 0.5) * 2
    const px = Math.round(x + u * Math.abs(u) ** 0.4 * r)
    const py = base + 1 + Math.floor(hash(k, s, 12) * 4)
    p.put(px, py, tone(k % 4 ? leaf : other, hash(k, s, 13) * 1.2 - 0.5))
    if (k % 3 === 0) p.put(px + 1, py, tone(leaf, -0.1))
  }
}

/** Bosquetes entre `x0` y `x1`, con el pie en `base`; `flora` dice de qué planta (1–12). */
export function fossilGrove(out: PlotBuilder, w: number, x0: number, x1: number, base: number, flora: number, seed: number, phase: DayPhase): void {
  const kind = plantOf(flora) ?? 'ginkgo'
  const art = PLANT_ART[kind]
  const span = x1 - x0
  const n = Math.max(1, Math.min(4, Math.round(span / 260)))
  const wood = new Painter(w, GAME_HEIGHT)
  const floor = new Painter(w, GAME_HEIGHT)
  for (let i = 0; i < n; i++) {
    const s = seed * 5 + i * 17
    const x = Math.round(x0 + ((i + 0.5) * span) / n + (hash(i, seed, 81) - 0.5) * 40)
    const side = hash(i, seed, 82) > 0.5 ? 1 : -1
    // Las plantas bajas llenan el hueco con una tercera.
    const low = art.tall < 0.9
    const reach = kind === 'nypa' ? 34 : low ? 24 : kind === 'ginkgo' ? 19 : 26
    sapling(wood, kind, x + side * reach, base, 41 + hash(i, seed, 83) * 8, s + 4)
    if (low) sapling(wood, kind, x - side * reach * 1.1, base, 46 + hash(i, seed, 86) * 8, s + 11)
    sapling(wood, kind, x, base, 60 + hash(i, seed, 84) * 9, s)
    if (!low) under(wood, kind, x - side * 20, base - 5, 1, s + 2)
    under(wood, kind, x + side * (reach + 15), base - 3, 0.7, s + 6)
    tuft(wood, x + side * 9, base, 7, 5, CYCAD, s + 8)
    if (kind === 'ginkgo') carpet(floor, x + side * 7, base, 38, s)
    else if (art.litter) carpet(floor, x + side * 7, base, 34, s, art.litter, art.litter)
    floor.life.push(motion('sparkle', x, base - 52 * Math.min(1, art.tall), 40, 34 * Math.min(1, art.tall), art.spark, { s: s % 97 }))
  }
  gradePhase(wood, phase)
  gradePhase(floor, phase)
  out.still(floor, 1)
  out.swing(wood, 1, base, 1.2, seed + 3.1)
}

/** La misma arboleda en jardineras de piedra sobre el borde `y` de una laguna, cada `step` px. */
export function groveOnRim(out: PlotBuilder, w: number, x0: number, x1: number, y: number, flora: number, seed: number, phase: DayPhase, step = 210): void {
  const kind = plantOf(flora) ?? 'ginkgo'
  const art = PLANT_ART[kind]
  const n = Math.max(2, Math.round((x1 - x0) / step))
  const wood = new Painter(w, GAME_HEIGHT)
  const pots = new Painter(w, GAME_HEIGHT)
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + ((i + 0.5) * (x1 - x0)) / n)
    sapling(wood, kind, x, y - 6, 30 + hash(i, seed, 85) * 5, seed * 3 + i * 11)
    tuft(wood, x - 5, y - 6, 5, 4, CYCAD, i + seed)
    tuft(wood, x + 5, y - 6, 5, 4, CYCAD, i + seed + 40)
    pots.begin()
    pots.area(x - 11, y - 7, x + 12, y + 1, (px, py) => {
      const lip = py < y - 5
      if (Math.abs(px - x) > (lip ? 10 : 8.5 - (py - y + 5) * 0.25)) return null
      return tone(POT, (lip ? 0.55 : 0) - (px - x) * 0.055 + (hash(px >> 1, py, seed) - 0.5) * 0.35)
    })
    pots.end({ ink: 0.55, shadow: 0.25 })
    if (i % 2 === 0) pots.life.push(motion('sparkle', x, y - 28 * Math.min(1, art.tall), 18, 18, art.spark, { s: seed + i * 5 }))
  }
  gradePhase(wood, phase)
  gradePhase(pots, phase)
  out.swing(wood, 1, y - 6, 1, seed + 2.2)
  out.still(pots, 1)
}

/** Pie de los bosquetes de tierra y de los aviarios. */
export const GROVE_BASE = GROUND_Y + 1
