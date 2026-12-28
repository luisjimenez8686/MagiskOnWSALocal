import { GAME_HEIGHT, GROUND_Y } from '../../game/config'
import type { HabitatId } from '../../game/ParkSystem'
import { AMBER, board, CONCRETE, OAK, PINE, STEEL } from '../art/build'
import { broadleaf, cycad, fernBush, horsetail, mangrove, mushroom, scaleTree, snag, treeFern } from '../art/flora'
import { clump, conifer, limb, rock, spread, tuft } from '../art/nature'
import { mix, ramp, rgb, tone, type Painter, type Ramp, type RGB } from '../art/Painter'
import { rngOf } from '../backgrounds/bakeKit'
import { hash } from '../sprites/dino/Raster'

/**
 * Reserva terrestre: cada recinto es un paisaje completo de su hábitat, hundido bajo el paseo del público y
 * separado de él por un muro de roca natural. Fondo (muro, árboles altos y suelo) y primer plano (lo que pasa
 * por delante del animal, siempre bajo para no taparlo).
 */
export interface LandZone {
  readonly x0: number
  readonly x1: number
  readonly habitat: HabitatId
  /** Nivel de cerca 1–5+. */
  readonly fence: number
  readonly seed: number
  /** Recinto mixto: hasta dónde llega el suelo seco (la poza empieza ahí). */
  readonly shore?: number | undefined
  /** (L5·37) Pradera Mixta: abrevadero en el centro y macizos de flores. */
  readonly meadow?: boolean
}

interface Biome {
  readonly soil: Ramp
  readonly turf: Ramp
  readonly stone: Ramp
  readonly moss: Ramp
  readonly turfH: number
}

const ROCK = ramp('#a89a86', 1, '#332f50', '#fff4dc')
const GREY = ramp('#98a0a4', 1, '#2a3050', '#ffffff')
const LEAF = ramp('#5a9a3e')
const LEAF_D = ramp('#3c7a3a')
const LIME = ramp('#93bd4a')
const FERN = ramp('#6fae3e')
const BARK = ramp('#8a6846')
const DRY = ramp('#d2b358')
const HEAD = ramp('#7a4a22')
const PINK = ramp('#ec7aa4', 1, '#5a1a50', '#ffe6ee')
const YEL = ramp('#f2cc4a', 1, '#8a4a20', '#fffbd8')
const SNOW = ramp('#e6eef6', 0.8, '#6a86b8', '#ffffff')
const PINEG = ramp('#3f7358')
const POND = ramp('#4fb0b8', 0.9, '#1c4a66', '#eafff8')
const MURK = ramp('#7a9a5a', 0.9, '#26443c', '#f2ffd0')

const LAND: Readonly<Record<HabitatId, Biome>> = {
  forest: { soil: ramp('#7d5a3a'), turf: ramp('#4f8f3a'), stone: ROCK, moss: LEAF, turfH: 9 },
  plains: { soil: ramp('#a57c4c'), turf: ramp('#a9b850'), stone: ramp('#b59c78', 1, '#3a2f50', '#fff0d0'), moss: LIME, turfH: 8 },
  swamp: { soil: ramp('#5f5a40'), turf: ramp('#6f8f3e'), stone: ramp('#7f8a70', 1, '#26304a', '#f4ffe0'), moss: LEAF_D, turfH: 7 },
  rocky: { soil: ramp('#b08a62'), turf: ramp('#9aa05a'), stone: ramp('#bd8f68', 1, '#4a2a4a', '#ffe8c8'), moss: DRY, turfH: 3 },
  snow: { soil: ramp('#8a94a8'), turf: SNOW, stone: GREY, moss: SNOW, turfH: 11 },
  water: { soil: ramp('#b89a68'), turf: ramp('#6fae4a'), stone: ROCK, moss: LEAF, turfH: 5 },
}

/** Suelo del recinto y altura del terreno: igual en todos para que los animales pisen firme. */
const groundAt = (x: number, seed: number): number => GROUND_Y - 1 + Math.sin(x * 0.045 + seed) * 1.4 + Math.sin(x * 0.12 + seed * 2) * 0.7

/** Base del muro y su remate, bajo la baranda del paseo. */
const WALL_TOP = GROUND_Y - 21

