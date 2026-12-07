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
    extra: (ctx, oy) => {
      drawMap(ctx, ['.kk.', 'kbbk', 'kbyk', 'kbbk', '.kk.'], { k: OUTLINE, b: '#a16207', y: '#fde047' }, 1, 7 + oy)
      px(ctx, 10, 6 + oy, '#facc15')
    },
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
    extra: (ctx, oy) => {
      drawMap(ctx, ['w.....w', 'wkkkkkw', '.kmmmk.'], { k: OUTLINE, m: '#78716c', w: '#e7e5e4' }, 4, 1 + oy)
      px(ctx, 5, 7 + oy, '#ffffff')
      px(ctx, 9, 7 + oy, '#ffffff')
      drawMap(ctx, ['.w.', 'kmk', 'kmk'], { k: OUTLINE, m: '#a8a29e', w: '#e7e5e4' }, 1, 7 + oy)
    },
    weapon: axe('#d6d3d1', '#78350f'),
  },
  orc_berserker: {
    palette: { k: OUTLINE, G: '#65a30d', M: '#991b1b', y: '#fbbf24', r: '#facc15', w: '#ffffff', L: '#450a0a' },
    body: ORC_BODY,
    // Pintura de guerra roja.
    extra: (ctx, oy) => {
      drawMap(ctx, ['.rr.', 'rrrr', '.rr.'], { r: '#dc2626' }, 6, 0 + oy)
      px(ctx, 6, 4 + oy, '#dc2626')
      px(ctx, 6, 5 + oy, '#dc2626')
      px(ctx, 9, 4 + oy, '#dc2626')
      px(ctx, 6, 10 + oy, '#f5f5f4')
      px(ctx, 8, 10 + oy, '#f5f5f4')
      px(ctx, 4, 11 + oy, '#fca5a5')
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
      H: '#7c3aed', h: '#5b21b6', C: '#4c1d95', T: '#8b5cf6', t: '#6d28d9', y: '#fbbf24', L: '#4c1d95',
    },
    head: HOOD_HEAD,
    extra: (ctx, oy) => {
      px(ctx, 6, 4 + oy, '#f87171')
      px(ctx, 8, 4 + oy, '#f87171')
      drawMap(ctx, ['ww', 'kk'], { w: '#f5f5f4', k: OUTLINE }, 7, 8 + oy)
      drawMap(ctx, ['rrrrrr'], { r: '#b91c1c' }, 5, 10 + oy)
    },
    weapon: ritualStaff('#d8b4fe', '#a855f7'),
  },
  undead_knight: {
    palette: {
      k: OUTLINE, s: '#111827', w: '#38bdf8',
      H: '#4b5563', h: '#1f2937', C: '#1e3a8a', T: '#4b5563', t: '#374151', y: '#7dd3fc', L: '#1f2937',
    },
    body: HUMAN_BODY,
    extra: (ctx, oy) => {
      drawMap(ctx, ['kkkk', 'kbkb'], { k: '#030712', b: '#38bdf8' }, 6, 3 + oy)
      drawMap(ctx, ['.pp', 'pp.'], { p: '#7f1d1d' }, 6, -1 + oy)
      ctx.clearRect(2, 9 + oy, 1, 1)
      ctx.clearRect(3, 10 + oy, 1, 2)
      px(ctx, 7, 8 + oy, '#e7e5e4')
      px(ctx, 8, 9 + oy, '#e7e5e4')
    },
    weapon: sword('#9ca3af', '#1f2937', 8),
  },
  // ---- Costa Abisal ----
  drowned_sailor: {
    palette: {
      k: OUTLINE, s: '#5eead4', w: '#fde047',
      H: '#1e3a8a', h: '#115e59', C: '#166534', T: '#e2e8f0', t: '#1e40af', y: '#78350f', L: '#334155',
    },
    body: HUMAN_BODY,
    // Algas colgando y percebes.
    extra: (ctx, oy) => {
      drawMap(ctx, ['...kkkk...', '.kkHHHHkk.', 'kyyyyyyyyk'], { k: OUTLINE, H: '#1c1917', y: '#ca8a04' }, 3, 0 + oy)
      px(ctx, 6, 8 + oy, '#15803d')
      px(ctx, 6, 9 + oy, '#15803d')
      px(ctx, 9, 10 + oy, '#a8a29e')
      px(ctx, 7, 8 + oy, '#1e40af')
    },
    weapon: sword('#94a3b8', '#a16207', 6),
  },
  tide_naga: {
    palette: {
      k: OUTLINE, s: '#2dd4bf', w: '#fde047',
      H: '#0d9488', h: '#115e59', C: '#0f766e', T: '#14b8a6', t: '#0f766e', y: '#fbbf24', L: '#0f766e',
    },
    head: HOOD_HEAD,
    extra: (ctx, oy) => {
      ctx.clearRect(2, 12, 12, 4)
      drawMap(ctx, ['....kTTTTk......', '...kTTttTTkkk...', '...kkTTTTTTTTk..'], { k: OUTLINE, T: '#14b8a6', t: '#fde047' }, 0, 13)
      drawMap(ctx, ['f.', 'ff', 'f.'], { f: '#5eead4' }, 3, 1 + oy)
    },
    weapon: trident('#fbbf24', '#78350f'),
  },
  // ---- Ciudadela Astral ----
  star_sentinel: {
    palette: {
      k: OUTLINE, s: '#1e1b4b', w: '#e0e7ff',
      H: '#fde68a', h: '#ca8a04', C: '#312e81', T: '#fef3c7', t: '#eab308', y: '#a5b4fc', L: '#a16207',
    },
    body: HUMAN_BODY,
    // Estrella grabada en el peto.
    extra: (ctx, oy) => {
      drawMap(ctx, ['.ww', 'wwW', 'wWW', 'wWk', '.Wk'], { w: '#ffffff', W: '#c7d2fe', k: OUTLINE }, 0, 4 + oy)
      drawMap(ctx, ['yyyy'], { y: '#fde047' }, 6, -1 + oy)
      px(ctx, 8, 8 + oy, '#ffffff')
      px(ctx, 7, 8 + oy, '#a5b4fc')
      px(ctx, 9, 8 + oy, '#a5b4fc')
    },
    weapon: sword('#e0e7ff', '#fde68a', 8),
  },
  void_sorcerer: {
    palette: {
      k: OUTLINE, s: '#18181b', w: '#e879f9',
      H: '#52525b', h: '#3f3f46', C: '#a21caf', T: '#71717a', t: '#52525b', y: '#e879f9', L: '#3f3f46',
    },
    head: HOOD_HEAD,
    extra: (ctx, oy) => {
      ctx.clearRect(2, 12, 12, 4)
      drawMap(ctx, ['....kVVVVVk.....', '...kVvVvVvVk....', '....V.v.V.v.....'], { k: OUTLINE, V: '#52525b', v: '#d946ef' }, 0, 12)
      px(ctx, 6, 4 + oy, '#f0abfc')
      px(ctx, 8, 4 + oy, '#f0abfc')
      px(ctx, 1, 3 + oy, '#e879f9')
      px(ctx, 2, 6 + oy, '#a21caf')
    },
    weapon: ritualStaff('#f0abfc', '#a21caf'),
  },
}

