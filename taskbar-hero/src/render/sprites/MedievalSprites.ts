import type { AnimName } from '../../game/graphics/SpriteAnimator'
import { DEFAULT_FRAMES, SPRITE_MANIFEST, type SpriteKey } from '../../game/graphics/SpriteManifest'
import { drawMap, line, px, type Ctx2D } from './pixelArt'
import {
  BOSS_MAP,
  buildSheet,
  creatureSheet,
  generateBaseSheet,
  GHOST_MAP,
  GOBLIN_BODY,
  HOOD_HEAD,
  HUMAN_BODY,
  humanoidSheet,
  mapPose,
  OUTLINE,
  sword,
  T,
  WOLF_MAP,
  type GeneratedSheet,
  type HumanoidSpec,
  type Transform,
} from './ProceduralSprites'

/**
 * Bestiario medieval procedural (respaldo cuando no hay PNG en assets/sprites/enemies/).
 * Todo el arte mira a la DERECHA (`defaultFacing: 'right'`); el renderer lo voltea.
 *  - Humanoides 16x16 (x3): goblins, orcos, esqueletos, cultistas, caballeros.
 *  - Grandes 24x24 (x2): trolls y gólem. Jefes 24x24 (x3).
 *  - Dragones 32x24 (x3) con aleteo y cola animados frame a frame.
 */

// ---------------------------------------------------------------- Primitivas pixel-perfect