function flowers(p: Painter, x0: number, x1: number, z: LandZone, n: number, colours: readonly Ramp[]): void {
  for (let i = 0; i < n; i++) {
    const x = x0 + hash(i, z.seed, 3) * (x1 - x0)
    const y = groundAt(x, z.seed) + 1 + hash(i, z.seed, 5) * 8
    const c = colours[i % colours.length]
    if (!c) continue
    p.put(x, y - 1, c[5])
    p.put(x - 1, y, c[4])
    p.put(x + 1, y, c[3])
    p.put(x, y, YEL[5])
    p.put(x, y + 1, LEAF[2])
  }
}

/** Charca natural con orilla de piedras. */
function pond(p: Painter, cx: number, y: number, rx: number, ry: number, r: Ramp, stone: Ramp, seed: number): void {
  p.begin()
  p.area(cx - rx, y - ry, cx + rx + 1, y + ry + 1, (x, yy) => {
    const d = Math.hypot((x - cx) / rx, (yy - y) / ry) + (p.noise(x, yy, 6, seed) - 0.5) * 0.18
    if (d > 1) return null
    const v = Math.abs(p.noise(x, yy * 2.4, 9, seed + 3) - 0.5)
    return tone(r, d > 0.86 ? -0.7 : v < 0.07 ? 0.95 : 0.25 - (yy - y) / ry * 0.35)
  })
  p.end({ ink: 0.5, shadow: 0 })
  for (let i = 0; i < Math.round(rx / 5); i++) {
    const a = (i / Math.round(rx / 5)) * Math.PI * 2 + 0.3
    if (Math.sin(a) > 0.55 && i % 2) continue
    rock(p, cx + Math.cos(a) * rx, y + Math.sin(a) * ry + 3, 4 + hash(i, seed) * 3, 4 + hash(i, seed, 5) * 3, stone, seed + i, { facet: 4 })
  }
}

/** Ancho al que un recinto se llena con un solo grupo de árboles a cada lado. */
const SPAN = 330
/** Fuera del lienzo: lo que no toca pintar en esta mitad. */
const OUT = -999

/**
 * Árboles y plantas altas. En los costados, los mayores; en los recintos largos, además, bosquetes sueltos
 * más pequeños (más lejos) con claros entre medias por los que se ve pasar a los animales. Van en dos láminas
 * (izquierda y derecha) que el viento mece por separado; `c` recoge lo que no se mueve.
 */
export function landFlora(a: Painter, b: Painter, c: Painter, z: LandZone): void {
  const w = z.x1 - z.x0
  const n = Math.round(w / 215)
  if (w <= SPAN * 1.2) {
    flora(a, b, c, z)
    return
  }
  // Primero los del interior, que quedan detrás.
  for (let i = 1; i < n; i++) copse(i % 2 ? a : b, c, z, z.x0 + (w * i) / n + (hash(i, z.seed, 51) - 0.5) * 34, i)
  if (z.habitat === 'plains') for (const [i, q] of spread(w - 60, Math.round(w / 30), rngOf(z.seed + 3)).entries()) tuft(i % 2 ? a : b, z.x0 + 30 + q, GROUND_Y + 1, 10 + hash(i, z.seed) * 8, 5, DRY, z.seed + i, { spread: 0.5 })
  flora(a, b, c, { ...z, x1: z.x0 + SPAN }, -1)
  flora(a, b, c, { ...z, x0: z.x1 - SPAN }, 1)
}

