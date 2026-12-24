import { AMBER, ball, bar, barrel, board, cable, crate, DARK_STEEL, OAK, PINE, post, rail, roof, STEEL, tent, wall } from '../art/build'
import { broadleaf, mangrove, mushroom, trunk } from '../art/flora'
import { basalt, crystals, hanging, waterfall } from '../art/geo'
import { clump, limb, mass, rock, tuft } from '../art/nature'
import { hex, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { B, BONE, DARK, ivy, lantern, longBone, mound, PINK, plant, ribs, skull, tall, track, type Mats } from '../destinations/kit'
import type { Part, Stage } from '../destinations/Stage'
import { motion } from '../Motion'
import { hash } from '../sprites/dino/Raster'

/**
 * Parajes de tierra firme: lo que el equipo se encuentra por el camino. A la escala de todo (35 px por metro) y con la
 * roca, la tierra y las plantas de cada isla, así que el mismo paraje cambia de aspecto de un bioma a otro.
 */
const EGG = ramp('#e6d7b6', 0.95, '#7a5a5a', '#fffdf0')
const STRAW = ramp('#c9a45c', 0.95)
const CANVAS = ramp('#a89468')
const ICE = ramp('#a8d8f0', 1, '#2a5a94', '#ffffff')
const WATER = ramp('#3f9cb4', 0.9, '#174a6e', '#eefcff')

const cold = (m: Mats): boolean => m.plant === 'pine' || m.plant === 'salt'
const arid = (m: Mats): boolean => m.plant === 'dry' || m.plant === 'ash' || m.plant === 'salt'
const layersOf = (m: Mats): readonly Ramp[] => m.strata ?? [m.rock]

/** Zócalo de tierra: asienta el paraje en el camino, tendido hacia los lados. */
function bed(p: Stage, m: Mats, w: number, h: number, seed: number): void {
  mass(p, 2, w - 2, (x) => B + 1 - mound(x, w / 2, w / 2, h) + (p.noise(x, 0, 11, seed) - 0.5) * 2.4, B + 1, m.soil, { relief: 10, seed, moss: m.turf, end: { ink: 0.45, shadow: 0.2 } })
}

/** Arco natural de roca en bancos gruesos, algo inclinados, con las juntas a la vista. */
export function rockArch(p: Stage, cx: number, span: number, h: number, thick: number, strata: readonly Ramp[], seed: number): void {
  p.begin()
  p.area(cx - span / 2 - thick * 1.4, B - h - thick, cx + span / 2 + thick * 1.4, B + 1, (x, y) => {
    const up = B + 1 - y
    const n = (p.noise(x, y, 13, seed) - 0.5) * 0.16
    if (Math.pow(Math.abs(x - cx) / (span / 2), 2.2) + Math.pow(up / h, 2.2) < 1 + n) return null
    const ox = (x - cx) / (span / 2 + thick * 1.25)
    if (Math.pow(Math.abs(ox), 2.8) + Math.pow(up / (h + thick * 0.82), 2.8) > 1 + n * 0.7) return null
    const v = y + (x - cx) * 0.07 + (p.noise(x, 0, 26, seed + 1) - 0.5) * 9
    const i = Math.floor(v / 11)
    const r = strata[((i % strata.length) + strata.length) % strata.length] ?? strata[0]
    if (!r) return null
    p.facet(x, y, 12, seed, FACET)
    const under = Math.pow(Math.abs(x - cx) / (span / 2), 2.2) + Math.pow(up / h, 2.2) < 1.3 + n
    return tone(r, 0.25 - ox * 0.5 + FACET.tilt * 0.32 - (FACET.crack ? 0.55 : 0) - (v - i * 11 < 1.2 ? 0.45 : 0) - (under ? 0.7 : 0) + (up > h + thick * 0.55 ? 0.35 : 0))
  })
  p.end()
}
const FACET = { tilt: 0, crack: false }

/** Huella de tres dedos vaciada en la roca: fondo oscuro y borde de abajo iluminado. `s` = 1 → casi medio metro. */
function print(p: Stage, x: number, y: number, r: Ramp, s: number): void {
  for (const [c, dy] of [[0.95, 1], [-1.5, 0]] as const) for (const [dx, up, l] of [[-0.62, 0.8, 11], [0, 1, 13], [0.62, 0.8, 11]] as const) for (let k = -3 * s; k < l * s; k++) {
    const w = Math.max(0, (2.3 - (Math.max(0, k) / (l * s)) * 1.7) * s)
    p.rect(x + dx * Math.max(0, k) - w, y - up * k + dy, w * 2 + 1, 1, tone(r, c))
  }
}

// ---------------------------------------------------------------- tronco gigante

function log(p: Stage, m: Mats): void {
  tall(p, m, 14, B, 96, 5)
  tall(p, m, 238, B, 84, 11)
  bed(p, m, 256, 10, 3)
  // Cepellón arrancado: tierra y raíces abiertas en abanico.
  ball(p, 214, B - 32, 25, 35, m.soil, { tex: (x, y) => (p.noise(x, y, 4, 7) - 0.5) * 1.2 })
  for (let i = 0; i < 11; i++) {
    const a = -1.75 + (i / 10) * 3.3
    const l = 32 + hash(i, 5) * 18
    limb(p, [[212, B - 32], [212 + Math.cos(a) * l * 0.6, B - 32 + Math.sin(a) * l * 0.62], [212 + Math.cos(a + 0.25) * l * 0.92, Math.min(B, B - 32 + Math.sin(a + 0.2) * l)]], 7, 1.6, m.bark, i, { bark: 0.7, end: { ink: 0.5, shadow: 0.25 } })
  }
  // El tronco: 1,5 m de grueso, con la corteza en placas.
  limb(p, [[32, B - 23], [116, B - 28], [206, B - 33]], 44, 54, m.bark, 6, { bark: 1 })
  // Boca hueca, con los anillos a la vista.
  p.begin()
  ball(p, 33, B - 23, 11, 21.5, OAK, { bare: true, tex: (x, y) => {
    const d = Math.hypot((x - 33) / 11, (y - B + 23) / 21.5)
    return d < 0.62 ? -2.1 : Math.floor(d * 9) % 2 === 0 ? -0.45 : 0.25
  } })
  p.end({ ink: 0.6, shadow: 0 })
  // Muñones de rama.
  for (const [x, a, l] of [[84, -1.15, 24], [142, -1.9, 30], [172, -1.2, 18]] as const) limb(p, [[x, B - 48 - x * 0.04], [x + Math.cos(a) * l * 0.6, B - 50 - x * 0.04 + Math.sin(a) * l * 0.6], [x + Math.cos(a) * l * 0.8, B - 50 - x * 0.04 + Math.sin(a) * l]], 8, 3, m.bark, x, { bark: 0.7 })
  if (!arid(m)) {
    for (let i = 0; i < 46; i++) {
      const x = 44 + hash(i, 61) * 156
      p.rect(x, B - 46 - (x - 30) * 0.085 + hash(i, 62) * 9, 5, 2, tone(m.cap ?? m.turf, 0.5 - hash(i, 63) * 0.8))
    }
    for (const [x, l] of [[62, 26], [104, 34], [128, 22], [186, 30]] as const) ivy(p, x, B - 47 - (x - 30) * 0.085, l, m.leaf, x)
    for (const [x, y, s] of [[58, 22, 9], [66, 17, 7], [152, 26, 10], [160, 20, 7]] as const) mushroom(p, x, B - y, s, s * 1.3, ramp('#d9774a'), ramp('#e8dcc0'), x, ramp('#ffe9c8', 0.6))
    p.life.push(motion('flit', 60, 34, 130, 40, '#ffc04a', { c2: '#fff4d0', s: 5, z: 2 }))
  } else p.life.push(motion('dust', 40, B - 20, 170, 18, hex(m.soil[5]), { s: 4 }))
  plant(p, m, 16, B + 1, 17, 4)
  plant(p, m, 96, B + 1, 13, 7)
  plant(p, m, 246, B + 1, 18, 12)
}

// ---------------------------------------------------------------- manantial

function spring(p: Stage, m: Mats): void {
  const s = layersOf(m)
  const frozen = cold(m)
  const pool = frozen ? ICE : WATER
  tall(p, m, 18, B, 94, 9)
  tall(p, m, 226, B, 88, 4)
  rock(p, 54, B + 1, 46, 74, s[1] ?? m.rock, 21, { cap: m.cap, facet: 12 })
  rock(p, 184, B + 1, 44, 66, s[2 % s.length] ?? m.rock, 34, { cap: m.cap, facet: 12 })
  // Cantil por el que cae el agua.
  mass(p, 52, 190, (x) => B - 92 + Math.abs(x - 120) * 0.16 + Math.pow(Math.abs(x - 121) / 70, 6) * 78 + (p.noise(x, 0, 9, 3) - 0.5) * 7, B + 1, s[0] ?? m.rock, { facet: 13, seed: 8, ...(m.cap ? { moss: m.cap } : {}) })
  // La poza.
  p.begin()
  p.area(44, B - 17, 198, B + 1, (x, y) => {
    const e = Math.sqrt(Math.max(0, 1 - Math.pow((x - 121) / 76, 2)))
    if (y < B - e * 16) return null
    return tone(pool, (p.noise(x * 0.5, y * 3, 7, 3) - 0.5) * 1.6 + (y < B - e * 16 + 1.4 ? 0.9 : 0) - (y - B + 16) * 0.045)
  })
  p.end({ ink: 0.35, shadow: 0 })
  if (frozen) {
    // Cascada helada: carámbanos soldados unos con otros.
    p.begin()
    p.area(100, B - 90, 142, B - 8, (x, y) => {
      const t = (y - B + 90) / 82
      const w = 13 + t * 7 + (p.noise(x, y, 5, 4) - 0.5) * 5
      return Math.abs(x - 121) > w ? null : tone(ICE, 0.7 - Math.abs(x - 117) * 0.05 + ((x * 3 + Math.floor(p.noise(x, y, 9, 2) * 6)) % 5 === 0 ? -0.7 : 0) - t * 0.4)
    })
    p.end({ ink: 0.4, shadow: 0.2 })
    hanging(p, 72, 172, (x) => B - 88 + Math.abs(x - 120) * 0.24, 22, ICE, 5, 7)
    p.life.push(motion('sparkle', 98, B - 88, 46, 78, '#ffffff', { s: 3 }))
  } else {
    waterfall(p, 121, B - 90, B - 11, 13, pool, 4)
    p.life.push(motion('fall', 110, B - 90, 22, 79, hex(pool[6]), { c2: hex(pool[5]), s: 2 }), motion('foam', 96, B - 14, 50, 7, '#ffffff', { s: 3 }), motion('mist', 84, B - 30, 76, 18, '#eefcff', { s: 6 }))
    for (const [x, y, l] of [[66, 66, 26], [84, 84, 30], [158, 80, 28], [176, 62, 22]] as const) ivy(p, x, B - y, l, m.leaf, x)
    p.life.push(motion('dragonfly', 140, 62, 60, 40, '#e0603a', { c2: '#fff4e0', s: 6, z: 2 }))
  }
  p.life.push(motion('glint', 56, B - 11, 128, 9, hex(pool[6]), { s: 4 }))
  for (const [x, r, h] of [[42, 12, 11], [58, 8, 6], [190, 13, 12], [206, 8, 7]] as const) rock(p, x, B + 2, r, h, s[0] ?? m.rock, x, { facet: 6, cap: m.cap })
  if (!frozen && !arid(m)) for (const [x, h] of [[74, 26], [172, 30]] as const) tuft(p.front, x, B + 1, h, 8, m.leaf, x)
  plant(p, m, 20, B + 1, 18, 7)
  plant(p, m, 222, B + 1, 17, 13)
}

// ---------------------------------------------------------------- arco de roca

function archway(p: Stage, m: Mats): void {
  const s = layersOf(m)
  tall(p, m, 18, B, 90, 6)
  tall(p, m, 268, B, 98, 8)
  bed(p, m, 286, 8, 9)
  // Tres metros y medio de luz: el camino pasa por debajo.
  rockArch(p, 142, 128, 72, 32, s, 12)
  rock(p, 40, B + 1, 34, 48, s[1] ?? m.rock, 24, { cap: m.cap, facet: 10 })
  rock(p, 246, B + 1, 30, 40, s[2 % s.length] ?? m.rock, 31, { cap: m.cap, facet: 9 })
  if (m.cap) for (let i = 0; i < 40; i++) {
    const t = hash(i, 71) * Math.PI
    const mx = 142 - Math.cos(t) * 78
    const my = B - 10 - Math.sin(t) * 88 + hash(i, 72) * 5
    if (p.has(mx, my) && p.has(mx + 4, my)) p.rect(mx, my, 5, 2, tone(m.cap, 0.5 - hash(i, 73) * 0.7))
  }
  if (cold(m)) hanging(p, 92, 194, (x) => B - 72 + Math.pow((x - 142) / 64, 2) * 40, 20, ICE, 9, 8)
  else if (!arid(m) || m.plant === 'dry') for (const [x, l] of [[112, 24], [138, 32], [160, 20], [178, 26]] as const) ivy(p, x, B - 70 + Math.pow((x - 142) / 64, 2) * 34, l, m.leaf, x)
  for (const [x, r, h] of [[78, 10, 8], [206, 9, 7], [118, 5, 4]] as const) rock(p, x, B + 2, r, h, s[0] ?? m.rock, x, { facet: 5 })
  p.life.push(motion('dust', 84, B - 12, 116, 12, hex(m.soil[5]), { s: 7 }), motion('bird', 60, 12, 170, 30, '#f4ead8', { c2: '#4a3a44', s: 3 }))
  plant(p, m, 16, B + 1, 16, 3)
  plant(p, m, 226, B + 1, 14, 6)
  plant(p, m, 274, B + 1, 18, 10)
}

// ---------------------------------------------------------------- cementerio de gigantes

function boneyard(p: Stage, m: Mats): void {
  tall(p, m, 262, B, 90, 14)
  bed(p, m, 280, 15, 5)
  // Costillar de un saurópodo: 2,6 m de alto.
  const n = 8
  for (let i = n - 1; i >= 0; i--) {
    const h = 90 * (1 - Math.abs(i - 2.8) * 0.095)
    const x = 38 + i * 17
    limb(p, [[x + 7, B - 4], [x - 4, B - h * 0.5], [x + 5, B - h * 0.9], [x + 17, B - h]], 6.4, 3.4, ramp('#b9aa88', 0.9, '#5a4038', '#efe4c8'), i, { bark: 0.2 })
  }
  // Espinazo, vértebra a vértebra, que cae hacia la cola.
  for (let i = 0; i < 13; i++) {
    const x = 34 + i * 14
    const y = B - 90 + Math.pow(Math.max(0, i - 3), 1.75) * 1.15 + Math.max(0, 3 - i) * 3
    if (y > B - 8) break
    ball(p, x + 8, y, 7.4 - i * 0.22, 5.4 - i * 0.16, BONE)
    limb(p, [[x + 7, y - 3], [x + 3, y - 12 + i * 0.4]], 3.4, 1.8, BONE, i, { bark: 0.15 })
  }
  for (let i = n - 1; i >= 0; i--) {
    const h = 88 * (1 - Math.abs(i - 2.8) * 0.095)
    const x = 32 + i * 17
    limb(p, [[x - 2, B - 1], [x - 13, B - h * 0.48], [x - 3, B - h * 0.86], [x + 12, B - h]], 7, 3.6, BONE, i + 9, { bark: 0.2 })
  }
  skull(p, 226, B - 1, 62, 1)
  longBone(p, 172, B - 3, 200, B - 9, 7)
  longBone(p, 14, B - 3, 32, B - 6, 5)
  ribs(p, 256, B, 18, 4)
  // Estacas y cordel: alguien ya empezó a medirlo.
  for (const x of [10, 74, 138, 202] as const) post(p, x, B - 15, B + 1, 2, PINE)
  for (const x of [10, 74, 138] as const) cable(p, x, B - 13, x + 64, B - 13, 3, rgb('#f2ead8'), 0.9)
  p.life.push(motion('flit', 60, 30, 120, 44, '#e8f0ff', { c2: '#8ab8ff', s: 9, z: 2 }), motion('dust', 30, B - 14, 210, 12, hex(m.soil[5]), { s: 2 }))
  plant(p, m, 156, B + 1, 13, 5)
  plant(p, m, 272, B + 1, 17, 9)
}

// ---------------------------------------------------------------- árbol abuelo

function grove(p: Stage, m: Mats): void {
  bed(p, m, 236, 9, 6)
  if (m.plant === 'reed') mangrove(p, 118, B, 104, 196, m.leaf, m.bark, m.cap ?? m.leaf, 7)
  else {
    broadleaf(p.back, 118, B, 106, 208, m.leaf, m.bark, 13, m.plant === 'bloom' ? { dots: PINK, dotAmount: 0.5, bare: 0.1 } : {})
    // Pie de 1,3 m, con contrafuertes por los que se podría pasar.
    trunk(p, 118, B - 60, B + 1, 42, m.bark, 5, { flare: 1.5, ...(m.cap ? { moss: m.cap } : {}) })
    for (const [a, l] of [[-1, 58], [1, 62], [-1, 34], [1, 38]] as const) limb(p, [[118 + a * 14, B - 26 + l * 0.1], [118 + a * l * 0.6, B - 9], [118 + a * l, B - 1]], 11, 3, m.bark, l, { bark: 0.8 })
    // Oquedad en el tronco, con alguien dentro.
    ball(p, 121, B - 40, 7.5, 10.5, DARK, { tex: () => -0.9 })
    p.life.push(motion('eyes', 121, B - 41, 9, 6, '#ffe28a', { s: 5 }))
  }
  for (const [x, y, l] of [[60, 66, 34], [84, 74, 26], [154, 72, 30], [184, 62, 36]] as const) ivy(p, x, B - y, l, m.leaf, x)
  for (const [x, r] of [[36, 12], [204, 14]] as const) clump(p.front, x, B - r * 0.6, r * 1.4, r, m.leaf, x)
  p.life.push(motion('flit', 40, 20, 160, 60, m.plant === 'bloom' ? '#ffb0d0' : '#fff0a0', { c2: '#ffffff', s: 2, z: 2 }), motion('bird', 30, 14, 170, 24, '#e86a4a', { c2: '#fff0c8', s: 8 }))
  plant(p, m, 14, B + 1, 18, 7)
  plant(p, m, 162, B + 1, 13, 10)
  plant(p, m, 226, B + 1, 17, 15)
}

// ---------------------------------------------------------------- campo de nidos

function nest(p: Stage, m: Mats, cx: number, w: number, eggs: number, seed: number, h: number): void {
  const y = B - h + 7
  mass(p, cx - w, cx + w, (x) => B + 1 - mound(x, cx, w, h) + (p.noise(x, 0, 8, seed) - 0.5) * 2, B + 1, m.soil, { relief: 8, seed, end: { ink: 0.5, shadow: 0.2 } })
  p.begin()
  p.area(cx - w * 0.62, y - 9, cx + w * 0.62, y + 7, (px, py) => (Math.hypot((px - cx) / (w * 0.6), (py - y) / (py < y ? 8 : 6)) > 1 ? null : tone(STRAW, -0.4 + (py - y) * 0.06 + (p.noise(px * 1.7, py * 0.7, 3, seed) - 0.5) * 1.5)))
  p.end({ ink: 0.3, shadow: 0 })
  for (let i = 0; i < eggs; i++) {
    const t = eggs === 1 ? 0 : i / (eggs - 1) - 0.5
    ball(p, cx + t * w * 0.82, y - 5 - (i % 2) * 2, 5.4, 7.4, EGG, { gloss: 0.6, color: (px, py) => (p.noise(px, py, 2.6, i + seed) > 0.7 ? ramp('#a8794a') : null) })
  }
  for (let i = 0; i < 22; i++) {
    const a = (i / 21) * Math.PI
    const x = cx + Math.cos(a) * w * 0.62
    const yy = y + Math.sin(a) * 7
    limb(p, [[x - 7, yy + (hash(i, seed) - 0.5) * 5], [x + 7, yy + (hash(i, seed + 1) - 0.5) * 5]], 2.2, 1.4, i % 3 === 0 ? OAK : STRAW, i, { bark: 0.4, end: { ink: 0.4, shadow: 0.2 } })
  }
}

function nests(p: Stage, m: Mats): void {
  tall(p, m, 12, B, 94, 3)
  tall(p, m, 206, B, 86, 10)
  rock(p, 112, B + 1, 30, 38, m.strata?.[1] ?? m.rock, 18, { cap: m.cap, facet: 9 })
  bed(p, m, 220, 10, 8)
  nest(p, m, 108, 34, 3, 17, 40)
  nest(p, m, 48, 42, 4, 5, 25)
  nest(p, m, 166, 44, 5, 13, 21)
  track(p, 104, B - 2, m.soil, 0.8)
  p.life.push(motion('flit', 40, 36, 130, 44, '#ffc04a', { c2: '#fff4d0', s: 4, z: 2 }), motion('hatch', 166, B - 23, 5, 5, '#e08a3a', { c2: '#d8b078', s: 3 }))
  plant(p, m, 12, B + 1, 15, 6)
  plant(p, m, 208, B + 1, 17, 11)
}

// ---------------------------------------------------------------- campamento antiguo

function camp(p: Stage, m: Mats): void {
  tall(p, m, 16, B, 100, 7)
  tall(p, m, 228, B, 92, 12)
  bed(p, m, 240, 6, 11)
  // Tienda de 2 m con la lona ya descolorida.
  tent(p, 78, B, 96, 70, CANVAS, { seed: 4 })
  for (const [x, y] of [[58, 26], [92, 34], [104, 18]] as const) p.rect(x, B - y, 6, 5, tone(m.leaf, -0.6))
  crate(p, 142, B, 24, 19, PINE, 3)
  crate(p, 139, B - 19, 18, 14, OAK, 7)
  barrel(p, 166, B, 16, 24, ramp('#5f8a6a'))
  // Mesa plegable con mapas y un microscopio olvidado.
  for (const x of [184, 218] as const) for (const d of [-5, 5] as const) bar(p, x - d, B - 26, x + d, B, 1.8, DARK_STEEL)
  p.begin()
  p.rect(178, B - 29, 46, 3, tone(PINE, 0.4))
  p.end()
  p.begin()
  p.rect(182, B - 31, 17, 2, rgb('#f4ecd4'))
  p.rect(207, B - 32, 9, 3, tone(DARK_STEEL, 0.2))
  bar(p, 209, B - 33, 213, B - 43, 3, STEEL, undefined, true)
  p.end({ ink: 0.5, shadow: 0 })
  // Corro de piedras del fuego.
  for (const x of [108, 114, 121, 127] as const) rock(p, x, B + 2, 4.5, 6, m.rock, x, { facet: 3 })
  limb(p, [[110, B - 3], [125, B - 7]], 3, 2.4, DARK, 3)
  lantern(p, 142, B - 33)
  p.life.push(motion('smoke', 117, B - 8, 14, 60, '#d8d4cc', { s: 4 }))
  plant(p, m, 24, B + 1, 17, 5)
  plant(p, m, 232, B + 1, 16, 9)
}

function campLights(p: Stage, night: boolean): void {
  if (!night) return
  p.glow(142, B - 39, 40, 30, rgb('#ffb14a'), 0.55)
  p.rect(140, B - 41, 5, 6, rgb('#fff6c8'))
  p.life.push(motion('glow', 142, B - 39, 60, 46, '#ffb14a', { s: 6 }))
}

// ---------------------------------------------------------------- afloramiento de ámbar

function outcrop(p: Stage, m: Mats): void {
  const s = layersOf(m)
  tall(p, m, 186, B, 88, 13)
  bed(p, m, 204, 8, 4)
  rock(p, 128, B + 1, 52, 74, s[0] ?? m.rock, 27, { cap: m.cap, facet: 14 })
  rock(p, 52, B + 1, 38, 50, s[1] ?? m.rock, 41, { cap: m.cap, facet: 11 })
  // Ámbar que asoma por las grietas: la pieza mayor pasa del metro.
  crystals(p, 92, B + 1, 62, AMBER, 6, 7)
  crystals(p, 148, B - 26, 30, AMBER, 11, 5)
  crystals(p, 36, B + 1, 26, AMBER, 15, 5)
  crystals(p, 176, B + 1, 22, AMBER, 19, 4)
  // Un insecto atrapado hace noventa millones de años.
  p.rect(91, B - 34, 4, 7, tone(DARK, 0.2))
  for (const [x, y] of [[88, 33], [89, 30], [96, 33], [95, 30], [89, 36], [96, 36]] as const) p.put(x, B - y, tone(DARK, 0))
  p.life.push(motion('glow', 96, B - 28, 90, 66, '#ffb03a', { s: 3 }), motion('sparkle', 62, B - 62, 110, 58, '#fff3c0', { s: 8 }))
  for (const [x, r] of [[16, 7], [194, 8], [116, 6]] as const) rock(p, x, B + 2, r, r, s[0] ?? m.rock, x, { facet: 4 })
  plant(p, m, 12, B + 1, 15, 8)
  plant(p, m, 198, B + 1, 17, 12)
}

// ---------------------------------------------------------------- pared de las huellas

function tracks(p: Stage, m: Mats): void {
  const s = layersOf(m)
  const face = s[1] ?? m.rock
  tall(p, m, 212, B, 94, 5)
  rock(p, 24, B + 1, 26, 40, s[0] ?? m.rock, 15, { cap: m.cap, facet: 9 })
  // Losa levantada: un fondo de laguna puesto de pie, con el rastro de una manada.
  mass(p, 14, 208, (x) => B - 78 + Math.pow((x - 96) / 100, 2) * 26 + (p.noise(x, 0, 14, 6) - 0.5) * 6, B + 1, face, { relief: 5, seed: 12, ...(m.cap ? { moss: m.cap } : {}) })
  p.area(20, B - 70, 204, B - 4, (x, y) => (p.has(x, y - 3) && Math.floor(y + p.noise(x, 0, 20, 4) * 6) % 13 === 0 ? tone(face, -0.55) : null))
  for (let i = 0; i < 6; i++) print(p, 36 + i * 24, B - 22 - i * 5 + (i % 2) * 11, face, 1)
  for (let i = 0; i < 6; i++) print(p, 96 + i * 13, B - 14 - i * 1.6 + (i % 2) * 6, face, 0.5)
  // Escala métrica y cartel de la Reserva.
  p.begin()
  for (let k = 0; k < 10; k++) p.rect(172, B - 52 + k * 5, 4, 5, rgb(k % 2 ? '#f4f0e6' : '#d8453a'))
  p.end({ ink: 0.55, shadow: 0.2 })
  post(p, 204, B - 30, B + 1, 3, OAK)
  board(p, 191, B - 42, 27, 16, PINE, OAK)
  p.rect(195, B - 38, 19, 1, tone(OAK, -0.7))
  p.rect(195, B - 34, 13, 1, tone(OAK, -0.7))
  rail(p, 28, 160, B, 11, OAK, 22)
  p.life.push(motion('flit', 60, 34, 110, 40, '#e8f0ff', { c2: '#8ab8ff', s: 6, z: 2 }))
  plant(p, m, 12, B + 1, 16, 4)
  plant(p, m, 182, B + 1, 13, 7)
}

// ---------------------------------------------------------------- pozas termales

function pools(p: Stage, m: Mats): void {
  const rim = ramp(m.plant === 'glow' ? '#c8b0e8' : m.plant === 'salt' ? '#f0e4ec' : '#e8b060', 0.95, '#7a3a2a', '#fffbe8')
  const hot = m.plant === 'salt' ? ramp('#f0a8c0', 1, '#8a4a80', '#fff4f8') : ramp('#38bcc8', 1, '#0f4a70', '#f0ffff')
  tall(p, m, 10, B, 78, 8)
  tall(p, m, 238, B, 88, 3)
  // Terrazas de travertino: cada poza rebosa en la siguiente.
  const steps = [[124, 60, 66], [66, 66, 40], [182, 58, 38], [122, 96, 17]] as const
  for (const [i, [cx, w, h]] of steps.entries()) {
    mass(p, cx - w, cx + w, (x) => B - h + Math.pow(Math.abs(x - cx) / w, 6) * h * 0.7 + (p.noise(x, 0, 7, i + 3) - 0.5) * 2, B + 1, rim, { relief: 7, seed: i + 4, end: { ink: 0.5, shadow: 0.25 } })
    // Regueros por el borde.
    p.area(cx - w * 0.9, B - h + 5, cx + w * 0.9, B + 1, (x, y) => (p.noise(x * 1.6, 0, 3, i + 21) > 0.62 && p.noise(x, y, 6, i) > 0.35 ? tone(rim, 0.9 - (y - B + h) * 0.02) : null))
    const ry = 5.5
    p.begin()
    p.area(cx - w * 0.86, B - h - ry, cx + w * 0.86, B - h + ry, (x, y) => {
      const d = Math.hypot((x - cx) / (w * 0.84), (y - B + h - 1) / ry)
      return d > 1 ? null : d > 0.8 ? tone(rim, 1.1) : tone(hot, 0.2 + (p.noise(x * 0.5, y * 3, 6, i) - 0.5) * 1.3 + (d > 0.66 ? 0.7 : 0))
    })
    p.end({ ink: 0.3, shadow: 0 })
    p.life.push(motion('smoke', cx - w * 0.2, B - h - 2, 15, 34, '#ffffff', { c2: '#e8f6fa', s: i * 3 + 1 }), motion('mist', cx - w * 0.7, B - h - 8, w * 1.4, 9, '#ffffff', { s: i + 4 }), motion('glint', cx - w * 0.6, B - h - 1, w * 1.2, 5, '#ffffff', { s: i + 2 }))
  }
  p.life.push(motion('boil', 110, B - 65, 4, 4, hex(hot[6]), { c2: hex(hot[3]), s: 2 }), motion('boil', 138, B - 66, 3, 3, hex(hot[6]), { c2: hex(hot[3]), s: 6 }), motion('jet', 182, B - 40, 9, 26, '#f4ffff', { c2: '#b8ecf4', s: 5 }))
  if (m.plant === 'glow') p.life.push(motion('glow', 124, B - 50, 130, 60, '#38d8e8', { s: 4 }))
  rock(p, 18, B + 2, 14, 13, m.rock, 7, { facet: 6, cap: m.cap })
  rock(p, 230, B + 2, 15, 15, m.rock, 9, { facet: 6, cap: m.cap })
  plant(p, m, 34, B + 1, 12, 6)
  plant(p, m, 214, B + 1, 14, 9)
}

// ---------------------------------------------------------------- torre de observación

function lookout(p: Stage, m: Mats): void {
  tall(p, m, 20, B, 88, 11)
  tall(p, m, 166, B, 94, 6)
  bed(p, m, 184, 7, 7)
  const deck = B - 52
  // Patas arriostradas.
  for (const [a, b] of [[58, 68], [126, 116]] as const) bar(p, a, B + 1, b, deck, 4.4, OAK)
  bar(p, 62, B - 12, 118, B - 48, 2.4, PINE)
  bar(p, 122, B - 12, 66, B - 48, 2.4, PINE)
  bar(p, 60, B - 30, 124, B - 30, 2.4, OAK)
  // Escalera.
  bar(p, 84, B, 84, deck - 2, 1.8, PINE)
  bar(p, 95, B, 95, deck - 2, 1.8, PINE)
  for (let y = B - 5; y > deck; y -= 6) bar(p, 84, y, 95, y, 1.6, PINE)
  // Plataforma, baranda, puesto y tejadillo.
  wall(p, 52, deck, 132, deck + 5, 'plank', OAK, { size: 6 })
  wall(p, 74, deck - 17, 110, deck, 'plank', PINE, { size: 5 })
  rail(p, 53, 131, deck, 15, OAK, 13)
  for (const x of [58, 126] as const) post(p, x, deck - 36, deck, 3, OAK)
  roof(p, 48, 136, deck - 50, deck - 35, 26, 'thatch', STRAW, { seed: 5 })
  // Catalejo.
  bar(p, 116, deck - 9, 116, deck - 18, 2, DARK_STEEL)
  bar(p, 110, deck - 17, 126, deck - 22, 3.4, ramp('#c9a24a'))
  post(p, 141, deck - 48, deck + 4, 2, STEEL)
  p.life.push(motion('flag', 143, deck - 47, 20, 12, hex(AMBER[4]), { c2: hex(AMBER[2]), s: 3 }), motion('bird', 10, 14, 150, 24, '#f4ead8', { c2: '#4a3a44', s: 6 }))
  crate(p, 42, B, 18, 15, PINE, 5)
  if (!arid(m) && !cold(m)) for (const [x, l] of [[62, 24], [122, 32]] as const) ivy(p, x, deck + 6, l, m.leaf, x)
  plant(p, m, 16, B + 1, 16, 5)
  plant(p, m, 148, B + 1, 15, 8)
}

function lookoutLights(p: Stage, night: boolean): void {
  if (!night) return
  const deckLamp = B - 76
  p.glow(92, deckLamp, 34, 20, rgb('#ffb14a'), 0.55)
  p.rect(90, deckLamp - 6, 4, 5, rgb('#fff6c8'))
  p.life.push(motion('glow', 92, deckLamp - 2, 56, 38, '#ffb14a', { s: 9 }))
}

// ---------------------------------------------------------------- columnas

function pillars(p: Stage, m: Mats): void {
  tall(p, m, 14, B, 84, 10)
  bed(p, m, 232, 7, 10)
  if (cold(m)) {
    // Hielo azul o halita: agujas de hasta tres metros.
    const a = m.plant === 'pine' ? ICE : ramp('#e4d8ec', 1, '#7a6aa8', '#ffffff')
    const b = m.plant === 'pine' ? ramp('#7ec0e8', 1, '#1f4a8a', '#ffffff') : ramp('#f0b8cc', 1, '#8a4a90', '#ffffff')
    crystals(p, 74, B + 1, 72, b, 4, 6)
    crystals(p, 176, B + 1, 62, b, 9, 6)
    crystals(p, 124, B + 1, 94, a, 14, 8)
    crystals(p, 42, B + 1, 34, a, 21, 5)
    crystals(p, 208, B + 1, 32, a, 25, 5)
    p.life.push(motion('sparkle', 50, 14, 150, 90, '#ffffff', { s: 5 }), motion('glint', 60, B - 6, 120, 6, '#ffffff', { s: 2 }))
  } else {
    const r = m.plant === 'horsetail' || m.plant === 'dry' ? m.rock : ramp('#565a6c', 1, '#1a1a30', '#c8d0e0')
    basalt(p, 42, B + 1, 44, 58, r, 5)
    basalt(p, 178, B + 1, 54, 72, r, 9)
    basalt(p, 110, B + 1, 72, 90, r, 13)
    basalt(p, 72, B + 1, 34, 38, r, 17)
    basalt(p, 150, B + 1, 38, 32, r, 21)
    basalt(p, 214, B + 1, 24, 22, r, 25)
    if (m.plant === 'ash' || m.plant === 'glow') p.life.push(motion('ember', 60, B - 30, 120, 60, '#ff8a3a', { c2: '#ffe08a', s: 4 }), motion('smoke', 140, B - 34, 12, 44, '#c8c0cc', { s: 2 }))
    else p.life.push(motion('bird', 40, 10, 150, 26, '#f4ead8', { c2: '#4a3a44', s: 5 }))
  }
  for (const [x, w] of [[22, 9], [96, 7], [224, 9]] as const) rock(p, x, B + 2, w, w, m.rock, x, { facet: 5, cap: m.cap })
  plant(p, m, 12, B + 1, 15, 7)
  plant(p, m, 134, B + 1, 12, 10)
  plant(p, m, 226, B + 1, 17, 14)
}

export const LAND: Readonly<Record<string, (m: Mats) => readonly Part[]>> = {
  log: (m) => [{ x: 0, paint: (p) => log(p, m) }],
  spring: (m) => [{ x: 0, paint: (p) => spring(p, m) }],
  arch: (m) => [{ x: 0, paint: (p) => archway(p, m) }],
  boneyard: (m) => [{ x: 0, paint: (p) => boneyard(p, m) }],
  grove: (m) => [{ x: 0, paint: (p) => grove(p, m) }],
  nests: (m) => [{ x: 0, paint: (p) => nests(p, m) }],
  camp: (m) => [{ x: 0, paint: (p) => camp(p, m), light: campLights }],
  outcrop: (m) => [{ x: 0, paint: (p) => outcrop(p, m) }],
  tracks: (m) => [{ x: 0, paint: (p) => tracks(p, m) }],
  pools: (m) => [{ x: 0, paint: (p) => pools(p, m) }],
  lookout: (m) => [{ x: 0, paint: (p) => lookout(p, m), light: lookoutLights }],
  pillars: (m) => [{ x: 0, paint: (p) => pillars(p, m) }],
}
