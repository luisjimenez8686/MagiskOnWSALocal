import { ANIM_ROWS, type AnimName } from '../../game/graphics/SpriteAnimator'
import { DEFAULT_FRAMES, type FrameCounts, type SpriteKey } from './manifest'
import { createCanvas, ctx2d, drawMap, line, px, trimBottom, type Ctx2D, type Palette } from './pixelArt'

/**
 * Respaldo pixel art: genera en memoria spritesheets reales (5 filas: idle, walk, attack, hit, death)
 * cuando no hay PNG en public/assets/sprites/. Resolución nativa 16x16 (jefes 24x24); el renderer
 * los escala x3 sin suavizado.
 */

interface Transform {
  dx: number
  dy: number
  sx: number
  sy: number
  alpha: number
}

const T = (dx = 0, dy = 0, sx = 1, sy = 1, alpha = 1): Transform => ({ dx, dy, sx, sy, alpha })

type Pose = (ctx: Ctx2D) => void
type FrameFn = (anim: AnimName, i: number) => { pose: Pose; t: Transform }

export interface GeneratedSheet {
  canvas: HTMLCanvasElement
  frameWidth: number
  frameHeight: number
  frames: FrameCounts
}

function buildSheet(fw: number, fh: number, frames: FrameCounts, frameFn: FrameFn): GeneratedSheet {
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

const OUTLINE = '#1a1c2c'
const SKIN = '#f4c39b'

// ---------------------------------------------------------------- Humanoides (héroes y goblin)

/** Torso 16 px de ancho, filas 0–11. Letras de paleta: H/h casco/capucha, C capa, T/t túnica, y cinturón. */
const HUMAN_BODY = [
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

const HOOD_HEAD = [
  '................',
  '......kkkk......',
  '.....kHHHHk.....',
  '....kHHHHHHk....',
  '....kHhsswk.....',
  '.....khsskk.....',
]

const WIZARD_HEAD = [
  '.......kk.......',
  '......kHHk......',
  '.....kHHyHk.....',
  '...kkkHHHHkkk...',
  '.....kssswk.....',
  '.....khhhkk.....',
]

/** Piernas (filas 12–14) para caminar: quieto, paso A, quieto, paso B. */
const LEGS = {
  stand: ['.....kLk.kLk....', '.....kLk.kLk....', '.....kkk.kkk....'],
  stepA: ['....kLk...kLk...', '...kLk.....kLk..', '...kkk.....kkk..'],
  stepB: ['......kLkLk.....', '......kLLk......', '......kkkk......'],
} as const

type LegPose = keyof typeof LEGS

interface HumanoidSpec {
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

function humanoidSheet(spec: HumanoidSpec): GeneratedSheet {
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
function sword(blade: string, hilt: string): HumanoidSpec['weapon'] {
  const angles = [-2.0, -1.0, -0.05, 0.45] // grados en radianes: atrás → arriba → adelante → abajo
  return (ctx, phase, oy) => {
    const hx = 11
    const hy = 8 + oy
    const a = phase < 0 ? -1.15 : (angles[phase] ?? -1.15)
    const len = 7
    line(ctx, hx + Math.cos(a), hy + Math.sin(a), hx + Math.cos(a) * len, hy + Math.sin(a) * len, blade)
    px(ctx, hx, hy, hilt)
  }
}

const WARRIOR: HumanoidSpec = {
  palette: {
    k: OUTLINE, s: SKIN, w: '#ffffff',
    H: '#e2e8f0', h: '#94a3b8', C: '#b91c1c', T: '#2563eb', t: '#1e3a8a', y: '#facc15', L: '#334155',
  },
  // Escudo en el brazo trasero.
  extra: (ctx, oy) =>
    drawMap(ctx, ['kkkk', 'kmmk', 'kmyk', 'kmmk', '.kk.'], { k: OUTLINE, m: '#94a3b8', y: '#facc15' }, 2, 6 + oy),
  weapon: sword('#e2e8f0', '#a16207'),
}

const ARCHER: HumanoidSpec = {
  palette: {
    k: OUTLINE, s: SKIN, w: '#ffffff',
    H: '#15803d', h: '#14532d', C: '#166534', T: '#92400e', t: '#78350f', y: '#fbbf24', L: '#3f2a14',
  },
  head: HOOD_HEAD,
  weapon: (ctx, phase, oy) => {
    const wood = '#a16207'
    const str = '#e5e7eb'
    // Arco (curva vertical delante del cuerpo).
    const arc: Array<[number, number]> = [[12, 4], [13, 5], [14, 6], [14, 7], [14, 8], [14, 9], [13, 10], [12, 11]]
    for (const [x, y] of arc) px(ctx, x, y + oy, wood)
    // Cuerda: tensa hacia atrás en los frames 0–1, suelta en 2.
    const pull = phase === 0 ? 2 : phase === 1 ? 3 : 0
    line(ctx, 12, 4 + oy, 12 - pull, 7.5 + oy, str)
    line(ctx, 12 - pull, 7.5 + oy, 12, 11 + oy, str)
    if (phase === 0 || phase === 1) line(ctx, 12 - pull, 7 + oy, 15, 7 + oy, '#d6d3d1') // flecha cargada
  },
}

const MAGE: HumanoidSpec = {
  palette: {
    k: OUTLINE, s: SKIN, w: '#ffffff',
    H: '#1d4ed8', h: '#e5e7eb', C: '#1e3a8a', T: '#3b82f6', t: '#1e40af', y: '#fde047', L: '#1e293b',
  },
  head: WIZARD_HEAD,
  weapon: (ctx, phase, oy) => {
    // Báculo: se inclina hacia delante al lanzar.
    const tilt = phase === 1 || phase === 2 ? 2 : phase === 0 ? -1 : 0
    line(ctx, 12, 14, 12 + tilt, 3 + oy, '#92400e')
    const ox = 12 + tilt
    const oyOrb = 2 + oy
    px(ctx, ox, oyOrb, phase >= 1 && phase <= 2 ? '#fff7ed' : '#fb923c')
    px(ctx, ox + 1, oyOrb, '#f97316')
    px(ctx, ox, oyOrb - 1, '#f97316')
    if (phase === 1 || phase === 2) {
      px(ctx, ox + 1, oyOrb - 1, '#fde047')
      px(ctx, ox - 1, oyOrb, '#fde047')
      px(ctx, ox + 2, oyOrb, '#fde047')
    }
  },
}

const GOBLIN_BODY = [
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

const GOBLIN: HumanoidSpec = {
  palette: { k: OUTLINE, R: '#ef4444', w: '#ffffff', e: OUTLINE, b: '#7c4a1e', L: '#991b1b' },
  body: GOBLIN_BODY,
  weapon: (ctx, phase, oy) => {
    // Daga corta.
    const angles = [-1.6, -0.8, 0, 0.5]
    const a = phase < 0 ? -0.6 : (angles[phase] ?? -0.6)
    const hx = 11
    const hy = 10 + oy
    line(ctx, hx + Math.cos(a), hy + Math.sin(a), hx + Math.cos(a) * 4, hy + Math.sin(a) * 4, '#d1d5db')
    px(ctx, hx, hy, '#78350f')
  },
}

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

const SLIME_MAP = trimBottom([
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '................',
  '......kkkk......',
  '....kkggggkk....',
  '...kgggGGgggk...',
  '..kggGggggwkgk..',
  '..kgggggggwkgk..',
  '..kggggggggggk..',
  '..kggggggggggk..',
  '...kkkkkkkkkk...',
])

const BOSS_MAP = trimBottom([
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

const POMODORO_MAP = trimBottom([
  '........................',
  '..........kk............',
  '.......kk.kGk.kk........',
  '......kGGkGGGkGGk.......',
  '.......kGGGGGGGk........',
  '.....kkkkGGGGkkkkk......',
  '...kkYYYYkkkkYYYYYkk....',
  '..kYYYYYYYYYYYYYYYYYk...',
  '.kYYyyYYYYYYYYYYYYYYYk..',
  '.kYyyYYYYYkkYYYYkkYYYk..',
  '.kYyYYYYYYYkwkYYkwkYYk..',
  '.kYYYYYYYYYYkkYYYkkYYk..',
  '.kYYYYYYYYYYYYYYYYYYYk..',
  '.kYYYYYYYYYkkkkkkkYYYk..',
  '.kYYYYYYYYYkwkkwkkYYYk..',
  '.kYYYYYYYYYYYYYYYYYYYk..',
  '..kYYYYYYYYYYYYYYYYYk...',
  '..kOYYYYYYYYYYYYYYYOk...',
  '...kOOYYYYYYYYYYYOOk....',
  '....kkOOOOOOOOOOOkk.....',
  '......kkkkkkkkkkk.......',
])

const GHOST_MAP = trimBottom([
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

const BAT_MAP = trimBottom([
  '................',
  '................',
  '................',
  '......k..k......',
  '.....kpkkpk.....',
  'kk...kppppk...kk',
  'kPk.kpprrppk.kPk',
  'kPPkkppppppkkPPk',
  'kPPPPkppppkPPPPk',
  '.kPPPPkkkkPPPPk.',
  '..kPkPk..kPkPk..',
  '...k.k....k.k...',
])

const WOLF_MAP = trimBottom([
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

function mapPose(map: readonly string[], palette: Palette, size: number): Pose {
  return (ctx) => drawMap(ctx, map, palette, 0, size - map.length)
}

/** Criatura animada solo con squash/stretch, saltitos y embestidas. */
function creatureSheet(size: number, pose: Pose, hop: number): GeneratedSheet {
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

export function generateProceduralSheet(key: SpriteKey): GeneratedSheet {
  switch (key) {
    case 'hero_warrior':
      return humanoidSheet(WARRIOR)
    case 'hero_archer':
      return humanoidSheet(ARCHER)
    case 'hero_mage':
      return humanoidSheet(MAGE)
    case 'goblin':
      return humanoidSheet(GOBLIN)
    case 'treasure_goblin':
      return humanoidSheet(TREASURE_GOBLIN)
    case 'merchant':
      return humanoidSheet(MERCHANT)
    case 'slime':
      return creatureSheet(16, mapPose(SLIME_MAP, { k: OUTLINE, g: '#4ade80', G: '#bbf7d0', w: '#ffffff' }, 16), 2)
    case 'boss':
      return creatureSheet(
        24,
        mapPose(BOSS_MAP, { k: OUTLINE, P: '#a855f7', p: '#6b21a8', w: '#f5f5f4', y: '#fde047' }, 24),
        1,
      )
    case 'ghost':
      return creatureSheet(16, mapPose(GHOST_MAP, { k: '#312e81', w: '#e0e7ff' }, 16), 3)
    case 'bat':
      return creatureSheet(16, mapPose(BAT_MAP, { k: OUTLINE, p: '#4c1d95', P: '#6d28d9', r: '#f87171' }, 16), 3)
    case 'chat_boss':
      return creatureSheet(
        24,
        mapPose(BOSS_MAP, { k: OUTLINE, P: '#9146ff', p: '#5b21b6', w: '#f5f5f4', y: '#ffffff' }, 24),
        1,
      )
    case 'pet_wolf':
      return creatureSheet(16, mapPose(WOLF_MAP, { k: OUTLINE, g: '#9ca3af', G: '#e5e7eb', w: '#ffffff', l: '#f87171' }, 16), 2)
    case 'pet_cat':
      return creatureSheet(16, mapPose(CAT_MAP, { k: '#0b0b12', b: '#27272a', y: '#facc15' }, 16), 2)
    case 'pet_fairy':
      return creatureSheet(16, mapPose(FAIRY_MAP, { k: '#7c3aed', w: '#e0f2fe', s: SKIN, p: '#f472b6', y: '#fde047' }, 16), 2)
    case 'pet_dragon':
      return creatureSheet(16, mapPose(DRAGON_MAP, { k: OUTLINE, R: '#dc2626', W: '#fca5a5', w: '#ffffff', y: '#fde047' }, 16), 1)
    case 'pomodoro_boss':
      return creatureSheet(
        24,
        mapPose(POMODORO_MAP, { k: OUTLINE, G: '#22c55e', Y: '#facc15', y: '#fff3a0', O: '#d97706', w: '#ffffff' }, 24),
        1,
      )
  }
}