/** Bosquete del interior: dos o tres plantas de su hábitat, a menor tamaño, con piedras y matas al pie. */
function copse(p: Painter, c: Painter, z: LandZone, x: number, i: number): void {
  const B = GROUND_Y + 1
  const s = z.seed + i * 13
  const g = hash(i, z.seed, 53)
  switch (z.habitat) {
    case 'forest':
      if (g > 0.5) conifer(p, x - 14, B, 58, 24, PINEG, BARK, s)
      broadleaf(p, x + 6, B, 50 + g * 8, 36, g > 0.5 ? LEAF_D : LEAF, BARK, s + 1, g < 0.4 ? { dots: PINK, dotAmount: 0.07 } : {})
      fernBush(p, x + 26, B, 11, FERN, s + 2)
      break
    case 'plains':
      limb(p, [[x, B], [x + 2, B - 26], [x - 2, B - 42]], 4, 2, BARK, s, {})
      for (const [dx, dy, r] of [[-13, 0, 15], [12, 2, 15], [0, -4, 22]] as const) clump(p, x + dx, B - 45 + dy, r, 6, LIME, s + dx, { leaf: 4, ragged: 0.6, flat: true })
      for (let k = 0; k < 5; k++) tuft(p, x - 24 + k * 13, B, 12 + hash(k, s) * 6, 6, DRY, s + k, { spread: 0.45 })
      if (g > 0.45) rock(c, x + 30, B, 7, 17, ramp('#b8794c'), s + 4, { facet: 4, sharp: 1.6 })
      break
    case 'swamp':
      if (g > 0.5) scaleTree(p, x, B, 56, LEAF, BARK, s)
      else mangrove(p, x, B + 1, 54, 36, LEAF_D, BARK, ramp('#8aa05a'), s)
      for (const dx of [-22, 20, 27]) horsetail(p, x + dx, B, 24 + hash(dx + 30, s) * 10, FERN, LEAF, s + dx)
      break
    case 'rocky':
      rock(c, x, B, 19, 31 + g * 9, LAND.rocky.stone, s, { facet: 8, cap: DRY, sharp: 2.8 })
      rock(c, x + 20, B, 12, 16, ramp('#a87a58', 1, '#4a2a4a', '#ffe8c8'), s + 2, { facet: 7 })
      cycad(p, x - 24, B, 19, FERN, BARK, s + 3)
      break
    case 'snow':
      conifer(p, x - 9, B, 56, 25, PINEG, BARK, s, SNOW)
      conifer(p, x + 12, B, 42, 20, PINEG, BARK, s + 1, SNOW)
      rock(c, x + 28, B, 9, 11, GREY, s + 2, { cap: SNOW, facet: 6 })
      break
    case 'water':
      treeFern(p, x, B, 50, FERN, BARK, s)
      for (const dx of [-19, 17, 24]) tuft(p, x + dx, B + 1, 22, 7, FERN, s + dx, { spread: 0.35, head: HEAD })
  }
}