function rect(ctx: Ctx2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

/** Rectángulo con contorno de 1 px (estilo 16-bit). */
function orect(ctx: Ctx2D, x: number, y: number, w: number, h: number, color: string): void {
  rect(ctx, x - 1, y - 1, w + 2, h + 2, OUTLINE)
  rect(ctx, x, y, w, h, color)
}

/** Triángulo relleno por scanlines (sin antialias de los paths de Canvas). */
function tri(ctx: Ctx2D, ax: number, ay: number, bx: number, by: number, cx: number, cy: number, color: string): void {
  ctx.fillStyle = color
  const minY = Math.round(Math.min(ay, by, cy))
  const maxY = Math.round(Math.max(ay, by, cy))
  const edges: Array<[number, number, number, number]> = [
    [ax, ay, bx, by],
    [bx, by, cx, cy],
    [cx, cy, ax, ay],
  ]
  for (let y = minY; y <= maxY; y++) {
    let lo = Infinity
    let hi = -Infinity
    for (const [x0, y0, x1, y1] of edges) {
      if ((y < Math.min(y0, y1) - 0.5) || (y > Math.max(y0, y1) + 0.5)) continue
      const x = y1 === y0 ? Math.min(x0, x1) : x0 + ((y - y0) / (y1 - y0)) * (x1 - x0)
      const x2 = y1 === y0 ? Math.max(x0, x1) : x
      lo = Math.min(lo, x, x2)
      hi = Math.max(hi, x, x2)
    }
    if (lo <= hi) ctx.fillRect(Math.round(lo), y, Math.max(1, Math.round(hi) - Math.round(lo) + 1), 1)
  }
}

/** Línea de 2 px de grosor (mangos de garrotes y hachas grandes). */
function thick(ctx: Ctx2D, x0: number, y0: number, x1: number, y1: number, color: string): void {
  line(ctx, x0, y0, x1, y1, color)
  line(ctx, x0 + 1, y0, x1 + 1, y1, color)
}

// ---------------------------------------------------------------- Armas de humanoides 16x16

function axe(head: string, handle: string, big = false): HumanoidSpec['weapon'] {
  const angles = [-2.1, -1.2, -0.1, 0.5]
  return (ctx, phase, oy) => {
    const hx = 11
    const hy = 8 + oy
    const a = phase < 0 ? -1.2 : (angles[phase] ?? -1.2)
    const len = big ? 8 : 6
    const ex = hx + Math.cos(a) * len
    const ey = hy + Math.sin(a) * len
    line(ctx, hx, hy, ex, ey, handle)
    // Hoja perpendicular al mango.
    const nx = -Math.sin(a)
    const ny = Math.cos(a)
    const s = big ? 3 : 2
    for (let i = -s; i <= s; i++) px(ctx, ex - Math.cos(a) + nx * i, ey - Math.sin(a) + ny * i, head)
    px(ctx, ex + nx * s, ey + ny * s, OUTLINE)
  }
}

function ritualStaff(orb: string, glow: string): HumanoidSpec['weapon'] {
  return (ctx, phase, oy) => {
    const tilt = phase === 1 || phase === 2 ? 2 : 0
    line(ctx, 12, 14, 12 + tilt, 3 + oy, '#44403c')
    px(ctx, 12 + tilt, 2 + oy, phase === 1 || phase === 2 ? '#ffffff' : orb)
    px(ctx, 11 + tilt, 2 + oy, glow)
    px(ctx, 13 + tilt, 2 + oy, glow)
    px(ctx, 12 + tilt, 1 + oy, glow)
  }
}

const ORC_BODY = [
  '................',
  '................',
  '.....kkkkk......',
  '....kGGGGGk.....',
  '....kGGGrGk.....',
  '....kGGGGGGk....',
  '....kGwGwGk.....',
  '.....kkkkk......',
  '...kkMMMMMkk....',
  '..kGkMMyMMkGk...',
  '..kGkMMMMMkGk...',
  '....kkkkkkk.....',
]

const SKELETON_BODY = [
  '................',
  '......kkkk......',
  '.....kBBBBk.....',
  '.....kBeBek.....',
  '.....kBBBBk.....',
  '......kBkBk.....',
  '.....kkkkkk.....',
  '....kBkBBkBk....',
  '....kBBkkBBk....',
  '....kBkBBkBk....',
  '.....kkBBkk.....',
  '......kBBk......',
]

const HUMANOIDS: Partial<Record<SpriteKey, HumanoidSpec>> = {
  goblin_raider: {
    palette: { k: OUTLINE, R: '#65a30d', w: '#fef08a', e: OUTLINE, b: '#78350f', L: '#3f6212' },
    body: GOBLIN_BODY,
    weapon: (ctx, phase, oy) => {
      const angles = [-1.6, -0.8, 0, 0.5]
      const a = phase < 0 ? -0.6 : (angles[phase] ?? -0.6)
      line(ctx, 11 + Math.cos(a), 10 + oy + Math.sin(a), 11 + Math.cos(a) * 4, 10 + oy + Math.sin(a) * 4, '#d1d5db')
      px(ctx, 11, 10 + oy, '#78350f')
    },
  },
  orc_warrior: {
    palette: { k: OUTLINE, G: '#4d7c0f', M: '#57534e', y: '#a16207', r: '#ef4444', w: '#ffffff', L: '#292524' },
    body: ORC_BODY,
    weapon: axe('#d6d3d1', '#78350f'),
  },
  orc_berserker: {
    palette: { k: OUTLINE, G: '#65a30d', M: '#991b1b', y: '#fbbf24', r: '#facc15', w: '#ffffff', L: '#450a0a' },
    body: ORC_BODY,
    // Pintura de guerra roja.
    extra: (ctx, oy) => {
      px(ctx, 6, 4 + oy, '#dc2626')
      px(ctx, 6, 5 + oy, '#dc2626')
    },
    weapon: axe('#e5e7eb', '#57534e', true),
  },
  skeleton_squire: {
    palette: { k: OUTLINE, B: '#e7e5e4', e: '#1a1c2c', L: '#d6d3d1' },
    body: SKELETON_BODY,
    extra: (ctx, oy) =>
      drawMap(ctx, ['.kkk.', 'kbbbk', 'kbybk', 'kbbbk', '.kkk.'], { k: OUTLINE, b: '#92400e', y: '#a8a29e' }, 2, 6 + oy),
    weapon: sword('#a8a29e', '#78350f'),
  },
  dark_cultist: {
    palette: {
      k: OUTLINE, s: '#1e1b4b', w: '#c084fc',
      H: '#4c1d95', h: '#2e1065', C: '#3b0764', T: '#581c87', t: '#3b0764', y: '#a855f7', L: '#1e1b4b',
    },
    head: HOOD_HEAD,
    weapon: ritualStaff('#d8b4fe', '#a855f7'),
  },
  undead_knight: {
    palette: {
      k: OUTLINE, s: '#111827', w: '#38bdf8',
      H: '#4b5563', h: '#1f2937', C: '#1e3a8a', T: '#4b5563', t: '#374151', y: '#7dd3fc', L: '#1f2937',
    },
    body: HUMAN_BODY,
    weapon: sword('#9ca3af', '#1f2937', 8),
  },
}

// ---------------------------------------------------------------- Voladores 16x16 (aleteo)

interface FlyerPal {
  body: string
  dark: string
  wing: string
  eye: string
  belly: string
}

/** Pose de volador con alas por triángulos. `flap` 0..3 → ángulo del ala. */
function flyerPose(pal: FlyerPal, flap: number, kind: 'bat' | 'wyvern', atk: number): (ctx: Ctx2D) => void {
  return (ctx) => {
    const tips = [[2, 2], [1, 6], [2, 11], [1, 7]] as const
    const [tx, ty] = tips[flap % 4] ?? [1, 6]
    const lunge = atk >= 1 && atk <= 2 ? 1 : 0
    // Ala trasera (más oscura).
    tri(ctx, 6, 8, 10, 8, tx + 3, ty, pal.dark)
    if (kind === 'wyvern') {
      // Cola.
      line(ctx, 5, 10, 1, 12 + (flap % 2), pal.body)
      px(ctx, 0, 12 + (flap % 2), pal.dark)
      orect(ctx, 5 + lunge, 7, 6, 4, pal.body)
      rect(ctx, 6 + lunge, 9, 4, 2, pal.belly)
      orect(ctx, 10 + lunge, 4, 3, 4, pal.body) // cuello
      orect(ctx, 11 + lunge, 3, 4, 3, pal.body) // cabeza
      px(ctx, 13 + lunge, 3, pal.eye)
      px(ctx, 11 + lunge, 2, '#fde68a') // cuerno
      rect(ctx, 6 + lunge, 11, 1, 2, pal.dark)
      rect(ctx, 9 + lunge, 11, 1, 2, pal.dark)
    } else {
      orect(ctx, 6 + lunge, 6, 5, 5, pal.body)
      rect(ctx, 7 + lunge, 9, 3, 2, pal.belly)
      px(ctx, 7 + lunge, 5, pal.dark) // orejas
      px(ctx, 10 + lunge, 5, pal.dark)
      px(ctx, 9 + lunge, 7, pal.eye)
      px(ctx, 10 + lunge, 7, pal.eye)
      px(ctx, 9 + lunge, 10, '#ffffff') // colmillo
    }
    // Ala delantera con hueso.
    tri(ctx, 7, 8, 11, 8, tx + 6, ty + 1, pal.wing)
    line(ctx, 10, 8, tx + 6, ty + 1, pal.dark)
  }
}

function flyerSheet(pal: FlyerPal, kind: 'bat' | 'wyvern'): GeneratedSheet {
  return buildSheet(16, 16, DEFAULT_FRAMES, (anim, i) => {
    const bob = [0, -1, -2, -1][i] ?? 0
    switch (anim) {
      case 'idle':
      case 'walk':
        return { pose: flyerPose(pal, i, kind, -1), t: T(0, bob) }
      case 'attack':
        return { pose: flyerPose(pal, i, kind, i), t: T([-1, 2, 3, 1][i] ?? 0, bob) }
      case 'hit':
        return { pose: flyerPose(pal, 1, kind, -1), t: T(i === 0 ? -2 : -1, 0) }
      case 'death':
        return { pose: flyerPose(pal, 2, kind, -1), t: T(0, i * 2, 1, [0.9, 0.7, 0.5, 0.3][i] ?? 0.3, 1 - i * 0.2) }
    }
  })
}

// ---------------------------------------------------------------- Grandes 24x24 (trolls, gólem, caudillo)

interface BigParams {
  /** Fase de paso 0..3. */
  walk: number
  /** Frame de ataque 0..3, -1 reposo. */
  atk: number
}

type BigDraw = (ctx: Ctx2D, p: BigParams) => void

/** Hoja grande con paso, ataque y transformaciones de golpe/muerte. */
function bigSheet(fw: number, fh: number, draw: BigDraw): GeneratedSheet {
  return buildSheet(fw, fh, DEFAULT_FRAMES, (anim: AnimName, i: number) => {
    const pose = (p: BigParams) => (ctx: Ctx2D) => draw(ctx, p)
    let t: Transform = T()
    switch (anim) {
      case 'idle':
        return { pose: pose({ walk: 0, atk: -1 }), t: T(0, 0, 1, [1, 0.98, 1, 1.02][i] ?? 1) }
      case 'walk':
        return { pose: pose({ walk: i, atk: -1 }), t: T(0, i % 2 === 1 ? -1 : 0) }
      case 'attack':
        return { pose: pose({ walk: 0, atk: i }), t: T(i === 2 ? 2 : 0) }
      case 'hit':
        return { pose: pose({ walk: 0, atk: -1 }), t: T(i === 0 ? -2 : -1) }
      case 'death':
        t = T(-i, 0, 1 + i * 0.06, [0.85, 0.62, 0.42, 0.25][i] ?? 0.25, 1 - i * 0.18)
        return { pose: pose({ walk: 0, atk: -1 }), t }
    }
  })
}

interface TrollPal {
  skin: string
  dark: string
  belly: string
  cloth: string
  eye: string
  club: string
  moss?: string
}

function drawTroll(pal: TrollPal): BigDraw {
  return (ctx, { walk, atk }) => {
    const lo = [0, 1, 0, -1][walk] ?? 0
    orect(ctx, 6 + lo, 18, 4, 5, pal.dark)
    orect(ctx, 13 - lo, 18, 4, 5, pal.dark)
    orect(ctx, 3, 10, 3, 8, pal.dark) // brazo trasero
    orect(ctx, 4, 9, 14, 10, pal.skin)
    rect(ctx, 7, 12, 8, 5, pal.belly)
    rect(ctx, 5, 17, 12, 2, pal.cloth)
    orect(ctx, 14, 4, 7, 7, pal.skin) // cabeza adelantada
    rect(ctx, 15, 5, 5, 1, pal.dark) // ceja
    px(ctx, 18, 6, pal.eye)
    px(ctx, 19, 9, '#ffffff') // colmillos
    px(ctx, 17, 9, '#ffffff')
    if (pal.moss) {
      rect(ctx, 5, 9, 4, 2, pal.moss)
      rect(ctx, 14, 4, 3, 1, pal.moss)
      px(ctx, 10, 10, pal.moss)
    }
    // Brazo delantero y garrote.
    const angles = [-2.3, -1.5, 0.1, 0.6]
    const a = atk < 0 ? -1.3 : (angles[atk] ?? -1.3)
    const hx = 17
    const hy = 13
    orect(ctx, 15, 11, 3, 5, pal.skin)
    const ex = hx + Math.cos(a) * 9
    const ey = hy + Math.sin(a) * 9
    thick(ctx, hx, hy, ex, ey, pal.club)
    orect(ctx, ex - 1, ey - 1, 3, 3, pal.club)
  }
}

function drawGolem(stone: string, dark: string, glow: string): BigDraw {
  return (ctx, { walk, atk }) => {
    const lo = [0, 1, 0, -1][walk] ?? 0
    orect(ctx, 6 + lo, 18, 5, 5, dark)
    orect(ctx, 13 - lo, 18, 5, 5, dark)
    orect(ctx, 3, 10, 4, 7, dark)
    orect(ctx, 5, 8, 14, 11, stone)
    orect(ctx, 10, 3, 7, 6, stone)
    px(ctx, 14, 5, glow)
    px(ctx, 15, 5, glow)
    // Grietas de lava/magia.
    line(ctx, 8, 10, 11, 14, glow)
    line(ctx, 11, 14, 9, 17, glow)
    line(ctx, 15, 9, 14, 12, glow)
    const reach = atk === 1 || atk === 2 ? 3 : 0
    const lift = atk === 0 ? -3 : 0
    orect(ctx, 16 + reach, 11 + lift, 5, 6, stone)
    px(ctx, 18 + reach, 13 + lift, glow)
  }
}

function drawWarlord(skin: string, armor: string, cape: string, hornColor: string): BigDraw {
  return (ctx, { walk, atk }) => {
    const lo = [0, 1, 0, -1][walk] ?? 0
    // Capa y estandarte.
    tri(ctx, 4, 8, 9, 8, 2, 21, cape)
    orect(ctx, 7 + lo, 17, 4, 6, '#292524')
    orect(ctx, 13 - lo, 17, 4, 6, '#292524')
    orect(ctx, 6, 8, 12, 10, armor)
    rect(ctx, 8, 10, 8, 1, '#a16207')
    rect(ctx, 11, 11, 2, 5, '#a16207')
    orect(ctx, 9, 2, 8, 7, skin) // cabeza
    rect(ctx, 9, 2, 8, 2, armor) // yelmo
    px(ctx, 8, 1, hornColor) // cuernos
    px(ctx, 7, 0, hornColor)
    px(ctx, 17, 1, hornColor)
    px(ctx, 18, 0, hornColor)
    px(ctx, 14, 5, '#ef4444')
    px(ctx, 15, 7, '#ffffff')
    px(ctx, 12, 7, '#ffffff')
    // Gran cuchilla.
    const angles = [-2.2, -1.3, 0, 0.55]
    const a = atk < 0 ? -1.1 : (angles[atk] ?? -1.1)
    const hx = 17
    const hy = 12
    orect(ctx, 16, 10, 3, 5, skin)
    const ex = hx + Math.cos(a) * 10
    const ey = hy + Math.sin(a) * 10
    thick(ctx, hx, hy, hx + Math.cos(a) * 4, hy + Math.sin(a) * 4, '#78350f')
    thick(ctx, hx + Math.cos(a) * 4, hy + Math.sin(a) * 4, ex, ey, '#d6d3d1')
    px(ctx, ex, ey, '#ffffff')
  }
}

// ---------------------------------------------------------------- Dragones 32x24

interface DragonPal {
  main: string
  dark: string
  belly: string
  wing: string
  horn: string
  eye: string
}

/** Dragón de perfil (mira a la derecha). Alas y cola se animan por frame. */
function drawDragon(pal: DragonPal, crown = false): BigDraw {
  return (ctx, { walk, atk }) => {
    const flap = walk
    const tips = [[12, 0], [9, 3], [8, 12], [9, 4]] as const
    const [tx, ty] = tips[flap % 4] ?? [9, 3]
    const sway = [0, 1, 2, 1][flap % 4] ?? 0
    const open = atk === 1 || atk === 2
    // Ala trasera.
    tri(ctx, 13, 11, 19, 11, tx + 3, ty + 1, pal.dark)
    // Cola ondulante.
    line(ctx, 10, 15, 6, 16 + sway, pal.main)
    line(ctx, 10, 16, 6, 17 + sway, pal.main)
    line(ctx, 6, 16 + sway, 2, 14 + sway * 2, pal.main)
    tri(ctx, 0, 12 + sway * 2, 3, 13 + sway * 2, 2, 16 + sway * 2, pal.horn)
    // Patas.
    const lo = [0, 1, 0, -1][walk] ?? 0
    orect(ctx, 11 + lo, 18, 3, 5, pal.dark)
    orect(ctx, 18 - lo, 18, 3, 5, pal.dark)
    // Cuerpo, vientre y cuello.
    orect(ctx, 9, 11, 13, 8, pal.main)
    rect(ctx, 11, 16, 9, 3, pal.belly)
    for (let x = 11; x < 20; x += 3) px(ctx, x, 17, pal.dark)
    orect(ctx, 20, 7, 4, 7, pal.main)
    rect(ctx, 21, 10, 2, 4, pal.belly)
    // Cabeza (se alza al atacar).
    const hy = open ? 3 : 4
    orect(ctx, 22, hy, 7, 5, pal.main)
    orect(ctx, 28, hy + 2, 3, 3, pal.main) // hocico
    px(ctx, 25, hy + 1, pal.eye)
    px(ctx, 23, hy - 1, pal.horn)
    px(ctx, 22, hy - 2, pal.horn)
    px(ctx, 26, hy - 1, pal.horn)
    px(ctx, 30, hy + 2, OUTLINE) // fosa nasal
    if (open) rect(ctx, 27, hy + 5, 4, 1, '#7f1d1d') // fauces abiertas
    if (crown) {
      rect(ctx, 23, hy - 2, 4, 1, '#fde047')
      px(ctx, 23, hy - 3, '#fff7cc')
      px(ctx, 25, hy - 3, '#fff7cc')
    }
    // Lomo con púas.
    for (let x = 10; x < 21; x += 3) px(ctx, x, 10, pal.horn)
    // Ala delantera con huesos.
    tri(ctx, 14, 11, 20, 11, tx + 6, ty, pal.wing)
    line(ctx, 19, 11, tx + 6, ty, pal.dark)
    line(ctx, 16, 11, tx + 5, ty + 3, pal.dark)
  }
}

// ---------------------------------------------------------------- Tabla de generación

const TROLL_CAVE: TrollPal = { skin: '#78716c', dark: '#57534e', belly: '#a8a29e', cloth: '#78350f', eye: '#fde047', club: '#78350f' }
const TROLL_FROST: TrollPal = { skin: '#bae6fd', dark: '#7dd3fc', belly: '#f0f9ff', cloth: '#475569', eye: '#1d4ed8', club: '#e0f2fe' }
const TROLL_ANCIENT: TrollPal = {
  skin: '#4d7c0f', dark: '#365314', belly: '#84cc16', cloth: '#422006', eye: '#facc15', club: '#e7e5e4', moss: '#a3e635',
}

const DRAGON_CRIMSON: DragonPal = { main: '#dc2626', dark: '#7f1d1d', belly: '#fdba74', wing: '#f87171', horn: '#fde68a', eye: '#fde047' }
const DRAGON_FROST: DragonPal = { main: '#7dd3fc', dark: '#0369a1', belly: '#f0f9ff', wing: '#bae6fd', horn: '#ffffff', eye: '#1e3a8a' }
const DRAGON_GOLDEN: DragonPal = { main: '#facc15', dark: '#a16207', belly: '#fff7cc', wing: '#fde68a', horn: '#ffffff', eye: '#dc2626' }

function medievalSheet(key: SpriteKey): GeneratedSheet | null {
  const human = HUMANOIDS[key]
  if (human) return humanoidSheet(human)
  const art = SPRITE_MANIFEST[key].procedural
  switch (key) {
    case 'wild_wolf':
      return creatureSheet(16, mapPose(WOLF_MAP, { k: OUTLINE, g: '#57534e', G: '#a8a29e', w: '#fca5a5', l: '#ef4444' }, 16), 2)
    case 'tower_wraith':
      return creatureSheet(16, mapPose(GHOST_MAP, { k: '#312e81', w: '#e0e7ff' }, 16), 3)
    case 'glacial_wraith':
      return creatureSheet(16, mapPose(GHOST_MAP, { k: '#0c4a6e', w: '#e0f2fe' }, 16), 3)
    case 'vampire_bat':
      return flyerSheet({ body: '#450a0a', dark: '#1c1917', wing: '#7f1d1d', eye: '#f87171', belly: '#991b1b' }, 'bat')
    case 'wyvern_hatchling':
      return flyerSheet({ body: '#ea580c', dark: '#7c2d12', wing: '#fdba74', eye: '#fde047', belly: '#fed7aa' }, 'wyvern')
    case 'cave_troll':
      return bigSheet(art.frameWidth, art.frameHeight, drawTroll(TROLL_CAVE))
    case 'frost_troll':
      return bigSheet(art.frameWidth, art.frameHeight, drawTroll(TROLL_FROST))
    case 'troll_ancient':
      return bigSheet(art.frameWidth, art.frameHeight, drawTroll(TROLL_ANCIENT))
    case 'obsidian_golem':
      return bigSheet(art.frameWidth, art.frameHeight, drawGolem('#27272a', '#18181b', '#f97316'))
    case 'orc_warlord':
      return bigSheet(art.frameWidth, art.frameHeight, drawWarlord('#4d7c0f', '#44403c', '#991b1b', '#e7e5e4'))
    case 'dragon_crimson':
      return bigSheet(art.frameWidth, art.frameHeight, drawDragon(DRAGON_CRIMSON))
    case 'dragon_frost':
      return bigSheet(art.frameWidth, art.frameHeight, drawDragon(DRAGON_FROST))
    case 'dragon_golden':
      return bigSheet(art.frameWidth, art.frameHeight, drawDragon(DRAGON_GOLDEN, true))
    case 'chat_boss':
      return creatureSheet(24, mapPose(BOSS_MAP, { k: OUTLINE, P: '#9146ff', p: '#5b21b6', w: '#f5f5f4', y: '#ffffff' }, 24), 1)
    default:
      return null
  }
}

/** Respaldo procedural de cualquier clave del manifiesto. */
export function generateProceduralSheet(key: SpriteKey): GeneratedSheet {
  const sheet = generateBaseSheet(key) ?? medievalSheet(key)
  if (!sheet) throw new Error(`Sin sprite procedural para ${key}`)
  return sheet
}
