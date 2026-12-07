import { ANIM_ROWS, type AnimName } from '../../game/graphics/SpriteAnimator'
import { DEFAULT_FRAMES, type FrameCounts, type SpriteKey } from '../../game/graphics/SpriteManifest'
import { createCanvas, ctx2d, drawMap, line, px, trimBottom, type Ctx2D, type Palette } from './pixelArt'

/**
 * Respaldo pixel art: genera en memoria spritesheets reales (5 filas: idle, walk, attack, hit, death)
 * cuando no hay PNG en public/assets/sprites/. Resolución nativa 16x16 (jefes 24x24); el renderer
 * los escala x3 sin suavizado.
 */

export interface Transform {
  dx: number
  dy: number
  sx: number
  sy: number
  alpha: number
}

export const T = (dx = 0, dy = 0, sx = 1, sy = 1, alpha = 1): Transform => ({ dx, dy, sx, sy, alpha })

export type Pose = (ctx: Ctx2D) => void
export type FrameFn = (anim: AnimName, i: number) => { pose: Pose; t: Transform }

export interface GeneratedSheet {
  canvas: HTMLCanvasElement
  frameWidth: number
  frameHeight: number
  frames: FrameCounts
}

export function buildSheet(fw: number, fh: number, frames: FrameCounts, frameFn: FrameFn): GeneratedSheet {
  const cols = Math.max(...ANIM_ROWS.map((a) => frames[a]))
  const sheet = createCanvas(fw * cols, fh * ANIM_ROWS.length)
  const ctx = ctx2d(sheet)
  const cell = createCanvas(fw, fh)
  const cctx = ctx2d(cell)
  ANIM_ROWS.forEach((anim, row) => {
    for (let i = 0; i < frames[anim]; i++) {
      const { pose, t } = frameFn(anim, i)
      cctx.clearRect(0, 0, fw, fh)
      pose(cctx)
      const w = Math.max(1, Math.round(fw * t.sx))
      const h = Math.max(1, Math.round(fh * t.sy))
      const cx = i * fw
      const cy = row * fh
      ctx.save()
      ctx.beginPath()
      ctx.rect(cx, cy, fw, fh)
      ctx.clip()
      ctx.globalAlpha = t.alpha
      ctx.drawImage(cell, cx + Math.round((fw - w) / 2) + t.dx, cy + fh - h + t.dy, w, h)
      ctx.restore()
    }
  })
  return { canvas: sheet, frameWidth: fw, frameHeight: fh, frames }
}

// ---------------------------------------------------------------- Paletas

export const OUTLINE = '#1a1c2c'
export const SKIN = '#f4c39b'

// ---------------------------------------------------------------- Humanoides (héroes y goblin)

/** Torso 16 px de ancho, filas 0–11. Letras de paleta: H/h casco/capucha, C capa, T/t túnica, y cinturón. */
export const HUMAN_BODY = [
  '................',
  '......kkkk......',
  '.....kHHHHk.....',
  '.....kHhhHk.....',
  '.....khsswk.....',
  '.....khsskk.....',
  '...CCkkkkkk.....',
  '..CCkTTTTTTk....',
  '..CCkTTyyTTk....',
  '..CCkTTTTTTk....',
  '...CktttttTk....',
  '....kkkkkkkk....',
]

export const HOOD_HEAD = [
  '................',
  '......kkkk......',
  '.....kHHHHk.....',
  '....kHHHHHHk....',
  '....kHhsswk.....',
  '.....khsskk.....',
]

export const WIZARD_HEAD = [
  '.......kk.......',
  '......kHHk......',
  '.....kHHyHk.....',
  '...kkkHHHHkkk...',
  '.....kssswk.....',
  '.....khhhkk.....',
]

/** Piernas (filas 12–14) para caminar: quieto, paso A, quieto, paso B. */
export const LEGS = {
  stand: ['.....kLk.kLk....', '.....kLk.kLk....', '.....kkk.kkk....'],
  stepA: ['....kLk...kLk...', '...kLk.....kLk..', '...kkk.....kkk..'],
  stepB: ['......kLkLk.....', '......kLLk......', '......kkkk......'],
} as const

type LegPose = keyof typeof LEGS