/** Grupo de árboles de los costados. `side` pinta solo la mitad izquierda (−1) o la derecha (1). */
function flora(a: Painter, b: Painter, c: Painter, z: LandZone, side: -1 | 0 | 1 = 0): void {
  const w = z.x1 - z.x0
  const B = GROUND_Y + 3
  const s = z.seed
  // Ningún recinto repite el del vecino: el reparto se refleja y se desplaza con la semilla.
  const at = (f: number): number => {
    const x = w * (s % 2 ? 1 - f : f) + (hash(Math.round(f * 100), s, 41) - 0.5) * 16
    return side !== 0 && Math.sign(x - w / 2) !== side ? OUT : z.x0 + x
  }
  const wide = w > 190
  switch (z.habitat) {
    case 'forest':
      if (s % 3 === 1) {
        // Claro de araucarias con un tronco caído y setas.
        conifer(a, at(0.1), B, 88, 34, PINEG, BARK, s + 1)
        conifer(a, at(0.25), B, 58, 26, LEAF_D, BARK, s + 2)
        conifer(b, at(0.89), B, 80, 32, PINEG, BARK, s + 3)
        treeFern(b, at(0.73), B, 46, FERN, BARK, s + 4)
        limb(c, [[at(0.42), B - 2], [at(0.42) + 30, B - 5], [at(0.42) + 58, B - 3]], 11, 9, BARK, s + 5, { rings: 5 })
        clump(c, at(0.42) + 24, B - 11, 14, 4, LEAF, s + 6, { leaf: 3, ragged: 0.6 })
        for (const [dx, h] of [[-9, 11], [-15, 7], [66, 9]] as const) mushroom(c, at(0.42) + dx, B, h, h, ramp('#d8683c'), ramp('#efe2c4'), s + dx, YEL)
        fernBush(b, at(0.58), B, 13, FERN, s + 7)
        break
      }
      broadleaf(a, at(0.1), B, 84, 56, LEAF_D, BARK, s + 1)
      treeFern(a, at(0.3), B, 50, FERN, BARK, s + 2)
      if (wide) broadleaf(b, at(0.66), B, 62, 40, LEAF, BARK, s + 5, { dots: PINK, dotAmount: 0.07 })
      broadleaf(b, at(0.9), B, 78, 50, LEAF, BARK, s + 3)
      fernBush(b, at(0.45), B, 14, FERN, s + 4)
      fernBush(b, at(0.76), B, 13, LEAF, s + 6)
      break
    case 'plains': {
      // Acacias de copa plana y termiteros.
      for (const [f, h, ww] of wide ? [[0.12, 70, 34], [0.88, 60, 30]] as const : [[0.88, 64, 30]] as const) {
        const x = at(f)
        const p = f < 0.45 ? a : b
        limb(p, [[x, B], [x + 2, B - h * 0.5], [x - 3, B - h * 0.82]], 6, 3, BARK, s, {})
        limb(p, [[x + 2, B - h * 0.45], [x + 12, B - h * 0.8]], 3, 2, BARK, s + 1, {})
        for (const [dx, dy, r] of [[-ww * 0.5, 0, 0.55], [ww * 0.45, 2, 0.55], [0, -5, 0.8]] as const) clump(p, x + dx, B - h * 0.88 + dy, ww * r, 8, LIME, s + dx, { leaf: 4, ragged: 0.6, flat: true })
      }
      rock(c, at(0.32), B, 9, 24, ramp('#b8794c'), s + 4, { facet: 4, sharp: 1.6 })
      rock(c, at(0.37), B, 6, 14, ramp('#b8794c'), s + 5, { facet: 4, sharp: 1.6 })
      for (const x of spread(w - 20, Math.round(w / 13), rngOf(s))) tuft(x < w * 0.45 ? a : b, side !== 0 && Math.sign(x - w / 2) !== side ? OUT : z.x0 + 10 + x, B, 13 + hash(Math.round(x), 3) * 9, 6, DRY, Math.round(x), { spread: 0.45 })
      break
    }
    case 'swamp':
      mangrove(a, at(0.14), B + 1, 82, 52, LEAF_D, BARK, ramp('#8aa05a'), s + 1)
      if (wide) scaleTree(b, at(0.72), B, 74, LEAF, BARK, s + 3)
      snag(b, at(0.9), B, 58, BARK, s + 2)
      for (const f of [0.3, 0.36, 0.8]) horsetail(f < 0.45 ? a : b, at(f), B, 34 + hash(f * 99, s) * 14, FERN, LEAF, s + f * 50)
      for (const f of [0.44, 0.62, 0.95]) tuft(f < 0.45 ? a : b, at(f), B + 1, 26, 7, FERN, s + f * 70, { spread: 0.35, head: HEAD })
      break
    case 'rocky':
      rock(c, at(0.12), B, 32, 58, LAND.rocky.stone, s + 1, { facet: 10, cap: DRY, sharp: 2.8 })
      rock(c, at(0.26), B, 20, 32, ramp('#a87a58', 1, '#4a2a4a', '#ffe8c8'), s + 2, { facet: 8 })
      rock(c, at(0.88), B, 27, 44, LAND.rocky.stone, s + 3, { facet: 9, cap: DRY })
      if (wide) rock(c, at(0.74), B, 14, 20, ramp('#a87a58', 1, '#4a2a4a', '#ffe8c8'), s + 4, { facet: 7 })
      cycad(a, at(0.4), B, 24, FERN, BARK, s + 5)
      snag(b, at(0.62), B, 32, BARK, s + 6, 4)
      break
    case 'snow':
      conifer(a, at(0.09), B, 84, 36, PINEG, BARK, s + 1, SNOW)
      conifer(a, at(0.24), B, 56, 26, PINEG, BARK, s + 2, SNOW)
      if (wide) conifer(b, at(0.74), B, 60, 27, PINEG, BARK, s + 4, SNOW)
      conifer(b, at(0.91), B, 80, 34, PINEG, BARK, s + 3, SNOW)
      rock(c, at(0.42), B, 14, 17, GREY, s + 5, { cap: SNOW, facet: 7 })
      rock(c, at(0.63), B, 10, 11, GREY, s + 6, { cap: SNOW, facet: 6 })
      break
    case 'water':
      treeFern(a, at(0.1), B, 76, FERN, BARK, s + 1)
      broadleaf(b, at(0.91), B, 70, 46, LEAF, BARK, s + 2, { dots: YEL, dotAmount: 0.05 })
      cycad(a, at(0.26), B, 28, FERN, BARK, s + 3)
      for (const f of [0.36, 0.7, 0.78]) tuft(f < 0.45 ? a : b, at(f), B + 1, 27, 8, FERN, s + f * 70, { spread: 0.35, head: HEAD })
      fernBush(b, at(0.56), B, 11, FERN, s + 5)
  }
}

