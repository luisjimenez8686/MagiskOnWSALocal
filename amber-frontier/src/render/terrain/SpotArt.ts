import { GAME_HEIGHT, GROUND_Y, TERRAIN } from '../../game/config'
import type { BiomeId } from '../../game/world/biomes'
import type { DayPhase } from '../../game/world/DayNightSystem'
import type { TerrainKind } from '../../game/world/TerrainSystem'
import { ball, poly } from '../art/build'
import { anemone, brainCoral, branchCoral, fanCoral, fernBush, horsetail, mushroom } from '../art/flora'
import { glassSponge } from '../art/floraDeep'
import { seaLily, seaPen } from '../art/floraReef'
import { basalt, crystals } from '../art/geo'
import { clump, frond, limb, rock, tuft } from '../art/nature'
import { bayer, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from '../art/Painter'
import { gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'

/**
 * (F3·27, L2·6, L4·26) Hallazgos del camino: vetas, matorrales, géiseres, pozos, corales, fisuras, huesos, nidos,
 * termas, magnolias, sal y charcos. Cada uno se hornea en una lámina de `SPOT_W` × alto de juego centrada en
 * `CX`, con dos estados (intacto y recogido) y su propia vida (vapor, brasas, burbujas, destellos).
 * Escala: 35 px = 1 m.
 */
export const SPOT_W = 112
export const CX = SPOT_W / 2
const G = GROUND_Y

const EARTH = ramp('#8f6a48')
const GREY = ramp('#8d8a86', 1, '#2a2c48', '#fff4dc')
const RED_ROCK = ramp('#b8653e', 1, '#4a1c38', '#ffdca8')
const ASH = ramp('#5a5360', 1, '#1a1730', '#d8c8d0')
const PALE = ramp('#c9c4d8', 0.9, '#5a5488', '#ffffff')
const HONEY = ramp('#f0981e', 1, '#7a2614', '#fff8c0')
const GRASS = ramp('#6fa53e')
const DARK_LEAF = ramp('#3f7d3a')
const DRY = ramp('#b09a4c', 1, '#5a3a3c', '#fff4c0')
const BLUE_LEAF = ramp('#4f8a78', 1, '#1c3458', '#e4fff0')
const SNOW = ramp('#e4eefb', 0.9, '#7a94cc', '#ffffff')
const REED = ramp('#7f9444')
const BLOOM = ramp('#f08ab4', 0.95, '#8a2a6a', '#fff2f6')
const BERRY = ramp('#d8404c', 1, '#5a1238', '#ffd8c8')
const SINTER = ramp('#d8c8a4', 0.9, '#6a5a78', '#fffbea')
const MATS = ramp('#e08a34', 1, '#7a2c30', '#ffe89a')
const TEAL_WATER = ramp('#2fc0b4', 1, '#0e4a74', '#e8fff4')
const TAR = ramp('#2a2430', 1, '#08060e', '#8a90b0')
const FOSSIL = ramp('#e8dcbc', 0.9, '#5e4a5a', '#fffef2')
const DUNE = ramp('#e4b068', 0.95, '#8a4a3c', '#fff2c4')
const STRAW = ramp('#b48a50', 1, '#4a2a2c', '#ffeab4')
const VINE = ramp('#5a8a3c')
const PRISM = ramp('#f2b4cf', 0.95, '#8a4a94', '#ffffff')
const SALT = ramp('#f0eef6', 0.8, '#8a90c4', '#ffffff')
const CORAL_A = ramp('#f0588c', 1, '#6a1450', '#ffe0e8')
const CORAL_B = ramp('#f0a03c', 1, '#7a2a34', '#fff4c0')
const CORAL_C = ramp('#8c6ad8', 1, '#2c1a68', '#f0e0ff')
const GLASS = ramp('#bfe6f4', 1, '#2f5a9a', '#ffffff')
const TIP = ramp('#ffe6f0', 0.7, '#f088b4', '#ffffff')
const CORE = rgb('#fff0a0')
const HOT = rgb('#ff8a2c')
const DEEP = rgb('#c8321c')
const INK = rgb('#1c1830')

/** Tierra de cada bioma: lo que rodea al hallazgo para que no parezca posado. */
const SOIL: Readonly<Record<BiomeId, { earth: Ramp; stone: Ramp; leaf: Ramp }>> = {
  fern_valley: { earth: EARTH, stone: GREY, leaf: GRASS },
  amber_canyon: { earth: ramp('#c07a48', 1, '#5a2238', '#ffe2b0'), stone: RED_ROCK, leaf: DRY },
  tar_marsh: { earth: ramp('#5f5a3c'), stone: GREY, leaf: REED },
  frost_plateau: { earth: SNOW, stone: ramp('#7f93ae', 1, '#26386c', '#f4faff'), leaf: BLUE_LEAF },
  coral_lagoon: { earth: ramp('#dcc890', 0.9, '#5a7aa0', '#fffbe0'), stone: ramp('#7f94a4', 1, '#1c3a68', '#e8fff8'), leaf: ramp('#4aa07c') },
  ash_peaks: { earth: ASH, stone: ramp('#4a4452', 1, '#141226', '#c8b8c0'), leaf: DRY },
  geothermal_rift: { earth: ramp('#5c5470', 1, '#1c1838', '#d4c8f0'), stone: ramp('#544e6c', 1, '#181434', '#ccc0ec'), leaf: ramp('#5a9a90') },
  ochre_dunes: { earth: DUNE, stone: RED_ROCK, leaf: DRY },
  primordial_canopy: { earth: ramp('#6a5038'), stone: ramp('#76806c', 1, '#22344a', '#f4ffd8'), leaf: DARK_LEAF },
  magnolia_vale: { earth: ramp('#8c6c4c'), stone: GREY, leaf: GRASS },
  permian_basin: { earth: ramp('#a85c40', 1, '#4a1a34', '#ffd2a0'), stone: RED_ROCK, leaf: ramp('#7a8a44') },
  mirror_salt: { earth: SALT, stone: PALE, leaf: DRY },
  golden_grove: { earth: ramp('#74503c'), stone: GREY, leaf: ramp('#d9a032') },
  twilight_deep: { earth: ramp('#98a2b8', 0.9, '#2c3a68', '#eef6ff'), stone: ramp('#5f7094', 1, '#141d46', '#dcecff'), leaf: ramp('#4a8fa4') },
}

/** Lomo de tierra irregular que asienta la pieza: `w` de semiancho y `h` de alto. */
function mound(p: Painter, cx: number, w: number, h: number, r: Ramp, seed: number, l = 0): void {
  p.begin()
  p.area(cx - w - 2, G - h - 2, cx + w + 3, G + 5, (x, y) => {
    const u = (x - cx) / (w * (0.88 + p.noise(x, 3, 9, seed) * 0.24))
    if (Math.abs(u) >= 1) return null
    const top = G + 2 - h * Math.pow(1 - u * u, 0.8) * (0.86 + p.noise(x, 7, 6, seed) * 0.28)
    const low = G + 2 + 2.6 * Math.sqrt(1 - u * u)
    if (y < top || y > low) return null
    return tone(r, l + 0.42 - (y - top) * 0.075 - u * 0.32 + (p.noise(x, y, 3, seed) - 0.5) * 0.7)
  })
  p.end({ ink: 0.4, shadow: 0.25 })
}

/** Guijarros y matas alrededor del pie. */
function dress(p: Painter, cx: number, w: number, s: { earth: Ramp; stone: Ramp; leaf: Ramp }, seed: number, green = true): void {
  for (let i = 0; i < 5; i++) {
    const x = cx + (p.noise(i, seed, 1, 5) - 0.5) * w * 2.1
    const r = 1.6 + p.noise(i, seed, 1, 6) * 2.2
    ball(p, x, G + 2 + (i % 3), r, r * 0.7, s.stone, { end: { ink: 0.45, shadow: 0.2 } })
  }
  if (green) for (const d of [-1, 1]) tuft(p, cx + d * w * 0.92, G + 3, 9, 7, s.leaf, seed + d, { spread: 0.9 })
}

/** Frutos o flores sueltos sobre el follaje ya pintado: racimos de 2×2 con su brillo, nunca manchas. */
function berries(p: Painter, cx: number, cy: number, rx: number, ry: number, n: number, r: Ramp, seed: number, size = 2): void {
  for (let i = 0; i < n; i++) {
    const a = p.noise(i, seed, 1, 11) * Math.PI * 2
    const d = Math.sqrt(p.noise(i, seed, 1, 12))
    const x = Math.round(cx + Math.cos(a) * rx * d)
    const y = Math.round(cy + Math.sin(a) * ry * d)
    if (!p.has(x, y) || !p.has(x + size, y + size) || Math.hypot((x - CX) / 11, (y - G + 8) / 7) < 1) continue
    p.rect(x, y, size, size, tone(r, 0.1))
    p.rect(x, y + size, size, 1, tone(r, -0.9), 0.7)
    p.put(x, y, tone(r, 0.95))
    if (size > 2) p.put(x + 1, y + 1, rgb('#ffd84c'))
  }
}

/** Superficie líquida en escorzo con orilla; `fn` recibe la profundidad (0 en la orilla). */
function pool(p: Painter, cx: number, cy: number, rx: number, ry: number, seed: number, fn: (x: number, y: number, d: number) => RGB): void {
  p.area(cx - rx, cy - ry, cx + rx + 1, cy + ry + 1, (x, y) => {
    const d = 1 - Math.hypot((x - cx) / (rx * (0.92 + p.noise(x, 1, 8, seed) * 0.16)), (y - cy) / ry)
    return d < 0 ? null : fn(x, y, d)
  })
}

/** Balsa de travertino en escorzo: labio blanco, agua (o fondo seco) y faldón de chorreras; `null` = solo piedra. */
function terrace(p: Painter, cx: number, y: number, rx: number, ry: number, h: number, seed: number, water: 'full' | 'dry' | null): void {
  p.begin()
  p.area(cx - rx - 2, y - ry - 1, cx + rx + 3, y + ry + h + 1, (x, py) => {
    const u = (x - cx) / (rx * (0.95 + p.noise(x, 2, 5, seed) * 0.1) + 1)
    if (Math.abs(u) > 1) return null
    const edge = ry * Math.sqrt(1 - u * u)
    const drip = h * (0.62 + p.noise(x, 3, 3, seed) * 0.5) * (1 - Math.pow(Math.abs(u), 6) * 0.7)
    if (py < y - edge || py > y + edge + drip) return null
    if (py > y + edge - 0.6) return tone(p.noise(x, 9, 4, seed) > 0.58 ? MATS : SINTER, 0.6 - ((py - y - edge) / h) * 0.9 - u * 0.35 + (x % 3 === 0 ? -0.22 : 0))
    const d = 1 - Math.hypot(u, (py - y) / ry)
    if (d < 0.16 || !water) return tone(SINTER, 0.95 - (water ? 0 : 0.35 + p.noise(x, py, 3, seed) * 0.5))
    return water === 'dry' ? tone(SINTER, -0.35 + (p.noise(x, py, 3, 2) - 0.5) * 0.6) : tone(TEAL_WATER, 0.55 - d * 0.75 + (bayer(x, py) - 0.5) * 0.2)
  })
  p.end({ ink: 0.45, shadow: 0.25 })
}

type Paint = (p: Painter, used: boolean, biome: BiomeId, phase: DayPhase, alt: boolean) => void

const PAINT: Readonly<Record<TerrainKind, Paint>> = {
  // ------------------------------------------------------------ veta de ámbar
  amber: (p, used, biome) => {
    const s = SOIL[biome]
    mound(p, CX, 34, 7, s.earth, 3)
    rock(p, CX + 14, G + 2, 15, 20, s.stone, 12)
    rock(p, CX - 6, G + 3, 22, 31, s.stone, 5)
    // La veta recorre la roca: hueco tallado y, si sigue ahí, resina en gajos con su goterón.
    const veins = [[-14, -9, 6], [-5, -17, 8], [4, -9, 6], [15, -10, 5]] as const
    for (const [i, [dx, dy, r]] of veins.entries()) {
      p.begin()
      p.area(CX + dx - r, G + dy - r, CX + dx + r + 1, G + dy + r + 1, (x, y) => {
        const u = x - CX - dx
        const v = y - G - dy
        const d = (Math.abs(u) * 0.9 + Math.abs(v)) / r + (p.noise(x, y, 3, i) - 0.5) * 0.5
        if (d > 1) return null
        if (used) return tone(s.stone, -0.75 + (v / r) * 0.4)
        const facet = u + v * 0.4 < -1 ? 0.75 : u - v > 2 ? -0.35 : 0.2
        return tone(HONEY, facet + (d < 0.3 ? 0.35 : 0))
      })
      p.end({ ink: 0.6, shadow: 0.1 })
    }
    if (used) for (let i = 0; i < 9; i++) p.rect(CX - 26 + p.noise(i, 2, 1, 1) * 54, G + 2 + (i % 3), 1 + (i % 2), 1, tone(i % 3 ? s.stone : HONEY, 0.5))
    else {
      limb(p, [[CX - 4, G - 10], [CX - 3, G - 4]], 3, 2, HONEY, 4)
      ball(p, CX - 3, G - 3, 2.6, 3.4, HONEY, { gloss: 1, end: { ink: 0.5, shadow: 0 } })
      p.life.push(motion('glow', CX - 2, G - 13, 64, 46, '#ffb43c', { s: 2 }), motion('sparkle', CX - 20, G - 27, 44, 24, '#fff4c0', { s: 3 }), motion('sparkle', CX - 14, G - 20, 30, 16, '#fff4c0', { s: 11 }))
    }
    dress(p, CX, 32, s, 8, biome !== 'geothermal_rift' && biome !== 'mirror_salt')
  },
  // ------------------------------------------------------------ matorral que se agita
  bush: (p, _used, biome) => {
    const s = SOIL[biome]
    const hollow = (): void => {
      // Hueco oscuro por el que asoman los ojos.
      p.area(CX - 9, G - 14, CX + 10, G - 3, (x, y) => {
        const d = Math.hypot((x - CX) / 9, (y - G + 8) / 5.5) + (p.noise(x, y, 3, 2) - 0.5) * 0.4
        return d > 1 ? null : d > 0.7 ? tone(s.leaf, -0.75) : mix(tone(s.leaf, -1), INK, 0.6)
      })
    }
    if (biome === 'tar_marsh') {
      for (const [dx, h] of [[-19, 26], [-9, 36], [3, 33], [13, 38], [22, 24]] as const) horsetail(p, CX + dx, G + 2, h, REED, REED, dx)
      clump(p, CX, G - 8, 25, 13, s.leaf, 3, { ragged: 0.8, leaf: 4 })
      hollow()
      for (const d of [-1, 1]) tuft(p, CX + d * 17, G + 4, 20, 11, REED, 4 + d, { head: ramp('#8a5a34') })
    } else if (biome === 'frost_plateau') {
      clump(p, CX - 10, G - 13, 17, 15, BLUE_LEAF, 3, { leaf: 3, ragged: 0.7 })
      clump(p, CX + 11, G - 11, 17, 13, BLUE_LEAF, 6, { leaf: 3, ragged: 0.7 })
      // Nieve posada en los pisos altos.
      for (const [dx, dy, w] of [[-13, -25, 13], [9, -21, 13], [-2, -15, 10], [-22, -13, 7], [22, -11, 7]] as const) clump(p, CX + dx, G + dy, w, 4, SNOW, 9 + dx, { leaf: 3, ragged: 0.5 })
      berries(p, CX, G - 12, 26, 11, 34, ramp('#5a68d8', 1, '#1c1c60', '#e8f0ff'), 5)
      hollow()
      mound(p, CX, 33, 5, SNOW, 4)
    } else if (biome === 'primordial_canopy') {
      fernBush(p, CX - 11, G - 7, 27, DARK_LEAF, 3)
      fernBush(p, CX + 12, G - 6, 25, ramp('#5a9a44'), 7)
      clump(p, CX, G - 8, 19, 11, DARK_LEAF, 5, { leaf: 4, ragged: 0.7 })
      hollow()
      for (const [dx, h] of [[-24, 9], [-19, 13], [23, 11]] as const) mushroom(p, CX + dx, G + 3, h, h * 0.9, ramp('#e0683c'), FOSSIL, dx, FOSSIL)
    } else if (biome === 'magnolia_vale') {
      clump(p, CX - 11, G - 14, 18, 16, s.leaf, 3, { leaf: 4, ragged: 0.7 })
      clump(p, CX + 12, G - 12, 18, 14, DARK_LEAF, 6, { leaf: 4, ragged: 0.7 })
      clump(p, CX, G - 20, 14, 10, s.leaf, 8, { leaf: 4, ragged: 0.8 })
      berries(p, CX, G - 15, 27, 15, 26, BLOOM, 3, 3)
      berries(p, CX, G - 17, 26, 13, 20, TIP, 9, 3)
      hollow()
    } else if (biome === 'amber_canyon') {
      // Mata seca del cañón: ramas a la vista y hoja menuda.
      for (const a of [-2.6, -2.2, -1.8, -1.35, -0.95, -0.55]) limb(p, [[CX, G + 1], [CX + Math.cos(a) * 13, G + Math.sin(a) * 15], [CX + Math.cos(a) * 26, G + Math.sin(a) * 25]], 2.6, 1, ramp('#8a5a3c'), 3 + a * 5)
      for (const [dx, dy, r] of [[-20, -13, 11], [-9, -22, 12], [6, -23, 12], [19, -15, 12], [0, -11, 15]] as const) clump(p, CX + dx, G + dy, r, r * 0.8, DRY, 5 + dx, { leaf: 3, ragged: 1 })
      berries(p, CX, G - 17, 27, 13, 24, BERRY, 5)
      hollow()
    } else {
      clump(p, CX - 12, G - 13, 18, 15, DARK_LEAF, 3, { leaf: 4, ragged: 0.75 })
      clump(p, CX + 12, G - 12, 18, 14, s.leaf, 6, { leaf: 4, ragged: 0.75 })
      clump(p, CX - 1, G - 20, 15, 11, s.leaf, 8, { leaf: 4, ragged: 0.8 })
      berries(p, CX, G - 16, 26, 14, 34, BERRY, 7)
      hollow()
      for (const a of [-2.7, -2.3, -0.8, -0.4]) frond(p, CX + Math.cos(a) * 14, G + 2, a, 22, 1.1, ramp('#5f9a3c'), 5)
    }
    dress(p, CX, 29, s, 6)
  },
  // ------------------------------------------------------------ géiser
  geyser: (p, _used, biome) => {
    const s = SOIL[biome]
    mound(p, CX, 42, 6, biome === 'frost_plateau' ? SNOW : s.earth, 2)
    // Cono de sínter en terrazas, con tapices de bacterias naranjas donde corre el agua tibia.
    for (const [rx, y, h] of [[34, G - 1, 5], [27, G - 5, 5], [19, G - 9, 5], [12, G - 13, 5]] as const) terrace(p, CX + (rx % 5) - 2, y, rx, rx * 0.11, h, rx, null)
    pool(p, CX, G - 14, 9, 2.6, 3, (_x, _y, d) => (d < 0.24 ? tone(SINTER, 0.95) : tone(TEAL_WATER, d < 0.5 ? 0.6 : -0.6)))
    for (const [dx, dy, w] of [[-21, -1, 6], [16, -5, 5], [22, 2, 7]] as const) pool(p, CX + dx, G + dy, w, 1.6, dx, (x, _y, d) => tone(TEAL_WATER, 0.35 + d * 0.5 + (x % 4 === 0 ? 0.3 : 0)))
    p.life.push(motion('smoke', CX, G - 15, 15, 30, '#f4faff', { c2: '#dcecf6', s: 3 }), motion('bubbles', CX - 6, G - 13, 12, 4, '#f4ffff', { s: 2 }), motion('glint', CX - 28, G + 1, 56, 4, '#f4ffff', { s: 6 }))
    dress(p, CX, 38, s, 4, false)
  },
  // ------------------------------------------------------------ pozo de brea
  tarpit: (p, used) => {
    const s = SOIL.tar_marsh
    mound(p, CX, 44, 5, s.earth, 7)
    p.begin()
    pool(p, CX, G + 1, 38, 5.6, 4, (x, y, d) => {
      if (d < 0.1) return tone(s.earth, -0.55)
      const sheen = p.fbm(x * 0.6, y * 3, 9, 6)
      return tone(TAR, -0.35 + (sheen > 0.56 ? 0.95 : sheen > 0.5 ? 0.4 : 0) - d * 0.2)
    })
    p.end({ ink: 0.5, shadow: 0 })
    if (!used) {
      // Costillar y cráneo con cuernos atrapados en la brea.
      for (let i = 0; i < 4; i++) limb(p, [[CX + 8 + i * 5, G + 2], [CX + 7 + i * 5, G - 8 + i], [CX + 11 + i * 5, G - 13 + i * 2]], 2.6, 1.2, FOSSIL, 3 + i, { bark: 0.2 })
      ball(p, CX - 12, G - 3, 9, 6.5, FOSSIL, { base: G + 1, tex: (x, y) => (p.noise(x, y, 3, 2) - 0.5) * 0.5 })
      limb(p, [[CX - 13, G - 7], [CX - 18, G - 13], [CX - 25, G - 16]], 3, 1, FOSSIL, 8, { bark: 0.2 })
      limb(p, [[CX - 8, G - 8], [CX - 10, G - 15], [CX - 15, G - 20]], 3, 1, FOSSIL, 9, { bark: 0.2 })
      p.rect(CX - 16, G - 5, 3, 3, INK)
      p.rect(CX - 21, G - 1, 6, 1, INK, 0.7)
      for (const [x, y] of [[CX - 5, G - 5], [CX + 14, G - 3], [CX + 24, G - 2]] as const) p.rect(x, y, 2, 4, tone(TAR, 0.2))
    }
    p.life.push(motion('boil', CX - 27, G + 1, 4, 4, '#7a7894', { c2: '#241e2a', s: 1 }), motion('boil', CX + 2, G + 3, 5, 5, '#8a88a4', { c2: '#241e2a', s: 3 }), motion('boil', CX + 30, G + 2, 3, 3, '#7a7894', { c2: '#241e2a', s: 7 }), motion('glint', CX - 30, G, 60, 4, '#a4aac8', { s: 4 }))
    for (const d of [-1, 1]) tuft(p, CX + d * 41, G + 4, 17, 9, REED, 3 + d, { head: ramp('#8a5a34') })
    dress(p, CX, 41, s, 3, false)
  },
  // ------------------------------------------------------------ coral brillante
  coral: (p, used, biome) => {
    const s = SOIL[biome]
    mound(p, CX, 38, 6, s.earth, 5)
    rock(p, CX + 3, G + 2, 21, 11, s.stone, 9)
    if (biome === 'twilight_deep') {
      // En lo hondo no hay corales de sol: canasta de cristal y lirios de mar, encendidos por dentro.
      glassSponge(p, CX + 5, G + 1, used ? 14 : 20, used ? 15 : 34, GLASS, 5)
      seaPen(p, CX - 17, G + 1, used ? 12 : 25, CORAL_B, TIP, 3)
      seaLily(p, CX + 25, G + 2, used ? 14 : 31, CORAL_A, TIP, 7)
      anemone(p, CX - 28, G + 3, 7, ramp('#5a8ae0'), TIP, 4)
      if (!used) p.life.push(motion('glow', CX + 4, G - 18, 62, 54, '#6ad8ff', { s: 3 }), motion('sparkle', CX - 14, G - 34, 42, 28, '#d8f6ff', { s: 5 }))
      p.life.push(motion('bubbles', CX - 20, G - 6, 46, 48, '#cfe8ff', { s: 9 }))
      dress(p, CX, 34, s, 7, false)
      return
    }
    fanCoral(p, CX - 17, G - 2, 15, used ? CORAL_C : CORAL_C, 4)
    branchCoral(p, CX + 3, G - 6, used ? 15 : 31, CORAL_A, TIP, 6)
    branchCoral(p, CX + 19, G - 1, used ? 11 : 20, CORAL_B, TIP, 3)
    brainCoral(p, CX - 7, G + 2, 10, 9, ramp('#e8a878', 1, '#7a3a5a', '#fff4dc'), 5)
    anemone(p, CX + 29, G + 3, 7, ramp('#5ac8a8'), TIP, 4)
    if (!used) p.life.push(motion('glow', CX + 4, G - 20, 60, 54, '#ff8ac0', { s: 3 }), motion('sparkle', CX - 14, G - 36, 40, 26, '#ffe0f0', { s: 5 }))
    p.life.push(motion('bubbles', CX - 20, G - 6, 46, 48, '#e8ffff', { s: 9 }))
    dress(p, CX, 34, s, 7, false)
  },
  // ------------------------------------------------------------ fisura de basalto
  fissure: (p, used, biome) => {
    const s = SOIL[biome]
    basalt(p, CX - 37, G + 1, 18, 14, s.stone, 3)
    basalt(p, CX + 19, G + 1, 21, 18, s.stone, 8)
    mound(p, CX, 40, 7, s.stone, 6, -0.1)
    // Costra cuarteada: placas negras y magma en las juntas.
    p.begin()
    p.area(CX - 31, G - 6, CX + 32, G + 5, (x, y) => {
      const u = (x - CX) / 31
      const v = (y - G + 0.5) / 5
      if (u * u + v * v > 1) return null
      const a = p.noise(x * 0.9, y * 2.2, 7, 4)
      const b = p.noise(x * 0.9 + 40, y * 2.2, 7, 9)
      const joint = Math.min(Math.abs(a - 0.5), Math.abs(b - 0.5))
      const heat = 1 - (u * u + v * v)
      if (joint < 0.03 + heat * 0.05) return used ? mix(DEEP, tone(s.stone, -0.8), 0.55) : joint < 0.03 * heat + 0.012 ? CORE : joint < 0.05 ? HOT : DEEP
      return tone(s.stone, -0.45 + (a - 0.5) * 1.6)
    })
    p.end({ ink: 0.5, shadow: 0 })
    if (!used) p.life.push(motion('glow', CX, G - 3, 96, 40, '#ff7a2c', { s: 13 }), motion('ember', CX - 26, G - 2, 52, 40, '#ffb04c', { c2: '#fff0a0', s: 5 }), motion('boil', CX - 6, G, 3, 3, '#fff0a0', { c2: '#ff8a2c', s: 2 }), motion('boil', CX + 13, G + 1, 3, 3, '#fff0a0', { c2: '#ff8a2c', s: 4 }))
    p.life.push(motion('smoke', CX + 4, G - 4, 9, 24, '#8a8290', { c2: '#b4a8b0', s: 3 }))
    dress(p, CX, 36, s, 5, false)
  },
  // ------------------------------------------------------------ hueso semienterrado
  bone: (p, used) => {
    const s = SOIL.ochre_dunes
    if (used) {
      mound(p, CX, 38, 6, s.earth, 3)
      // Hoyo de la excavación con las marcas de la brocha y las estacas de la cuadrícula.
      p.begin()
      pool(p, CX, G, 24, 4.4, 5, (x, y, d) => (d < 0.14 ? tone(s.earth, 0.7) : tone(s.earth, -0.75 + ((x + y * 3) % 6 < 2 ? 0.25 : 0) + (y - G) * 0.08)))
      p.end({ ink: 0.4, shadow: 0 })
      for (const dx of [-27, 26]) limb(p, [[CX + dx, G + 4], [CX + dx, G - 7]], 2, 2, STRAW, dx)
      for (let x = -26; x < 26; x++) p.put(CX + x, G - 5 + Math.sin(((x + 26) / 52) * Math.PI) * 2, tone(FOSSIL, 0.5))
    } else {
      // Fémur de saurópodo (casi un metro), dos vértebras y costillas que afloran de la arena.
      for (let i = 0; i < 4; i++) limb(p, [[CX + 12 + i * 7, G + 3], [CX + 11 + i * 7, G - 12 + i * 2], [CX + 17 + i * 7, G - 18 + i * 3]], 3, 1.4, FOSSIL, 3 + i, { bark: 0.25 })
      limb(p, [[CX - 21, G + 3], [CX - 9, G - 12], [CX + 1, G - 25]], 8, 7, FOSSIL, 5, { bark: 0.35 })
      // Cabeza del fémur en su cuello y trocánter macizo al otro lado.
      limb(p, [[CX - 1, G - 22], [CX - 6, G - 29]], 7, 5, FOSSIL, 7, { bark: 0.3 })
      limb(p, [[CX, G - 23], [CX + 6, G - 26]], 6, 5, FOSSIL, 8, { bark: 0.3 })
      ball(p, CX + 8, G - 27, 5.6, 5.2, FOSSIL, { tex: (x, y) => (p.noise(x, y, 3, 8) - 0.5) * 0.4 })
      for (const dx of [-32, -24]) {
        ball(p, CX + dx, G - 1, 5, 5, FOSSIL, { base: G + 3 })
        limb(p, [[CX + dx, G - 4], [CX + dx - 2, G - 11]], 2.6, 1.6, FOSSIL, dx)
        p.rect(CX + dx - 1, G - 2, 2, 2, tone(FOSSIL, -0.9))
      }
      p.life.push(motion('sparkle', CX - 18, G - 30, 34, 26, '#fffbe0', { s: 2 }), motion('sparkle', CX - 26, G - 20, 50, 20, '#fffbe0', { s: 8 }))
    }
    // Rizos de arena por delante y grano que arrastra el viento.
    p.begin()
    p.area(CX - 46, G - 6, CX + 47, G + 6, (x, y) => {
      const u = (x - CX) / 45
      const top = G + (used ? 2.6 : 0.4) - Math.sin(x * 0.16) * 1.6 - (1 - u * u) * (used ? 0 : 1.6)
      const low = G + 1 + 4 * Math.sqrt(Math.max(0, 1 - u * u))
      return Math.abs(u) > 1 || y < top || y > low ? null : tone(s.earth, 0.65 - (y - top) * 0.17 + ((x + Math.round(y * 2.4)) % 9 < 2 ? -0.22 : 0))
    })
    p.end({ ink: 0.3, shadow: 0 })
    p.life.push(motion('dust', CX - 34, G - 4, 74, 8, '#ffe6b0', { s: 4 }))
    dress(p, CX, 40, s, 9)
  },
  // ------------------------------------------------------------ nido colgante
  hangnest: (p, used, _biome, _phase, alt) => {
    const y = G - TERRAIN.nestHitH
    // Liana trenzada con hojas de la que cuelga.
    for (let k = 26; k < y - 9; k++) {
      const x = CX + Math.sin(k * 0.22) * 1.6
      p.put(x, k, tone(VINE, 0.4))
      p.put(x + 1, k, tone(VINE, -0.3))
      p.put(x + 2, k, tone(VINE, -1))
    }
    for (let k = 0; k < 7; k++) clump(p, CX + (k % 2 ? 5 : -4), 30 + k * 4.4, 4.6, 2.6, k % 3 ? VINE : GRASS, 3 + k, { leaf: 3 })
    // Cesta tejida: pajas cruzadas alrededor de un ovoide con boca.
    p.begin()
    p.area(CX - 15, y - 17, CX + 16, y + 18, (x, py) => {
      const dy = py - y
      const half = dy < 0 ? 13 * Math.sqrt(Math.max(0, 1 - (dy / 17) ** 2)) : 13.4 * Math.sqrt(Math.max(0, 1 - (dy / 16) ** 2))
      const u = (x - CX) / Math.max(1, half)
      if (Math.abs(u) > 1 + (p.noise(x, py, 2, 3) - 0.6) * 0.25) return null
      const bow = py + u * u * 5
      const weave = (Math.floor(bow / 3) + Math.floor((x + Math.floor(bow / 3) * 2) / 5)) % 2
      return tone(STRAW, 0.42 - u * 0.5 - dy * 0.02 + (weave ? 0.2 : -0.18) - (Math.round(bow) % 3 === 0 ? 0.42 : 0))
    })
    p.end({ ink: 0.6, shadow: 0.25 })
    for (let i = 0; i < 16; i++) {
      const a = p.noise(i, 1, 1, 4) * Math.PI * 2
      limb(p, [[CX + Math.cos(a) * 12, y + Math.sin(a) * 14], [CX + Math.cos(a) * 17, y + Math.sin(a) * 18 + 2]], 1, 1, STRAW, i, { bare: true })
    }
    p.begin()
    p.area(CX - 7, y - 6, CX + 12, y + 9, (x, py) => {
      const d = Math.hypot((x - CX - 2) / 8, (py - y - 1) / 6.5)
      return d > 1 ? null : d > 0.8 ? tone(STRAW, py < y ? -0.6 : 0.8) : mix(tone(STRAW, -1), INK, 0.55)
    })
    p.end({ ink: 0.3, shadow: 0 })
    if (!used) {
      for (const [dx, r] of [[-2, ramp('#a8dcd4', 0.8, '#4a7a9a')], [6, ramp('#f0dcb8', 0.8, '#8a6a6a')]] as const) ball(p, CX + dx, y + 4, 3.4, 4.2, r, { base: y + 7, tex: (x, py) => (p.noise(x, py, 1, 3) > 0.8 ? -0.7 : 0), end: { ink: 0.4, shadow: 0 } })
      if (alt) {
        // Pollo de plumón que se asoma con el pico abierto.
        const F = ramp('#f0a848', 1, '#8a3c34', '#fff4c0')
        ball(p, CX + 5, y - 3, 5, 4.6, F, { tex: (x, py) => (p.noise(x, py, 2, 6) - 0.5) * 0.6 })
        poly(p, [[CX + 9, y - 5], [CX + 15, y - 6], [CX + 10, y - 2]], ramp('#ffd84c', 0.8, '#a85a1c'))
        p.rect(CX + 6, y - 5, 2, 2, INK)
        p.put(CX + 6, y - 5, rgb('#ffffff'))
        for (const d of [0, 2, 4]) p.rect(CX + 1 + d, y - 9 + (d === 2 ? -1 : 0), 1, 2, tone(F, 0.5))
      }
      p.life.push(motion('sparkle', CX - 12, y - 10, 26, 22, '#fff6d0', { s: 6 }))
    }
  },
  // ------------------------------------------------------------ fuente termomineral
  thermal: (p, used) => {
    const s = SOIL.permian_basin
    mound(p, CX, 48, 6, s.earth, 5)
    // Terrazas de travertino: cada balsa rebosa sobre la de abajo por un labio blanco con chorreras.
    ball(p, CX - 2, G + 3, 38, 20, SINTER, { base: G + 3, l: -0.2, tex: (x, y) => (p.noise(x, y * 0.4, 4, 3) - 0.5) * 0.7, color: (x) => (p.noise(x, 9, 5, 3) > 0.62 ? MATS : null) })
    for (const [dx, y, rx, ry, h] of [[6, G - 18, 15, 2.6, 7], [-9, G - 10, 23, 3.2, 7], [4, G - 2, 36, 4, 5]] as const) {
      terrace(p, CX + dx, y, rx, ry, h, rx, used ? 'dry' : 'full')
      if (!used) p.life.push(motion('fall', CX + dx - rx * 0.62, y + ry - 1, 4, h - 1, '#c8fff4', { s: rx }), motion('fall', CX + dx + rx * 0.4, y + ry - 1, 5, h - 1, '#c8fff4', { s: rx + 3 }), motion('glint', CX + dx - rx + 3, y - 1, rx * 2 - 6, 3, '#f4ffff', { s: rx }))
    }
    if (!used) p.life.push(motion('smoke', CX + 8, G - 20, 17, 34, '#f4fffc', { c2: '#e4d8f4', s: 2 }), motion('smoke', CX - 14, G - 12, 13, 26, '#f4fffc', { c2: '#d4f4f0', s: 8 }), motion('bubbles', CX - 16, G - 9, 26, 4, '#f4ffff', { s: 5 }))
    dress(p, CX, 45, s, 6)
  },
  // ------------------------------------------------------------ magnolia gigante
  blossom: (p, used, _biome, _phase, alt) => {
    const s = SOIL.magnolia_vale
    const y = G - 27
    limb(p, [[CX, G + 3], [CX - 2, G - 11], [CX + 1, y + 6]], 4, 3, ramp('#7a9a54'), 3)
    for (const [a, len, w] of [[-2.75, 24, 7], [-0.35, 24, 7], [-2.3, 19, 6], [-0.8, 18, 6]] as const) {
      // Hojas coriáceas con nervio y envés dorado.
      p.begin()
      for (let i = 0; i <= len; i++) {
        const t = i / len
        const px = CX + Math.cos(a) * i
        const py = G - 4 + Math.sin(a) * i + t * t * 5
        const hw = w * Math.sin(Math.min(1, t * 1.1 + 0.05) * Math.PI) * 0.62
        for (let j = -hw; j <= hw; j++) p.put(px, py + j, tone(j > hw * 0.45 ? ramp('#a8803c') : DARK_LEAF, Math.abs(j) < 0.6 ? 0.85 : 0.35 - (j / Math.max(1, hw)) * 0.45))
      }
      p.end({ ink: 0.5, shadow: 0.2 })
    }
    const petal = (a: number, len: number, w: number, l: number, r: Ramp): void => {
      p.begin()
      for (let i = 0; i <= len; i += 0.5) {
        const t = i / len
        const hw = w * Math.pow(Math.sin(Math.min(1, t * 0.86 + 0.14) * Math.PI), 0.7)
        const px = CX + Math.cos(a) * i
        const py = y + 5 + Math.sin(a) * i
        for (let j = -hw; j <= hw; j += 0.5) p.put(px - Math.sin(a) * j, py + Math.cos(a) * j, tone(r, l + t * 0.5 - (j / Math.max(1, hw)) * 0.3 - (Math.abs(j) < 0.4 ? 0.15 : 0)))
      }
      p.end({ ink: 0.5, shadow: 0.15 })
    }
    const spread = used ? 1 : alt ? 0.42 : 0.26
    const PALE_PINK = ramp('#fbd0e0', 0.85, '#c0588c', '#ffffff')
    for (const [k, l] of [[-1, 0], [1, -0.15], [-0.62, 0.05], [0.62, -0.05]] as const) petal(-Math.PI / 2 + k * spread * 1.45, used ? 23 : 21, 6.4, l, BLOOM)
    if (used) {
      ball(p, CX, y - 1, 5, 6, ramp('#f0b83c'), { tex: (x, py) => ((x + py) % 2 ? 0.3 : -0.3) })
      for (const k of [-0.86, 0.86, -0.35, 0.35]) petal(-Math.PI / 2 + k * 1.5, 15, 5.6, 0.12, PALE_PINK)
      ball(p, CX, y + 1, 4, 4.4, ramp('#f0b83c'), { tex: (x, py) => ((x + py) % 2 ? 0.35 : -0.25) })
      p.life.push(motion('dust', CX - 8, y - 6, 34, 16, '#fff0a0', { s: 6 }))
    } else {
      for (const k of [-0.5, 0.5, 0]) petal(-Math.PI / 2 + k * spread * 1.3, 20, 6, k ? 0.05 : 0.2, PALE_PINK)
      p.life.push(motion('sparkle', CX - 14, y - 18, 30, 24, '#ffffff', { s: 4 }), motion('flit', CX, y - 14, 34, 12, '#f0a03c', { c2: '#fff0c0', s: 3 }))
    }
    mound(p, CX, 26, 4, s.earth, 4)
    dress(p, CX, 25, s, 3)
  },
  // ------------------------------------------------------------ cristal de sal
  salt: (p, used) => {
    const s = SOIL.mirror_salt
    mound(p, CX, 40, 5, s.earth, 6)
    if (used) {
      // Muñones de los prismas y virutas sobre la costra.
      for (const [dx, w, h] of [[-14, 8, 6], [-3, 10, 8], [9, 8, 5]] as const) poly(p, [[CX + dx, G + 2], [CX + dx + 1, G - h], [CX + dx + w * 0.6, G - h - 2], [CX + dx + w, G - h + 2], [CX + dx + w, G + 2]], (x) => tone(PRISM, x < CX + dx + w * 0.45 ? 0.6 : -0.25))
      for (let i = 0; i < 12; i++) p.rect(CX - 32 + p.noise(i, 4, 1, 2) * 64, G + 1 + (i % 4), 1 + (i % 3 === 0 ? 1 : 0), 1, tone(PRISM, 0.8))
    } else {
      crystals(p, CX + 15, G + 2, 20, PRISM, 4, 4)
      crystals(p, CX - 4, G + 3, 34, PRISM, 7, 6)
      crystals(p, CX - 22, G + 3, 13, SALT, 3, 4)
      p.life.push(motion('glow', CX - 2, G - 16, 58, 44, '#ffc8e4', { s: 5 }))
    }
    dress(p, CX, 37, s, 5, false)
  },
  // ------------------------------------------------------------ charco de lluvia
  puddle: (p, _used, biome, phase) => {
    const s = SOIL[biome]
    const sky = { dawn: ramp('#f0b8c8', 0.8, '#6a4a8a'), day: ramp('#9ed4f0', 0.9, '#3a6aa8'), dusk: ramp('#c884c8', 0.9, '#3a2068'), night: ramp('#3a589a', 1, '#101c44') }[phase]
    p.begin()
    pool(p, CX, G + 6, 27, 3.6, 5, (x, y, d) => {
      if (d < 0.14) return tone(s.earth, y > G + 6 ? 0.35 : -0.75)
      return tone(sky, 0.15 + (p.fbm(x * 0.5, y * 3, 8, 3) - 0.5) * 1.6 + (d < 0.24 ? -0.5 : 0))
    })
    p.end({ ink: 0, shadow: 0 })
    p.life.push(motion('glint', CX - 21, G + 5, 42, 3, '#ffffff', { s: 3 }))
  },
}

export interface SpotImage {
  readonly img: HTMLCanvasElement
  readonly life: readonly ReturnType<typeof motion>[]
}

/** Lo que no se tiñe de noche (el magma y el ámbar alumbran) se consigue dejando el tinte a medias. */
const GRADE_K: Partial<Record<TerrainKind, number>> = { fissure: 0.45, amber: 0.7, coral: 0.55, salt: 0.75, puddle: 0.3 }

/** `alt`: segunda pose de lo que se asoma (pollo del nido, capullo a medio abrir). */
export function spotArt(kind: TerrainKind, used: boolean, biome: BiomeId, phase: DayPhase, alt: boolean): SpotImage {
  const p = new Painter(SPOT_W, GAME_HEIGHT)
  PAINT[kind](p, used, biome, phase, alt)
  gradePhase(p, phase, GRADE_K[kind] ?? 0.85)
  return { img: p.canvas(), life: p.life }
}

/** Columna del géiser en erupción (tres fotogramas): cabeza de espuma arriba y chorro que se estrecha al pie. */
export const JET_W = 46
export const JET_H = 96
export function jetArt(k: number, phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(JET_W, JET_H)
  const W = ramp('#cfeaf6', 0.9, '#5a94c8', '#ffffff')
  p.area(0, 0, JET_W, JET_H, (x, y) => {
    const t = y / JET_H
    const dx = x - JET_W / 2
    const head = t < 0.34
    const half = (head ? 7 + Math.sin((t / 0.34) * Math.PI) * 10 : 8.5 - t * 4.4) * (0.72 + p.noise(x, y + k * 23, 6, 3) * 0.55)
    if (Math.abs(dx) > half) return null
    const n = p.noise(x * 1.4, y * 0.5 + k * 17, 5, 7)
    // Los bordes se deshacen en gotas.
    if (Math.abs(dx) > half - 2.5 && n < 0.45) return null
    return tone(W, 0.45 - (dx / half) * 0.55 + (n - 0.5) * 1.5 + (head ? 0.2 : 0))
  })
  gradePhase(p, phase, 0.8)
  return p.canvas()
}