export interface HumanoidSpec {
  palette: Palette
  head?: readonly string[]
  /** Dibuja el arma/escudo. `phase`: -1 reposo, 0..3 frames de ataque. */
  weapon: (ctx: Ctx2D, phase: number, oy: number) => void
  extra?: (ctx: Ctx2D, oy: number) => void
  body?: readonly string[]
}

function humanoidPose(spec: HumanoidSpec, legs: LegPose, weaponPhase: number, bob: number): Pose {
  return (ctx) => {
    const oy = 1 + bob
    const body = [...(spec.body ?? HUMAN_BODY)]
    if (spec.head) spec.head.forEach((row, i) => (body[i] = row))
    drawMap(ctx, body, spec.palette, 0, oy)
    drawMap(ctx, LEGS[legs], spec.palette, 0, 12 + 1) // las piernas no hacen "bob"
    spec.extra?.(ctx, oy)
    spec.weapon(ctx, weaponPhase, oy)
  }
}

export function humanoidSheet(spec: HumanoidSpec): GeneratedSheet {
  const walkLegs: LegPose[] = ['stand', 'stepA', 'stand', 'stepB']
  return buildSheet(16, 16, DEFAULT_FRAMES, (anim, i) => {
    switch (anim) {
      case 'idle':
        return { pose: humanoidPose(spec, 'stand', -1, i % 2 === 1 ? 1 : 0), t: T() }
      case 'walk':
        return { pose: humanoidPose(spec, walkLegs[i] ?? 'stand', -1, i % 2 === 1 ? 0 : 1), t: T() }
      case 'attack':
        return { pose: humanoidPose(spec, i === 2 ? 'stepA' : 'stand', i, 0), t: T(i === 2 ? 1 : 0) }
      case 'hit':
        return { pose: humanoidPose(spec, 'stand', -1, 0), t: T(i === 0 ? -1 : 0) }
      case 'death': {
        const sy = [0.85, 0.6, 0.42, 0.3][i] ?? 0.3
        return { pose: humanoidPose(spec, 'stand', -1, 0), t: T(-i, 0, 1 + i * 0.08, sy, 1 - i * 0.1) }
      }
    }
  })
}

/** Espada: línea desde la mano según el ángulo de cada frame de ataque. */
export function sword(blade: string, hilt: string, len = 7): HumanoidSpec['weapon'] {
  const angles = [-2.0, -1.0, -0.05, 0.45] // grados en radianes: atrás → arriba → adelante → abajo
  return (ctx, phase, oy) => {
    const hx = 11
    const hy = 8 + oy
    const a = phase < 0 ? -1.15 : (angles[phase] ?? -1.15)
    line(ctx, hx + Math.cos(a), hy + Math.sin(a), hx + Math.cos(a) * len, hy + Math.sin(a) * len, blade)
    px(ctx, hx, hy, hilt)
  }
}

const WARRIOR: HumanoidSpec = {
  // Paladín: armadura de placas plateada, penacho rojo, escudo y espada ancha.
  palette: {
    k: OUTLINE, s: SKIN, w: '#ffffff',
    H: '#e2e8f0', h: '#94a3b8', C: '#b91c1c', T: '#cbd5e1', t: '#94a3b8', y: '#facc15', L: '#64748b',
  },
  extra: (ctx, oy) => {
    // Penacho rojo sobre el yelmo.
    drawMap(ctx, ['...rr', '..rrr', '.rr..'], { r: '#dc2626' }, 5, oy - 2)
    // Hombreras doradas y cinturón con hebilla: silueta de caballero sagrado.
    drawMap(ctx, ['kyyk', 'kyyk'], { k: OUTLINE, y: '#facc15' }, 9, 6 + oy)
    drawMap(ctx, ['kyyk'], { k: OUTLINE, y: '#ca8a04' }, 5, 6 + oy)
    // Escudo con cruz dorada en el brazo trasero.
    drawMap(ctx, ['kkkkk', 'kmymk', 'kyyyk', 'kmymk', '.kmk.', '..k..'], { k: OUTLINE, m: '#b91c1c', y: '#facc15' }, 1, 6 + oy)
  },
  weapon: sword('#f1f5f9', '#a16207', 8),
}