/** Muro de roca natural bajo el paseo, con remate de plantas colgantes. */
export function landWall(p: Painter, z: LandZone): void {
  const { x0, x1, seed: s } = z
  const b = LAND[z.habitat]
  const w = x1 - x0
  // Muro natural: bloques encajados con remate de plantas colgantes.
  const n = Math.round(w / 15)
  for (let pass = 0; pass < 2; pass++) for (let i = 0; i <= n; i++) {
    if (pass === 1 && i % 2) continue
    const x = x0 + (i * w) / n + (hash(i, s, pass) - 0.5) * 7
    rock(p, x, GROUND_Y + 4, 12 + hash(i, s, 5) * 5, (pass ? 15 : 24) + hash(i, s, 7) * 6, b.stone, s * 7 + i + pass * 50, { facet: 7, cap: hash(i, s, 9) > 0.45 ? b.moss : undefined, sharp: 4 })
  }
  for (const q of spread(w - 10, Math.round(w / 32), rngOf(s + 4))) clump(p, x0 + 5 + q, WALL_TOP + 1, 8 + hash(Math.round(q), 3) * 4, 5, z.habitat === 'snow' ? SNOW : hash(Math.round(q), 5) > 0.5 ? b.moss : LEAF, Math.round(q) + s, { leaf: 3, ragged: 0.7 })
}

/** Medio ancho del abrevadero compartido. */
export const MEADOW_POND = 74
const LILAC = ramp('#a98ae0', 1, '#3a2470', '#f2e8ff')
const POPPY = ramp('#f0673c', 1, '#6a1a2a', '#ffe0b0')
const DAISY = ramp('#f4f2e6', 1, '#7a6a80', '#ffffff')
/** Flores de cada hábitat: en la nieve y la roca solo salen las que aguantan. */
const BLOOM: Readonly<Record<HabitatId, readonly Ramp[]>> = {
  forest: [PINK, DAISY, LILAC], plains: [POPPY, YEL, DAISY], swamp: [LILAC, YEL, PINK], rocky: [YEL, POPPY], snow: [LILAC, DAISY], water: [PINK, YEL, LILAC],
}

/** (L5·37) Macizos de flores silvestres: corros apretados con claros de hierba entre medias. */
function meadowBloom(p: Painter, z: LandZone): void {
  const { x0, x1, seed: s } = z
  const list = BLOOM[z.habitat]
  const cx = (x0 + x1) / 2
  const n = Math.round((x1 - x0) / 74)
  for (let k = 0; k < n; k++) {
    const x = x0 + 26 + ((k + 0.2 + hash(k, s, 61) * 0.6) / n) * (x1 - x0 - 52)
    if (Math.abs(x - cx) < MEADOW_POND + 10) continue
    const c = list[k % list.length]
    if (!c) continue
    const rx = 13 + hash(k, s, 63) * 15
    for (let i = 0; i < rx * 1.5; i++) {
      const u = (hash(i, k, s + 65) - 0.5) * 2
      const v = hash(i, k, s + 67)
      const fx = Math.round(x + u * rx)
      const fy = Math.round(groundAt(fx, s) + 1 + v * 10 * (1 - Math.abs(u) * 0.6))
      // Tallo, dos hojas y la corola, más grande cuanto más cerca.
      p.put(fx, fy + 1, LEAF[3])
      p.put(fx + (i % 2 ? 1 : -1), fy + 1, LEAF[2])
      p.put(fx, fy, i % 4 === 0 ? YEL[5] : c[5])
      p.put(fx - 1, fy, c[4])
      p.put(fx + 1, fy, c[3])
      if (v > 0.45) p.put(fx, fy - 1, c[5])
    }
  }
}