/** Tridente de la Naga: asta con tres puntas que embiste hacia delante. */
function trident(metal: string, shaft: string): HumanoidSpec['weapon'] {
  return (ctx, phase, oy) => {
    const reach = phase === 1 ? 1 : phase === 2 ? 3 : 0
    const tilt = phase === 2 ? 5 : 0
    const tx = 12 + reach
    const ty = 2 + oy + tilt
    line(ctx, 11, 13 + oy, tx, ty + 2, shaft)
    px(ctx, tx, ty, metal)
    px(ctx, tx, ty + 1, metal)
    px(ctx, tx - 1, ty + 1, metal)
    px(ctx, tx + 1, ty + 1, metal)
    px(ctx, tx - 1, ty, metal)
    px(ctx, tx + 1, ty, metal)
  }
}

/** Dibuja una pose base y encima los rasgos propios de la criatura. */
function withExtras(base: (ctx: Ctx2D) => void, extra: (ctx: Ctx2D) => void): (ctx: Ctx2D) => void {
  return (ctx) => {
    base(ctx)
    extra(ctx)
  }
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
/** Cría de wyvern de perfil: dragoncito con ala ancha que bate, cuello, cuerno y cola. */
function wyvernPose(pal: FlyerPal, flap: number, atk: number): (ctx: Ctx2D) => void {
  return (ctx) => {
    const tips = [[5, 0], [2, 3], [3, 13], [2, 3]] as const
    const [tx, ty] = tips[flap % 4] ?? [2, 3]
    const l = atk >= 1 && atk <= 2 ? 1 : 0
    // Ala trasera oscura.
    tri(ctx, 10, 8, 7, 8, Math.min(15, tx + 3), Math.max(0, ty - 1), pal.dark)
    // Cola con punta.
    line(ctx, 4, 10, 1, 12, pal.body)
    tri(ctx, 0, 11, 2, 12, 0, 14, pal.dark)
    // Cuerpo, vientre, patas.
    orect(ctx, 4 + l, 8, 7, 4, pal.body)
    rect(ctx, 5 + l, 10, 5, 2, pal.belly)
    rect(ctx, 5 + l, 12, 1, 2, pal.dark)
    rect(ctx, 9 + l, 12, 1, 2, pal.dark)
    // Cuello y cabeza con cuerno, ojo y hocico.
    orect(ctx, 10 + l, 5, 2, 4, pal.body)
    orect(ctx, 11 + l, 3, 4, 3, pal.body)
    px(ctx, 15, 4 + (l ? 0 : 1), pal.body)
    px(ctx, 12 + l, 4, '#ffffff')
    px(ctx, 13 + l, 4, OUTLINE)
    px(ctx, 11 + l, 2, pal.eye)
    px(ctx, 10 + l, 1, pal.eye)
    if (l) px(ctx, 15, 6, '#fde047') // chispa al morder
    // Ala delantera ancha con contorno y hueso.
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
      tri(ctx, 9 + dx, 8 + dy, tx + dx, ty + dy, 5 + dx, 9 + dy, OUTLINE)
    }
    tri(ctx, 9, 8, tx, ty, 5, 9, pal.wing)
    line(ctx, 9, 8, tx, ty, pal.dark)
    line(ctx, 7, 9, Math.round((tx + 5) / 2), Math.round((ty + 9) / 2), pal.dark)
  }
}