const ARCHER: HumanoidSpec = {
  palette: {
    k: OUTLINE, s: SKIN, w: '#ffffff',
    H: '#15803d', h: '#14532d', C: '#78350f', T: '#3f6212', t: '#365314', y: '#a16207', L: '#3f2a14',
  },
  head: HOOD_HEAD,
  extra: (ctx, oy) => {
    // Carcaj a la espalda con plumas rojas y blancas.
    drawMap(ctx, ['.wr', 'rwr', 'kbk', 'kbk', 'kbk', 'kbk', '.k.'], { k: OUTLINE, b: '#78350f', r: '#dc2626', w: '#ffffff' }, 2, 4 + oy)
    // Bufanda verde clara al viento y brazales de cuero.
    drawMap(ctx, ['ggg', '.gg'], { g: '#4ade80' }, 3, 5 + oy)
    px(ctx, 11, 9 + oy, '#a16207')
  },
  weapon: (ctx, phase, oy) => {
    const wood = '#a16207'
    const str = '#e5e7eb'
    // Arco (curva vertical delante del cuerpo).
    // Arco largo: más alto que el héroe.
    const arc: Array<[number, number]> = [[12, 1], [13, 2], [14, 3], [14, 4], [15, 5], [15, 6], [15, 7], [15, 8], [15, 9], [14, 10], [14, 11], [13, 12], [12, 13]]
    for (const [x, y] of arc) px(ctx, x, y + oy, wood)
    // Cuerda: tensa hacia atrás en los frames 0–1, suelta en 2.
    const pull = phase === 0 ? 2 : phase === 1 ? 3 : 0
    line(ctx, 12, 1 + oy, 12 - pull, 7 + oy, str)
    line(ctx, 12 - pull, 7 + oy, 12, 13 + oy, str)
    if (phase === 0 || phase === 1) {
      line(ctx, 12 - pull, 7 + oy, 15, 7 + oy, '#d6d3d1') // flecha cargada
      px(ctx, 11 - pull, 6 + oy, '#ffffff') // pluma blanca
    }
  },
}

const MAGE: HumanoidSpec = {
  palette: {
    k: OUTLINE, s: SKIN, w: '#ffffff',
    H: '#1e3a8a', h: '#e5e7eb', C: '#172554', T: '#1d4ed8', t: '#facc15', y: '#facc15', L: '#1e293b',
  },
  head: WIZARD_HEAD,
  extra: (ctx, oy) => {
    // Estrellas doradas en el sombrero y túnica larga hasta el suelo (sin piernas a la vista).
    px(ctx, 7, 1 + oy, '#fde047')
    px(ctx, 9, 3 + oy, '#fde047')
    drawMap(ctx, ['....kTTTTTTk....', '...kTTtTTtTTk...', '...kkkkkkkkkk...'], { k: OUTLINE, T: '#1d4ed8', t: '#facc15' }, 0, 13)
    // Barba blanca.
    drawMap(ctx, ['.ww.', '.ww.'], { w: '#f1f5f9' }, 6, 6 + oy)
  },
  weapon: (ctx, phase, oy) => {
    // Báculo: se inclina hacia delante al lanzar.
    const tilt = phase === 1 || phase === 2 ? 2 : phase === 0 ? -1 : 0
    line(ctx, 12, 14, 12 + tilt, 3 + oy, '#92400e')
    const ox = 12 + tilt
    const oyOrb = 2 + oy
    // Cristal arcano en la punta del báculo.
    px(ctx, ox, oyOrb - 1, '#a5f3fc')
    px(ctx, ox, oyOrb, phase >= 1 && phase <= 2 ? '#ffffff' : '#22d3ee')
    px(ctx, ox + 1, oyOrb, '#0891b2')
    px(ctx, ox - 1, oyOrb, '#0891b2')
    px(ctx, ox, oyOrb + 1, '#0e7490')
    if (phase === 1 || phase === 2) {
      px(ctx, ox + 1, oyOrb - 2, '#e0e7ff')
      px(ctx, ox - 2, oyOrb, '#c4b5fd')
      px(ctx, ox + 2, oyOrb, '#c4b5fd')
    }
  },
}