/** Suelo del recinto: capa viva arriba, tierra con estratos y piedras debajo. */
export function landGround(p: Painter, z: LandZone): void {
  const { x0, x1, seed: s } = z
  const b = LAND[z.habitat]
  const w = x1 - x0
  for (let x = Math.round(x0); x < x1; x++) {
    const t = groundAt(x, s)
    const y0 = Math.round(t)
    const h = b.turfH * (0.55 + p.noise(x, 0, 7, s + 6) * 0.9)
    for (let y = y0; y < GAME_HEIGHT; y++) {
      const d = y - y0
      let c: RGB
      if (d < h) c = tone(b.turf, 0.7 - d * 0.13 + (hash(x, y, s) - 0.5) * 0.75)
      else {
        const st = p.noise(x, y, 5, s + 8) > 0.77
        c = tone(st ? b.stone : b.soil, (st ? 0.4 : 0.15) + p.relief(x, y, 6, s) * 0.9 - (d - h < 1.5 ? 0.7 : 0) - d * 0.02)
      }
      p.put(x, y, c)
    }
    // Briznas sobre el borde.
    if (z.habitat !== 'snow' && b.turfH > 3 && hash(x, s, 21) > 0.35) p.put(x, y0 - 1, tone(b.turf, hash(x, s, 23) * 1.2 - 0.2))
    if (z.habitat !== 'snow' && b.turfH > 3 && hash(x, s, 25) > 0.8) p.put(x, y0 - 2, tone(b.turf, 0.4))
  }
  const cx = (x0 + x1) / 2
  if (z.shore === undefined) {
    if (z.habitat === 'water') pond(p, cx + w * 0.06, GROUND_Y + 5, w * 0.23, 5, POND, b.stone, s)
    else if (z.habitat === 'swamp') pond(p, cx - w * 0.03, GROUND_Y + 5, w * 0.19, 4, MURK, b.stone, s)
    else if (z.meadow) pond(p, cx, GROUND_Y + 6, MEADOW_POND, 5, POND, b.stone, s)
  }
  if (z.meadow) meadowBloom(p, z)
  if (z.habitat === 'forest') flowers(p, x0 + 12, x1 - 12, z, Math.round(w / 26), [PINK, YEL])
  if (z.habitat === 'plains') flowers(p, x0 + 12, x1 - 12, z, Math.round(w / 34), [YEL, ramp('#f0f0e8')])
}

/** Primer plano: matas y piedras bajas en el borde, delante del animal. */
export function landFore(p: Painter, z: LandZone): void {
  const { x0, x1, seed: s, habitat: h } = z
  const w = (z.shore ?? x1) - x0
  const b = LAND[h]
  for (const q of spread(w - 24, Math.max(1, Math.round(w / 46)), rngOf(s + 31))) {
    const x = x0 + 12 + q
    const k = hash(Math.round(q), s, 3)
    if (h === 'rocky' || k < 0.34) rock(p, x, GAME_HEIGHT + 1, 8 + k * 6, 6 + k * 5, b.stone, s + Math.round(q), { facet: 5, cap: b.moss })
    else if (h === 'snow') clump(p, x, GAME_HEIGHT + 1, 11, 6, SNOW, s + Math.round(q), { leaf: 4, ragged: 0.4 })
    else if (h === 'plains') tuft(p, x, GAME_HEIGHT, 11, 8, DRY, Math.round(q), { spread: 0.6 })
    else fernBush(p, x, GAME_HEIGHT + 1, 10 + k * 3, k > 0.66 ? FERN : LEAF, s + Math.round(q))
  }
}