function flyerPose(pal: FlyerPal, flap: number, atk: number): (ctx: Ctx2D) => void {
  return wyvernPose(pal, flap, atk)
}

/** Murciélago de frente: alas membranosas abiertas que baten arriba/abajo, orejas, ojos y colmillos. */
function batPose(flap: number, atk: number): (ctx: Ctx2D) => void {
  const body = '#7e22ce'
  const wing = '#c026d3'
  const bone = '#3b0764'
  return (ctx) => {
    const ty = [2, 6, 11, 6][flap % 4] ?? 6
    const lunge = atk >= 1 && atk <= 2 ? 1 : 0
    for (const side of [-1, 1]) {
      const root = side < 0 ? 6 : 9
      const tip = side < 0 ? 0 : 15
      const mid = side < 0 ? 3 : 12
      // Contorno y membrana.
      tri(ctx, root, 5, tip, ty - 1, root, 11, OUTLINE)
      tri(ctx, root, 6, tip + (side < 0 ? 1 : -1), ty, root, 10, wing)
      // Festón inferior de la membrana y dedo/hueso.
      line(ctx, root, 6, tip + (side < 0 ? 1 : -1), ty, bone)
      line(ctx, mid, ty + 2, mid, ty + 3, bone)
    }
    orect(ctx, 6 + lunge, 5, 4, 6, body)
    rect(ctx, 7 + lunge, 8, 2, 2, '#e9d5ff') // pecho
    rect(ctx, 6 + lunge, 3, 1, 2, body) // orejas
    rect(ctx, 9 + lunge, 3, 1, 2, body)
    px(ctx, 6 + lunge, 2, OUTLINE)
    px(ctx, 9 + lunge, 2, OUTLINE)
    px(ctx, 7 + lunge, 6, '#fde047') // ojos
    px(ctx, 8 + lunge, 6, '#fde047')
    px(ctx, 7 + lunge, 8, '#ffffff') // colmillos
    px(ctx, 8 + lunge, 8, '#ffffff')
    rect(ctx, 7 + lunge, 11, 1, 1, OUTLINE) // patitas
    rect(ctx, 8 + lunge, 11, 1, 1, OUTLINE)
  }
}

function batSheet(): GeneratedSheet {
  return buildSheet(16, 16, DEFAULT_FRAMES, (anim, i) => {
    const bob = [0, -1, -2, -1][i] ?? 0
    switch (anim) {
      case 'idle':
      case 'walk':
        return { pose: batPose(i, -1), t: T(0, bob) }
      case 'attack':
        return { pose: batPose(i, i), t: T([-1, 2, 3, 1][i] ?? 0, bob) }
      case 'hit':
        return { pose: batPose(1, -1), t: T(i === 0 ? -2 : -1, 0) }
      case 'death':
        return { pose: batPose(2, -1), t: T(0, i * 2, 1, [0.9, 0.7, 0.5, 0.3][i] ?? 0.3, 1 - i * 0.2) }
    }
  })
}