export const GOBLIN_BODY = [
  '................',
  '................',
  '......kkkk......',
  '.....kRRRRk.....',
  '...kkRRRwek.....',
  '..kRkRRRRRRk....',
  '.....kRRwwk.....',
  '......kkkk......',
  '.....kbbbbk.....',
  '....kRbbbbRk....',
  '....kRbbbbRk....',
  '.....kbbbbk.....',
]

const TREASURE_GOBLIN: HumanoidSpec = {
  palette: { k: OUTLINE, R: '#84cc16', w: '#ffffff', e: OUTLINE, b: '#a16207', L: '#3f6212' },
  body: GOBLIN_BODY,
  // Bolsa de oro a la espalda.
  extra: (ctx, oy) =>
    drawMap(
      ctx,
      ['..kk..', '.kyyk.', 'kyYyyk', 'kyyyYk', 'kyyyyk', '.kkkk.'],
      { k: OUTLINE, y: '#facc15', Y: '#fff7ae' },
      0,
      5 + oy,
    ),
  weapon: () => undefined,
}

const MERCHANT: HumanoidSpec = {
  palette: {
    k: OUTLINE, s: SKIN, w: '#ffffff',
    H: '#7c3aed', h: '#4c1d95', C: '#92400e', T: '#6d28d9', t: '#4c1d95', y: '#facc15', L: '#3b0764',
  },
  head: HOOD_HEAD,
  // Mochila enorme llena de mercancía.
  extra: (ctx, oy) =>
    drawMap(
      ctx,
      ['.kkkk.', 'kbbbbk', 'kbyybk', 'kbbbbk', 'kbbbbk', 'kbbbbk', '.kkkk.'],
      { k: OUTLINE, b: '#92400e', y: '#facc15' },
      0,
      5 + oy,
    ),
  // Bastón de viaje.
  weapon: (ctx, _phase, oy) => line(ctx, 12, 14, 12, 4 + oy, '#a16207'),
}

// ---------------------------------------------------------------- Criaturas por transformación

export const BOSS_MAP = trimBottom([
  '........................',
  '....k..............k....',
  '...kwk............kwk...',
  '...kwk..kkkkkkkk..kwk...',
  '....kwkkPPPPPPPPkkwk....',
  '.....kPPPPPPPPPPPPk.....',
  '....kPPPPPPPPPPyykPk....',
  '....kPPPPPPPPPPkkPPk....',
  '....kPPPPPPPPPPPPPPk....',
  '....kPPPPPPPPkwkwkPk....',
  '.....kPPPPPPPPPPPPk.....',
  '...kkkkpppppppppkkkk....',
  '..kPPkpppppppppppkPPk...',
  '..kPPkppppPPppppkkPPk...',
  '..kPPkpppppppppppkPPk...',
  '...kkkpppppppppppkkk....',
  '.....kpppppppppppk......',
  '.....kkkkkkkkkkkkk......',
  '......kpppk.kpppk.......',
  '......kpppk.kpppk.......',
  '.....kkkkkk.kkkkkk......',
])

export const GHOST_MAP = trimBottom([
  '................',
  '................',
  '......kkkk......',
  '....kkwwwwkk....',
  '...kwwwwwwwwk...',
  '...kwwkwwkwwk...',
  '..kwwwkwwkwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwkkwwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwwwwwwwwwk..',
  '..kwwkwwwkwwwk..',
  '..kwk.kwk.kwk...',
  '...k...k...k....',
])

export const WOLF_MAP = trimBottom([
  '................',
  '................',
  '................',
  '................',
  '................',
  '..........k.k...',
  '.........kgkgk..',
  '.........kggggk.',
  '.k......kgggwgkk',
  'kgk....kgggggggk',
  '.kgkkkkggggglgk.',
  '..kgggggggggkk..',
  '..kgggggggggk...',
  '..kgGGGGGGggk...',
  '..kgk.kgk.kgk...',
  '..kkk.kkk.kkk...',
])

const CAT_MAP = trimBottom([
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '..........k..k..',
  '.........kbkkbk.',
  '.k.......kbbbbk.',
  'kbk......kybybk.',
  '.kbk.....kbbbbk.',
  '..kbkkkkkkbbbk..',
  '..kbbbbbbbbbk...',
  '..kbbbbbbbbbk...',
  '..kbk.kbk.kbk...',
  '..kkk.kkk.kkk...',
])