/** Separador entre recintos según la cerca: empalizada, cable eléctrico sobre roca o muro blindado con luz. */
export function landDivider(p: Painter, x: number, fence: number, lit: boolean): void {
  const B = GROUND_Y + 8
  if (fence >= 5) {
    p.begin()
    p.area(x - 7, GROUND_Y - 44, x + 8, B, (px, y) => {
      const k = y - GROUND_Y + 44
      if (k < 3) return tone(CONCRETE, 0.8 - k * 0.2)
      if (k >= 6 && k < 9) return tone(AMBER, (px + y) % 6 < 3 ? 0.3 : -0.9)
      return tone(CONCRETE, (x - px) * 0.09 + p.relief(px, y, 6, 3) * 0.6 - (k % 14 === 0 ? 0.6 : 0))
    })
    p.end()
    p.begin()
    p.rect(x - 3, GROUND_Y - 49, 7, 5, tone(AMBER, lit ? 0.9 : 0.1))
    p.rect(x - 3, GROUND_Y - 49, 2, 4, tone(AMBER, 0.9))
    p.end()
    if (lit) p.glow(x, GROUND_Y - 46, 17, 15, rgb('#ffcf6a'), 0.55, true)
  } else if (fence >= 3) {
    p.begin()
    p.area(x - 2, GROUND_Y - 46, x + 3, B, (px, y) => tone(STEEL, 0.55 - (px - x + 2) * 0.32 - ((y - GROUND_Y) % 9 === 0 ? 0.4 : 0)))
    p.end()
    for (let y = GROUND_Y - 41; y < GROUND_Y - 6; y += 7) {
      p.begin()
      p.area(x - 12, y, x + 13, y + 1, (px) => (Math.abs(px - x) < 3 ? null : tone(YEL, (px & 1 ? 0.1 : 0.5) - Math.abs(px - x) * 0.05)))
      p.rect(x - 4, y - 1, 2, 3, tone(ramp('#d06a3a'), 0.2))
      p.rect(x + 3, y - 1, 2, 3, tone(ramp('#d06a3a'), -0.2))
      p.end({ ink: 0.35, shadow: 0 })
    }
    p.rect(x - 1, GROUND_Y - 49, 3, 3, rgb(lit ? '#ff6a4a' : '#c8402c'))
    if (lit) p.glow(x, GROUND_Y - 48, 9, 8, rgb('#ff6a4a'), 0.5, true)
  } else {
    // Troncos afilados atados con cuerda.
    for (const [dx, h] of [[-9, 25], [9, 24], [-5, 31], [5, 30], [0, 35]] as const) {
      p.begin()
      p.area(x + dx - 3, B - h - 6, x + dx + 3, B, (px, y) => {
        const u = (px - x - dx + 0.5) / 3
        if (y < B - h && Math.abs(u) > (y - B + h + 6) / 6) return null
        return tone(y < B - h ? PINE : OAK, 0.35 - u * 0.75 + (p.noise(px * 3, y * 0.5, 4, dx + 9) - 0.5) * 0.7)
      })
      p.end({ ink: 0.6, shadow: 0.25 })
    }
    for (const y of [B - 13, B - 23]) for (let px = x - 11; px <= x + 11; px++) {
      if (!p.has(px, y)) continue
      p.put(px, y, tone(ramp('#d8bd84'), (px & 1 ? 0.4 : -0.3)))
      p.put(px, y + 1, tone(ramp('#d8bd84'), -0.7))
    }
  }
  for (const s of [-1, 1] as const) rock(p, x + s * 9, B + 2, 8, 9 + (s > 0 ? 3 : 0), ROCK, x + s, { facet: 5, cap: LEAF })
  rock(p, x, B + 4, 9, 9, GREY, x + 5, { facet: 5 })
}

/** Panel informativo del recinto, junto a la baranda, con la silueta de quien vive en él. */
export function infoPanel(p: Painter, x: number, base: number, sil: HTMLCanvasElement | null, tint: Ramp): void {
  p.begin()
  p.rect(x + 3, base - 8, 1, 8, tone(OAK, 0))
  p.rect(x + 14, base - 8, 1, 8, tone(OAK, -0.3))
  p.end()
  board(p, x, base - 19, 18, 12, OAK, AMBER)
  p.area(x + 2, base - 17, x + 16, base - 9, (_, y) => tone(tint, 0.5 - (y - base + 17) * 0.09))
  if (sil) silhouette(p, sil, x + 9, base - 9, 12, 7, mix(tone(tint, -1), [20, 18, 40], 0.4))
}

/** Silueta de un animal reducida a `mw`×`mh`, centrada en `cx` y apoyada en `base`. */
export function silhouette(p: Painter, sil: HTMLCanvasElement, cx: number, base: number, mw: number, mh: number, ink: RGB): void {
  const k = Math.min(mw / sil.width, mh / sil.height)
  const c = sil.getContext('2d')
  if (!c) return
  const d = c.getImageData(0, 0, sil.width, sil.height).data
  const w = Math.max(1, Math.round(sil.width * k))
  const h = Math.max(1, Math.round(sil.height * k))
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    // Cobertura media de la celda: la silueta sale limpia a tan poco tamaño.
    let a = 0
    let m = 0
    for (let v = Math.floor(j / k); v < (j + 1) / k; v++) for (let u = Math.floor(i / k); u < (i + 1) / k; u++, m++) a += (d[(Math.min(sil.height - 1, v) * sil.width + Math.min(sil.width - 1, u)) * 4 + 3] ?? 0) > 100 ? 1 : 0
    if (a / Math.max(1, m) > 0.45) p.put(cx - w / 2 + i, base - h + j, ink)
  }
}