function flyerSheet(pal: FlyerPal): GeneratedSheet {
  return buildSheet(16, 16, DEFAULT_FRAMES, (anim, i) => {
    const bob = [0, -1, -2, -1][i] ?? 0
    switch (anim) {
      case 'idle':
      case 'walk':
        return { pose: flyerPose(pal, i, -1), t: T(0, bob) }
      case 'attack':
        return { pose: flyerPose(pal, i, i), t: T([-1, 2, 3, 1][i] ?? 0, bob) }
      case 'hit':
        return { pose: flyerPose(pal, 1, -1), t: T(i === 0 ? -2 : -1, 0) }
      case 'death':
        return { pose: flyerPose(pal, 2, -1), t: T(0, i * 2, 1, [0.9, 0.7, 0.5, 0.3][i] ?? 0.3, 1 - i * 0.2) }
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
  clubDark: string
  hair: string
  /** Rasgo propio: musgo y setas, barba de hielo o pelo revuelto. */
  kind: 'cave' | 'frost' | 'ancient'
}

/** Brazo de un píxel con contorno (para que los trolls no se vean como un bloque). */
function limb(ctx: Ctx2D, x: number, y: number, w: number, h: number, color: string, shade: string): void {
  orect(ctx, x, y, w, h, color)
  rect(ctx, x, y + h - 1, w, 1, shade)
}

function drawTroll(pal: TrollPal): BigDraw {
  return (ctx, { walk, atk }) => {
    const lo = [0, 1, 0, -1][walk] ?? 0
    // Piernas separadas y bien visibles.
    limb(ctx, 7 + lo, 17, 4, 5, pal.dark, OUTLINE)
    limb(ctx, 13 - lo, 17, 4, 5, pal.skin, pal.dark)
    // Brazo trasero largo colgando.
    limb(ctx, 2, 9, 3, 10, pal.dark, OUTLINE)
    // Torso erguido y ancho: joroba en sombra y barriga clara.
    orect(ctx, 5, 8, 13, 10, pal.skin)
    rect(ctx, 5, 8, 4, 3, pal.dark)
    rect(ctx, 9, 11, 7, 5, pal.belly)
    px(ctx, 12, 14, pal.dark)
    // Taparrabos con cinturón y hebilla.
    rect(ctx, 5, 16, 13, 1, OUTLINE)
    rect(ctx, 6, 17, 11, 2, pal.cloth)
    px(ctx, 11, 16, '#e7e5e4')
    // Cabeza grande arriba-delante: oreja, ceja, ojo con pupila, narizota, boca y colmillos.
    orect(ctx, 11, 1, 8, 7, pal.skin)
    tri(ctx, 10, 3, 12, 3, 9, 0, pal.skin)
    rect(ctx, 13, 2, 6, 1, pal.dark)
    rect(ctx, 15, 3, 3, 2, '#ffffff')
    px(ctx, 17, 3, OUTLINE)
    px(ctx, 16, 4, pal.eye)
    orect(ctx, 19, 3, 2, 3, pal.skin)
    rect(ctx, 13, 6, 6, 1, OUTLINE)
    px(ctx, 13, 5, '#ffffff')
    px(ctx, 17, 5, '#ffffff')
    if (pal.kind === 'cave') {
      rect(ctx, 11, 0, 5, 1, pal.hair)
      px(ctx, 12, 1, pal.hair)
      px(ctx, 14, 1, pal.hair)
    } else if (pal.kind === 'frost') {
      // Barba y hombrera de hielo.
      drawMap(ctx, ['iiiiii', '.iiii.', '..ii..'], { i: '#f8fafc' }, 12, 7)
      tri(ctx, 5, 8, 9, 8, 6, 4, '#e0f2fe')
      line(ctx, 6, 5, 7, 8, '#7dd3fc')
    } else {
      // Musgo en la espalda y setas en la joroba.
      rect(ctx, 5, 9, 4, 1, pal.hair)
      px(ctx, 6, 11, pal.hair)
      px(ctx, 9, 12, pal.hair)
      drawMap(ctx, ['.rrr.', 'rwrwr', '..w..'], { r: '#dc2626', w: '#fef3c7' }, 4, 5)
    }
    // Brazo delantero y garrote.
    const angles = [-2.3, -1.5, 0.1, 0.6]
    const a = atk < 0 ? -1.2 : (angles[atk] ?? -1.2)
    const hx = 18
    const hy = 13
    limb(ctx, 16, 9, 3, 5, pal.skin, pal.dark)
    const ex = hx + Math.cos(a) * 8
    const ey = hy + Math.sin(a) * 8
    thick(ctx, hx, hy, ex, ey, pal.clubDark)
    orect(ctx, ex - 1, ey - 1, 4, 4, pal.club)
    px(ctx, ex, ey, pal.clubDark)
    if (pal.kind === 'cave') {
      px(ctx, ex - 2, ey, '#d6d3d1')
      px(ctx, ex + 3, ey + 1, '#d6d3d1')
    }
  }
}

function drawGolem(stone: string, dark: string, glow: string): BigDraw {
  return (ctx, { walk, atk }) => {
    const lo = [0, 1, 0, -1][walk] ?? 0
    orect(ctx, 6 + lo, 18, 5, 5, dark)
    orect(ctx, 13 - lo, 18, 5, 5, dark)
    orect(ctx, 3, 10, 4, 7, dark)
    orect(ctx, 5, 8, 14, 11, stone)
    rect(ctx, 5, 8, 14, 1, '#a1a1aa') // aristas iluminadas
    rect(ctx, 5, 8, 1, 6, '#71717a')
    orect(ctx, 3, 6, 5, 4, stone) // hombrera de roca
    rect(ctx, 3, 6, 5, 1, '#a1a1aa')
    orect(ctx, 10, 3, 7, 6, stone)
    rect(ctx, 10, 3, 7, 1, '#a1a1aa')
    rect(ctx, 11, 5, 6, 1, OUTLINE) // ceño
    rect(ctx, 13, 6, 3, 1, glow)
    px(ctx, 16, 6, '#fef08a')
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

/** Ala membranosa ancha: hombro (sx, sy), punta (tx, ty), con contorno, 3 huesos y festón. */
function dragonWing(ctx: Ctx2D, sx: number, sy: number, tx: number, ty: number, color: string, bone: string): void {
  const mx = tx - 6
  const my = ty + 7
  const bx = sx - 7
  const by = sy + 1
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    tri(ctx, sx + dx, sy + dy, tx + dx, ty + dy, bx + dx, by + dy, OUTLINE)
    tri(ctx, tx + dx, ty + dy, mx + dx, my + dy, bx + dx, by + dy, OUTLINE)
  }
  tri(ctx, sx, sy, tx, ty, bx, by, color)
  tri(ctx, tx, ty, mx, my, bx, by, color)
  line(ctx, sx, sy, tx, ty, bone)
  line(ctx, sx - 1, sy, mx, my, bone)
  line(ctx, sx - 2, sy, Math.round((tx + mx) / 2), Math.round((ty + my) / 2) + 1, bone)
}

/** Dragón de perfil (mira a la derecha): alas grandes que baten, cuello largo, cuernos y cola con punta. */
function drawDragon(pal: DragonPal, crown = false): BigDraw {
  return (ctx, { walk, atk }) => {
    const flap = walk % 4
    const tips = [[12, 0], [9, 3], [10, 12], [9, 3]] as const
    const [tx, ty] = tips[flap] ?? [9, 3]
    const sway = [0, 1, 2, 1][flap] ?? 0
    const open = atk === 1 || atk === 2
    const lo = [0, 1, 0, -1][walk] ?? 0
    // Ala trasera (oscura, asoma por encima del lomo).
    dragonWing(ctx, 20, 10, tx + 4, Math.max(0, ty - 1), pal.dark, OUTLINE)
    // Cola gruesa que se afina, con punta de flecha.
    thick(ctx, 10, 15, 5, 17 + sway, OUTLINE)
    thick(ctx, 10, 14, 5, 16 + sway, pal.main)
    line(ctx, 5, 16 + sway, 2, 13 + sway, pal.main)
    tri(ctx, 0, 11 + sway, 4, 12 + sway, 1, 15 + sway, pal.horn)
    // Patas traseras y delanteras con garras.
    orect(ctx, 10 + lo, 17, 4, 5, pal.dark)
    orect(ctx, 18 - lo, 17, 3, 5, pal.main)
    px(ctx, 14 + lo, 21, '#ffffff')
    px(ctx, 21 - lo, 21, '#ffffff')
    // Cuerpo con vientre de escamas.
    orect(ctx, 9, 10, 13, 8, pal.main)
    rect(ctx, 11, 15, 10, 3, pal.belly)
    for (let x = 12; x < 21; x += 2) px(ctx, x, 16, pal.dark)
    // Púas del lomo.
    for (let x = 10; x < 20; x += 3) tri(ctx, x, 10, x + 2, 10, x + 1, 8, pal.horn)
    // Cuello largo en S.
    orect(ctx, 19, 7, 4, 6, pal.main)
    rect(ctx, 21, 9, 2, 4, pal.belly)
    // Cabeza: frente, hocico largo, mandíbula, ojo con pupila y dos cuernos hacia atrás.
    const hy = open ? 2 : 3
    orect(ctx, 21, hy, 6, 5, pal.main)
    orect(ctx, 27, hy + 1, 4, 3, pal.main)
    rect(ctx, 22, hy + 4, 9, 1, pal.dark)
    rect(ctx, 23, hy + 1, 2, 2, '#ffffff')
    px(ctx, 24, hy + 1, pal.eye)
    px(ctx, 24, hy + 2, OUTLINE)
    px(ctx, 30, hy + 1, OUTLINE)
    tri(ctx, 21, hy, 23, hy, 19, Math.max(0, hy - 3), pal.horn)
    tri(ctx, 24, hy, 26, hy, 23, Math.max(0, hy - 3), pal.horn)
    if (open) {
      rect(ctx, 26, hy + 5, 5, 1, '#7f1d1d')
      px(ctx, 27, hy + 4, '#ffffff')
      px(ctx, 29, hy + 4, '#ffffff')
      px(ctx, 31, hy + 4, '#fb923c')
      px(ctx, 31, hy + 5, '#fde047')
    }
    if (crown) {
      rect(ctx, 22, hy - 1, 4, 1, '#fde047')
      px(ctx, 22, hy - 2, '#fff7cc')
      px(ctx, 25, hy - 2, '#fff7cc')
    }
    // Ala delantera (clara, con huesos).
    dragonWing(ctx, 18, 11, tx, ty, pal.wing, pal.dark)
  }
}

// ---------------------------------------------------------------- Costa Abisal y Ciudadela Astral

/** Cangrejo Acorazado 24x24: caparazón ancho, patas y dos pinzas que se cierran al atacar. */
function drawCrab(shell: string, dark: string, belly: string, eye: string): BigDraw {
  return (ctx, { walk, atk }) => {
    const lo = [0, 1, 0, -1][walk] ?? 0
    // Patas (3 por lado, alternan).
    for (let i = 0; i < 3; i++) {
      const lx = 5 + i * 3
      line(ctx, lx, 17, lx - 2, 22 + ((i + walk) % 2 === 0 ? 0 : -1), dark)
      line(ctx, lx + 9, 17, lx + 11, 22 + ((i + walk) % 2 === 0 ? -1 : 0), dark)
    }
    // Caparazón.
    orect(ctx, 4, 12 + lo * 0, 16, 7, shell)
    rect(ctx, 6, 11, 12, 1, shell)
    rect(ctx, 6, 17, 12, 2, belly)
    for (let x = 6; x < 18; x += 3) px(ctx, x, 13, dark)
    // Ojos en pedúnculos.
    line(ctx, 15, 11, 15, 8, dark)
    line(ctx, 18, 11, 18, 8, dark)
    px(ctx, 15, 7, eye)
    px(ctx, 18, 7, eye)
    // Pinzas: se adelantan y se cierran al atacar.
    const reach = atk === 1 ? 2 : atk === 2 ? 4 : 0
    const closed = atk === 2
    orect(ctx, 19 + reach, 9 - lo, 4, 4, shell)
    rect(ctx, 22 + reach, closed ? 10 - lo : 8 - lo, 2, closed ? 2 : 1, shell)
    rect(ctx, 22 + reach, 12 - lo, 2, 1, shell)
    orect(ctx, 1, 10 + lo, 3, 3, shell)
  }
}

interface SerpentPal {
  main: string
  dark: string
  belly: string
  fin: string
  eye: string
}

/** Leviatán Abisal 32x24: anillos de serpiente marina que ondulan y cabeza con cresta de aletas. */
function drawLeviathan(pal: SerpentPal): BigDraw {
  return (ctx, { walk, atk }) => {
    const open = atk === 1 || atk === 2
    const lunge = atk === 2 ? 2 : 0
    // Anillos del cuerpo (ondulan con el paso).
    for (let i = 0; i < 4; i++) {
      const wave = Math.round(Math.sin((walk + i) * 1.6) * 2)
      const cx = 2 + i * 5
      orect(ctx, cx, 15 + wave, 6, 6, pal.main)
      rect(ctx, cx + 1, 19 + wave, 4, 2, pal.belly)
      px(ctx, cx + 2, 14 + wave, pal.fin)
    }
    // Cola en abanico.
    tri(ctx, 0, 13, 3, 18, 0, 22, pal.fin)
    // Cuello que se alza.
    orect(ctx, 21 + lunge, 8, 5, 12, pal.main)
    rect(ctx, 22 + lunge, 12, 3, 8, pal.belly)
    // Cabeza.
    const hy = open ? 3 : 4
    orect(ctx, 22 + lunge, hy, 8, 5, pal.main)
    orect(ctx, 28 + lunge, hy + 2, 3, 3, pal.main)
    px(ctx, 26 + lunge, hy + 1, pal.eye)
    if (open) rect(ctx, 27 + lunge, hy + 5, 4, 1, '#134e4a')
    // Cresta de aletas.
    tri(ctx, 21 + lunge, hy, 24 + lunge, hy, 20 + lunge, hy - 4 + (walk % 2), pal.fin)
    tri(ctx, 23 + lunge, hy, 26 + lunge, hy, 24 + lunge, hy - 3, pal.fin)
    px(ctx, 21 + lunge, 11, pal.fin)
    px(ctx, 21 + lunge, 14, pal.fin)
  }
}

/** Rey Eclipsado 24x24: rey caído con halo de eclipse, corona rota y mandoble de luz negra. */
function drawEclipseKing(armor: string, cape: string, gold: string, glow: string): BigDraw {
  return (ctx, { walk, atk }) => {
    const lo = [0, 1, 0, -1][walk] ?? 0
    // Halo del eclipse (disco oscuro con borde dorado).
    rect(ctx, 9, 0, 8, 1, gold)
    rect(ctx, 8, 1, 1, 6, gold)
    rect(ctx, 17, 1, 1, 6, gold)
    rect(ctx, 9, 1, 8, 6, '#0b0718')
    // Capa.
    tri(ctx, 4, 8, 10, 8, 2, 22, cape)
    orect(ctx, 7 + lo, 17, 4, 6, '#1e1b4b')
    orect(ctx, 13 - lo, 17, 4, 6, '#1e1b4b')
    orect(ctx, 6, 8, 12, 10, armor)
    rect(ctx, 8, 10, 8, 1, gold)
    rect(ctx, 11, 11, 2, 5, glow)
    orect(ctx, 10, 3, 6, 5, '#312e81') // yelmo
    px(ctx, 12, 5, glow)
    px(ctx, 14, 5, glow)
    // Corona rota.
    px(ctx, 10, 2, gold)
    px(ctx, 12, 1, gold)
    px(ctx, 15, 2, gold)
    // Mandoble.
    const angles = [-2.2, -1.3, 0, 0.55]
    const a = atk < 0 ? -1.1 : (angles[atk] ?? -1.1)
    const hx = 17
    const hy = 12
    orect(ctx, 16, 10, 3, 5, armor)
    const ex = hx + Math.cos(a) * 10
    const ey = hy + Math.sin(a) * 10
    thick(ctx, hx, hy, hx + Math.cos(a) * 3, hy + Math.sin(a) * 3, gold)
    thick(ctx, hx + Math.cos(a) * 3, hy + Math.sin(a) * 3, ex, ey, '#1e1b4b')
    line(ctx, hx + Math.cos(a) * 4, hy + Math.sin(a) * 4, ex, ey, glow)
    px(ctx, ex, ey, '#ffffff')
  }
}

const WISP_MAP = [
  '.......kk.......',
  '......kyyk......',
  '.....kyWWyk.....',
  '....kyWWWWyk....',
  '...kyWkWWkWyk...',
  '...kyWWWWWWyk...',
  '...kyWWWWWWyk...',
  '....kyWWWWyk....',
  '.....kyWWyk.....',
  '......kyyk......',
  '.......kk.......',
  '....y......y....',
  '.......y........',
]

// ---------------------------------------------------------------- Tabla de generación

const TROLL_CAVE: TrollPal = {
  skin: '#8a9a6b', dark: '#5f6b48', belly: '#c2c9a0', cloth: '#92400e', eye: '#b91c1c',
  club: '#a16207', clubDark: '#713f12', hair: '#44403c', kind: 'cave',
}
const TROLL_FROST: TrollPal = {
  skin: '#93c5fd', dark: '#3b82f6', belly: '#dbeafe', cloth: '#475569', eye: '#1e3a8a',
  club: '#e0f2fe', clubDark: '#7dd3fc', hair: '#f8fafc', kind: 'frost',
}
const TROLL_ANCIENT: TrollPal = {
  skin: '#65a30d', dark: '#3f6212', belly: '#bef264', cloth: '#78350f', eye: '#facc15',
  club: '#d6d3d1', clubDark: '#78716c', hair: '#a3e635', kind: 'ancient',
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
      return creatureSheet(16, withExtras(mapPose(GHOST_MAP, { k: '#312e81', w: '#e0e7ff' }, 16), (ctx) => {
        // Cadenas en las muñecas, farol verdoso y ojos rojos.
        line(ctx, 2, 9, 0, 14, '#6b7280')
        line(ctx, 13, 9, 15, 12, '#6b7280')
        drawMap(ctx, ['.k.', 'kgk', 'kgk', '.k.'], { k: OUTLINE, g: '#bef264' }, 13, 12)
        px(ctx, 6, 6, '#f87171')
        px(ctx, 9, 6, '#f87171')
      }), 3)
    case 'glacial_wraith':
      return creatureSheet(16, withExtras(mapPose(GHOST_MAP, { k: '#0c4a6e', w: '#e0f2fe' }, 16), (ctx) => {
        // Corona de carámbanos, ojos azules y escarcha.
        drawMap(ctx, ['i..i..i', 'ii.ii.ii'], { i: '#7dd3fc' }, 4, 1)
        px(ctx, 6, 6, '#0ea5e9')
        px(ctx, 9, 6, '#0ea5e9')
        px(ctx, 3, 12, '#bae6fd')
        px(ctx, 12, 10, '#bae6fd')
      }), 3)
    case 'vampire_bat':
      return batSheet()
    case 'wyvern_hatchling':
      return flyerSheet({ body: '#ea580c', dark: '#7c2d12', wing: '#fdba74', eye: '#fde047', belly: '#fed7aa' })
    case 'cave_troll':
      return bigSheet(art.frameWidth, art.frameHeight, drawTroll(TROLL_CAVE))
    case 'frost_troll':
      return bigSheet(art.frameWidth, art.frameHeight, drawTroll(TROLL_FROST))
    case 'troll_ancient':
      return bigSheet(art.frameWidth, art.frameHeight, drawTroll(TROLL_ANCIENT))
    case 'obsidian_golem':
      return bigSheet(art.frameWidth, art.frameHeight, drawGolem('#52525b', '#3f3f46', '#fb923c'))
    case 'orc_warlord':
      return bigSheet(art.frameWidth, art.frameHeight, drawWarlord('#4d7c0f', '#44403c', '#991b1b', '#e7e5e4'))
    case 'dragon_crimson':
      return bigSheet(art.frameWidth, art.frameHeight, drawDragon(DRAGON_CRIMSON))
    case 'dragon_frost':
      return bigSheet(art.frameWidth, art.frameHeight, drawDragon(DRAGON_FROST))
    case 'dragon_golden':
      return bigSheet(art.frameWidth, art.frameHeight, drawDragon(DRAGON_GOLDEN, true))
    case 'armored_crab':
      return bigSheet(art.frameWidth, art.frameHeight, drawCrab('#c2410c', '#7c2d12', '#fdba74', '#fde047'))
    case 'abyssal_leviathan':
      return bigSheet(
        art.frameWidth,
        art.frameHeight,
        drawLeviathan({ main: '#0e7490', dark: '#164e63', belly: '#99f6e4', fin: '#2dd4bf', eye: '#fde047' }),
      )
    case 'eclipse_king':
      return bigSheet(art.frameWidth, art.frameHeight, drawEclipseKing('#3b0764', '#581c87', '#fde68a', '#e879f9'))
    case 'astral_wisp':
      return creatureSheet(16, mapPose(WISP_MAP, { k: '#4c1d95', y: '#a78bfa', W: '#f5f3ff' }, 16), 3)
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