const FAIRY_MAP = trimBottom([
  '................',
  '................',
  '................',
  '................',
  '.kk.......kk....',
  'kwwk.kkk.kwwk...',
  'kwwwkkssskwwwk..',
  '.kwwwkswskwwk...',
  '..kwwkssskwk....',
  '...kkkpppkk.....',
  '....kpppppk.....',
  '.....kpppk......',
  '......kyk.......',
  '.......k........',
])

const DRAGON_MAP = trimBottom([
  '................',
  '................',
  '................',
  '................',
  '....kk..........',
  '...kWWk...kkk...',
  '..kWWWWk.kRRRk..',
  '..kWWWWWkRRRwRk.',
  '...kWWWkRRRRRRRk',
  '.....kkRRRRRkkk.',
  '.k..kRRRRRRRk...',
  'kRk.kRRyyyRRk...',
  '.kRkkRRyyyRRk...',
  '..kRRRRRRRRk....',
  '...kkRk.kRk.....',
  '.....kk..kk.....',
])

export function mapPose(map: readonly string[], palette: Palette, size: number): Pose {
  return (ctx) => drawMap(ctx, map, palette, 0, size - map.length)
}

/** Criatura animada solo con squash/stretch, saltitos y embestidas. */
export function creatureSheet(size: number, pose: Pose, hop: number): GeneratedSheet {
  return buildSheet(size, size, DEFAULT_FRAMES, (anim, i) => {
    switch (anim) {
      case 'idle':
        return { pose, t: T(0, 0, [1, 1.04, 1, 0.97][i] ?? 1, [1, 0.94, 1, 1.03][i] ?? 1) }
      case 'walk':
        return { pose, t: T(0, -([0, hop, hop * 1.5, hop][i] ?? 0), [1.06, 0.96, 0.94, 0.98][i] ?? 1, [0.92, 1.05, 1.08, 1][i] ?? 1) }
      case 'attack':
        return { pose, t: T([-1, 2, 3, 1][i] ?? 0, 0, [0.95, 1.08, 1.1, 1][i] ?? 1, [1.05, 0.95, 0.92, 1][i] ?? 1) }
      case 'hit':
        return { pose, t: T(i === 0 ? -2 : -1, 0, 1.06, 0.92) }
      case 'death':
        return { pose, t: T(0, 0, 1 + i * 0.12, [0.75, 0.5, 0.3, 0.15][i] ?? 0.15, 1 - i * 0.2) }
    }
  })
}

// ---------------------------------------------------------------- API

/** Héroes, mascotas y personajes de evento. Los monstruos medievales están en MedievalSprites. */
export function generateBaseSheet(key: SpriteKey): GeneratedSheet | null {
  switch (key) {
    case 'hero_warrior':
      return humanoidSheet(WARRIOR)
    case 'hero_archer':
      return humanoidSheet(ARCHER)
    case 'hero_mage':
      return humanoidSheet(MAGE)
    case 'treasure_goblin':
      return humanoidSheet(TREASURE_GOBLIN)
    case 'merchant':
      return humanoidSheet(MERCHANT)
    case 'pet_wolf':
      return creatureSheet(16, mapPose(WOLF_MAP, { k: OUTLINE, g: '#9ca3af', G: '#e5e7eb', w: '#ffffff', l: '#f87171' }, 16), 2)
    case 'pet_cat':
      return creatureSheet(16, mapPose(CAT_MAP, { k: '#0b0b12', b: '#27272a', y: '#facc15' }, 16), 2)
    case 'pet_fairy':
      return creatureSheet(16, mapPose(FAIRY_MAP, { k: '#7c3aed', w: '#e0f2fe', s: SKIN, p: '#f472b6', y: '#fde047' }, 16), 2)
    case 'pet_dragon':
      return creatureSheet(16, mapPose(DRAGON_MAP, { k: OUTLINE, R: '#dc2626', W: '#fca5a5', w: '#ffffff', y: '#fde047' }, 16), 1)
    default:
      return null
  }
}
