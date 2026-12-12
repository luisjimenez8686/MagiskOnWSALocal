import type { AnimName } from '../../game/graphics/SpriteAnimator'
import { DEFAULT_FRAMES, type SpriteKey } from '../../game/graphics/SpriteManifest'
import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './hdDraw'
import { px, type Ctx2D } from './pixelArt'
import { buildSheet, OUTLINE, T, type GeneratedSheet } from './ProceduralSprites'

/**
 * Criaturas en alta resolución en el estilo del dragón (partes con contorno, volumen, animación
 * por partes): lobo, espectros, murciélago, cría de wyvern, fuego fatuo astral y gólem.
 */

interface CPose {
  /** Fase 0..3 (paso, aleteo, ondulación). */
  f: number
  /** Ataque 0..3; -1 sin atacar. */
  atk: number
  hurt: boolean
}

type CDraw = (ctx: Ctx2D, p: CPose) => void

function creatureHdSheet(size: number, draw: CDraw, fly: boolean): GeneratedSheet {
  return buildSheet(size, size, DEFAULT_FRAMES, (anim: AnimName, i: number) => {
    const bob = fly ? ([0, -1, -2, -1][i] ?? 0) : 0
    const shift = size > 32 ? size - 33 : 0
    const pose = (p: CPose) => (ctx: Ctx2D) => {
      ctx.save()
      ctx.translate(0, shift)
      draw(ctx, p)
      ctx.restore()
    }
    switch (anim) {
      case 'idle':
        return { pose: pose({ f: fly ? i : 0, atk: -1, hurt: false }), t: T(0, bob, 1, fly ? 1 : ([1, 0.98, 1, 1.02][i] ?? 1)) }
      case 'walk':
        return { pose: pose({ f: i, atk: -1, hurt: false }), t: T(0, bob + (!fly && i % 2 === 1 ? -1 : 0)) }
      case 'attack':
        return { pose: pose({ f: i, atk: i, hurt: false }), t: T([-1, 2, 3, 1][i] ?? 0, bob) }
      case 'hit':
        return { pose: pose({ f: 1, atk: -1, hurt: true }), t: T(i === 0 ? -2 : -1, 0) }
      case 'death':
        return { pose: pose({ f: 2, atk: -1, hurt: true }), t: T(-i, i * 2, 1 + i * 0.06, [0.85, 0.62, 0.42, 0.25][i] ?? 0.25, 1 - i * 0.18) }
    }
  })
}

// ---------------------------------------------------------------- Lobo

function drawWolf(fur: string, dark: string, light: string, eye: string): CDraw {
  return (ctx, { f, atk, hurt }) => {
    const s = [0, 2, 0, -2][f] ?? 0
    const bite = atk === 1 || atk === 2
    // Cola tupida.
    ostroke(ctx, 7, 17, 2, 12 + (f % 2), 3, fur)
    px(ctx, 2, 11 + (f % 2), light)
    // Patas traseras.
    ostroke(ctx, 9, 21, 9 - s, 28, 2, dark)
    ostroke(ctx, 12, 21, 12 + s, 28, 2, fur)
    // Cuerpo con lomo oscuro y vientre claro.
    ooval(ctx, 14, 18, 8, 5, fur)
    oval(ctx, 13, 15, 6, 1, dark)
    oval(ctx, 15, 21, 5, 1, light)
    // Patas delanteras.
    ostroke(ctx, 19, 21, 19 + s, 28, 2, dark)
    ostroke(ctx, 22, 21, 22 - s, 28, 2, fur)
    // Melena del cuello.
    ooval(ctx, 21, 15, 4, 4, dark)
    // Cabeza, orejas y hocico.
    const hy = bite ? 12 : 11
    otri(ctx, 20, hy - 2, 23, hy - 2, 21, hy - 7, fur)
    otri(ctx, 24, hy - 2, 26, hy - 2, 25, hy - 7, fur)
    px(ctx, 21, hy - 4, '#fca5a5')
    ooval(ctx, 24, hy, 4, 3, fur)
    orect(ctx, 27, hy, 4, 2, fur)
    px(ctx, 31, hy, OUTLINE) // trufa
    oval(ctx, 23, hy - 1, 2, 1, light)
    if (hurt) fill(ctx, 25, hy - 1, 2, 1, OUTLINE)
    else {
      fill(ctx, 25, hy - 1, 2, 1, eye)
      px(ctx, 26, hy - 1, OUTLINE)
    }
    // Mandíbula: se abre al morder, con colmillos.
    orect(ctx, 26, hy + 3 + (bite ? 1 : 0), 4, 1, light)
    if (bite) {
      fill(ctx, 26, hy + 2, 5, 1, '#7f1d1d')
      px(ctx, 27, hy + 2, '#ffffff')
      px(ctx, 29, hy + 3, '#ffffff')
    }
  }
}

// ---------------------------------------------------------------- Espectros

function drawWraith(body: string, shade: string, eye: string, kind: 'tower' | 'glacial'): CDraw {
  return (ctx, { f, atk, hurt }) => {
    const w = [0, 1, 0, -1][f] ?? 0
    const reach = atk === 1 || atk === 2 ? 3 : 0
    // Cola fantasmal ondulante.
    otri(ctx, 9, 18, 23, 18, 14 + w, 30, body)
    otri(ctx, 9, 18, 15, 22, 7 - w, 28, body)
    otri(ctx, 17, 20, 23, 18, 24 + w, 27, body)
    tri(ctx, 10, 19, 13, 19, 8 - w, 26, shade)
    // Brazo trasero.
    ostroke(ctx, 10, 14, 5, 19 + w, 2, shade)
    // Cuerpo y cabeza.
    ooval(ctx, 16, 13, 8, 8, body)
    oval(ctx, 13, 8, 3, 2, '#ffffff')
    oval(ctx, 11, 16, 2, 3, shade)
    // Ojos huecos y boca.
    if (hurt) {
      fill(ctx, 16, 12, 3, 1, OUTLINE)
      fill(ctx, 21, 12, 3, 1, OUTLINE)
    } else {
      ooval(ctx, 17, 12, 1, 2, '#0f0f17')
      ooval(ctx, 22, 12, 1, 2, '#0f0f17')
      px(ctx, 17, 12, eye)
      px(ctx, 22, 12, eye)
    }
    ooval(ctx, 20, 17, 1, atk >= 0 ? 2 : 1, '#0f0f17')
    // Brazo delantero que se estira al atacar.
    ostroke(ctx, 21, 19, 27 + reach, 21 - reach, 2, body)
    if (kind === 'tower') {
      // Grilletes con cadenas y farol verdoso.
      stroke(ctx, 5, 20 + w, 3, 27, 1, '#6b7280')
      px(ctx, 4, 23 + w, '#9ca3af')
      orect(ctx, 27 + reach, 23 - reach, 3, 4, '#365314')
      fill(ctx, 28 + reach, 24 - reach, 1, 2, '#bef264')
      px(ctx, 28 + reach, 22 - reach, '#6b7280')
    } else {
      // Corona de carámbanos y escarcha.
      for (let i = 0; i < 4; i++) otri(ctx, 11 + i * 3, 6, 13 + i * 3, 6, 12 + i * 3, 1 + (i % 2), '#7dd3fc')
      px(ctx, 6, 24 + w, '#e0f2fe')
      px(ctx, 25, 25 - w, '#e0f2fe')
      px(ctx, 28 + reach, 19 - reach, '#bae6fd')
    }
  }
}

// ---------------------------------------------------------------- Murciélago vampiro

function wing(ctx: Ctx2D, sx: number, sy: number, tx: number, ty: number, dir: number, color: string, bone: string): void {
  const mx = tx - dir * 2
  const my = ty + 8
  const bx = sx - dir * 1
  const by = sy + 6
  otri(ctx, sx, sy, tx, ty, bx, by, color)
  otri(ctx, tx, ty, mx, my, bx, by, color)
  tri(ctx, sx, sy, tx, ty, bx, by, color)
  stroke(ctx, sx, sy, tx, ty, 1, bone)
  stroke(ctx, sx, sy + 1, mx, my, 1, bone)
}

function drawBat(): CDraw {
  return (ctx, { f, atk, hurt }) => {
    const ty = [3, 9, 17, 9][f] ?? 9
    const l = atk === 1 || atk === 2 ? 1 : 0
    wing(ctx, 13, 13, 1, ty, -1, '#c026d3', '#4a044e')
    wing(ctx, 19, 13, 31, ty, 1, '#c026d3', '#4a044e')
    // Orejas y cuerpo.
    otri(ctx, 12 + l, 10, 15 + l, 10, 12 + l, 4, '#7e22ce')
    otri(ctx, 17 + l, 10, 20 + l, 10, 20 + l, 4, '#7e22ce')
    ooval(ctx, 16 + l, 15, 5, 6, '#7e22ce')
    oval(ctx, 16 + l, 18, 3, 3, '#e9d5ff')
    if (hurt) {
      fill(ctx, 13 + l, 13, 2, 1, OUTLINE)
      fill(ctx, 18 + l, 13, 2, 1, OUTLINE)
    } else {
      fill(ctx, 13 + l, 12, 2, 2, '#fde047')
      fill(ctx, 18 + l, 12, 2, 2, '#fde047')
      px(ctx, 14 + l, 13, OUTLINE)
      px(ctx, 19 + l, 13, OUTLINE)
    }
    fill(ctx, 15 + l, 16, 3, 1, OUTLINE)
    px(ctx, 15 + l, 17, '#ffffff')
    px(ctx, 17 + l, 17, '#ffffff')
    // Patitas.
    px(ctx, 15 + l, 22, OUTLINE)
    px(ctx, 17 + l, 22, OUTLINE)
  }
}

// ---------------------------------------------------------------- Cría de wyvern

/** Ala ancha de dragón: hombro, punta, festón y huesos (igual que el Dragón Carmesí). */
function dragonWing(ctx: Ctx2D, sx: number, sy: number, tx: number, ty: number, color: string, bone: string): void {
  const mx = tx - 5
  const my = ty + 6
  const bx = sx - 6
  const by = sy + 1
  otri(ctx, sx, sy, tx, ty, bx, by, color)
  otri(ctx, tx, ty, mx, my, bx, by, color)
  tri(ctx, sx, sy, tx, ty, bx, by, color)
  stroke(ctx, sx, sy, tx, ty, 1, bone)
  stroke(ctx, sx - 1, sy, mx, my, 1, bone)
  stroke(ctx, sx - 2, sy, Math.round((tx + mx) / 2), Math.round((ty + my) / 2) + 1, 1, bone)
}

interface WyvernPal {
  body: string
  dark: string
  belly: string
  membrane: string
  spine: string
  eye: string
}

const WYVERN: WyvernPal = { body: '#ea580c', dark: '#7c2d12', belly: '#fed7aa', membrane: '#fdba74', spine: '#fde68a', eye: '#fde047' }

function drawWyvern(pal: WyvernPal = WYVERN): CDraw {
  const { body, dark, belly, membrane } = pal
  return (ctx, { f, atk, hurt }) => {
    const tips = [[12, 1], [8, 5], [9, 21], [8, 5]] as const
    const [tx, ty] = tips[f % 4] ?? [5, 6]
    const bite = atk === 1 || atk === 2
    // Ala trasera.
    dragonWing(ctx, 18, 15, tx + 3, Math.max(0, ty - 1), dark, OUTLINE)
    // Cola con punta de flecha.
    ostroke(ctx, 9, 20, 3, 23 + (f % 2), 2, body)
    otri(ctx, 0, 21 + (f % 2), 3, 22 + (f % 2), 1, 26 + (f % 2), dark)
    // Patas.
    ostroke(ctx, 12, 22, 11, 27, 2, dark)
    ostroke(ctx, 17, 22, 18, 27, 2, dark)
    // Cuerpo y vientre.
    ooval(ctx, 14, 19, 6, 4, body)
    oval(ctx, 15, 21, 4, 1, belly)
    for (let x = 10; x < 18; x += 3) otri(ctx, x, 15, x + 2, 15, x + 1, 13, pal.spine)
    // Cuello y cabeza.
    ostroke(ctx, 18, 17, 22, 11, 3, body)
    const hy = bite ? 8 : 9
    ooval(ctx, 24, hy, 3, 2, body)
    orect(ctx, 26, hy, 4, 2, body)
    otri(ctx, 22, hy - 2, 24, hy - 2, 20, hy - 6, pal.spine)
    if (hurt) fill(ctx, 24, hy - 1, 2, 1, OUTLINE)
    else {
      fill(ctx, 24, hy - 1, 2, 1, '#ffffff')
      px(ctx, 25, hy - 1, pal.eye)
    }
    if (bite) {
      fill(ctx, 26, hy + 2, 4, 1, '#7f1d1d')
      px(ctx, 30, hy + 1, '#fde047') // chispa de fuego
      px(ctx, 31, hy, '#fb923c')
    }
    // Ala delantera.
    dragonWing(ctx, 16, 16, tx, ty, membrane, dark)
  }
}

// ---------------------------------------------------------------- Fuego fatuo astral

function drawWisp(): CDraw {
  return (ctx, { f, atk, hurt }) => {
    const w = [0, 1, 0, -1][f] ?? 0
    const big = atk === 1 || atk === 2 ? 1 : 0
    // Halo tenue, llama hacia atrás y núcleo brillante.
    otri(ctx, 12, 10, 12, 22, 1 - w, 10 + w, '#7c3aed')
    tri(ctx, 13, 12, 13, 19, 5 - w, 12 + w, '#c4b5fd')
    ooval(ctx, 16, 16, 6 + big, 6 + big, '#a78bfa')
    oval(ctx, 16, 16, 4, 4, '#ede9fe')
    oval(ctx, 15, 14, 2, 1, '#ffffff')
    if (hurt) {
      fill(ctx, 15, 16, 2, 1, OUTLINE)
      fill(ctx, 19, 16, 2, 1, OUTLINE)
    } else {
      fill(ctx, 15, 15, 2, 2, '#4c1d95')
      fill(ctx, 19, 15, 2, 2, '#4c1d95')
      px(ctx, 15, 15, '#ffffff')
      px(ctx, 19, 15, '#ffffff')
    }
    px(ctx, 17, 19, '#4c1d95')
    // Chispas que orbitan.
    const orbit = [[27, 8], [29, 18], [24, 27], [6, 26]] as const
    for (let i = 0; i < 2; i++) {
      const [x, y] = orbit[(f + i * 2) % 4] ?? [27, 8]
      px(ctx, x, y, '#f5f3ff')
      px(ctx, x + 1, y, '#c4b5fd')
    }
  }
}

// ---------------------------------------------------------------- Gólem de obsidiana

function drawGolem(stone = '#57534e', dark = '#3f3a36', light = '#a8a29e', lava = '#fb923c'): CDraw {
  return (ctx, { f, atk, hurt }) => {
    const lo = [0, 1, 0, -1][f] ?? 0
    const reach = atk === 1 || atk === 2 ? 4 : 0
    const lift = atk === 0 ? -5 : 0
    // Brazo trasero y puño.
    orect(ctx, 4, 13, 5, 9, dark)
    orect(ctx, 3, 22, 7, 5, dark)
    // Piernas de bloque.
    orect(ctx, 10 + lo, 26, 6, 6, dark)
    orect(ctx, 19 - lo, 26, 6, 6, stone)
    // Torso de roca con aristas iluminadas y grietas de lava.
    orect(ctx, 8, 11, 19, 15, stone)
    fill(ctx, 8, 11, 19, 1, light)
    fill(ctx, 8, 11, 1, 10, light)
    fill(ctx, 9, 21, 17, 4, dark)
    stroke(ctx, 12, 13, 15, 18, 1, lava)
    stroke(ctx, 15, 18, 13, 23, 1, lava)
    stroke(ctx, 21, 12, 20, 17, 1, '#fde047')
    // Hombrera de roca.
    orect(ctx, 5, 9, 8, 5, stone)
    fill(ctx, 5, 9, 8, 1, light)
    // Cabeza pequeña hundida entre los hombros.
    orect(ctx, 15, 4, 9, 7, stone)
    fill(ctx, 15, 4, 9, 1, light)
    fill(ctx, 16, 7, 8, 1, OUTLINE)
    if (!hurt) {
      fill(ctx, 19, 7, 2, 1, lava)
      fill(ctx, 22, 7, 2, 1, '#fde047')
    }
    // Brazo delantero con puñetazo.
    orect(ctx, 24, 12 + lift, 5, 7, stone)
    orect(ctx, 25 + reach, 18 + lift, 7, 6, stone)
    fill(ctx, 25 + reach, 18 + lift, 7, 1, light)
    px(ctx, 28 + reach, 21 + lift, lava)
    if (atk === 2) {
      px(ctx, 32, 17, '#fde047')
      px(ctx, 33, 22, lava)
    }
  }
}


// ---------------------------------------------------------------- Cangrejo acorazado (36x36)

function drawCrab(): CDraw {
  const shell = '#c2410c'
  const dark = '#7c2d12'
  const light = '#fb923c'
  const belly = '#fdba74'
  return (ctx, { f, atk, hurt }) => {
    // Patas articuladas (3 por lado) que alternan al andar.
    for (let i = 0; i < 3; i++) {
      const up = (i + f) % 2 === 0 ? 0 : -2
      const lx = 10 + i * 4
      ostroke(ctx, lx, 25, lx - 4, 28 + up, 2, dark)
      ostroke(ctx, lx - 4, 28 + up, lx - 5, 34 + up, 1, dark)
      ostroke(ctx, lx + 12, 25, lx + 15, 28 - up, 2, dark)
      ostroke(ctx, lx + 15, 28 - up, lx + 16, 34 - up, 1, dark)
    }
    // Pinza trasera.
    ooval(ctx, 5, 20, 3, 3, dark)
    // Caparazón abombado con placas y pinchos.
    ooval(ctx, 18, 22, 12, 7, shell, 28)
    oval(ctx, 18, 19, 9, 3, light)
    fill(ctx, 9, 26, 19, 2, belly)
    for (let x = 10; x <= 26; x += 4) otri(ctx, x - 1, 16, x + 1, 16, x, 13, '#fde68a')
    for (let x = 12; x < 26; x += 5) px(ctx, x, 22, dark)
    // Ojos en pedúnculos.
    ostroke(ctx, 21, 16, 21, 10, 1, dark)
    ostroke(ctx, 26, 16, 27, 10, 1, dark)
    ooval(ctx, 21, 9, 1, 1, hurt ? OUTLINE : '#fde047')
    ooval(ctx, 27, 9, 1, 1, hurt ? OUTLINE : '#fde047')
    // Boca con burbujas.
    fill(ctx, 22, 21, 4, 1, OUTLINE)
    if (f % 2 === 0) ooval(ctx, 30, 14, 1, 1, '#e0f2fe', Infinity, '#38bdf8')
    // Gran pinza delantera: se adelanta y se cierra al atacar.
    const reach = atk === 1 ? 2 : atk === 2 ? 5 : 0
    const closed = atk === 2
    ostroke(ctx, 27, 21, 30 + reach, 18, 3, shell)
    ooval(ctx, 32 + reach, 16, 3, 3, shell)
    otri(ctx, 33 + reach, 13, 35 + reach, closed ? 15 : 11, 31 + reach, 14, light)
    otri(ctx, 33 + reach, 19, 35 + reach, closed ? 17 : 21, 31 + reach, 18, light)
  }
}

// ---------------------------------------------------------------- Mascotas (32x32 a x1)

function drawCat(): CDraw {
  const fur = '#27272a'
  const light = '#52525b'
  return (ctx, { f, atk }) => {
    const s = [0, 2, 0, -2][f] ?? 0
    const pounce = atk === 1 || atk === 2 ? -2 : 0
    // Cola alzada en gancho.
    ostroke(ctx, 7, 20, 4, 12 + (f % 2), 2, fur)
    ostroke(ctx, 4, 12 + (f % 2), 7, 9 + (f % 2), 2, fur)
    // Patas.
    ostroke(ctx, 10, 23, 10 - s, 29, 2, fur)
    ostroke(ctx, 20, 23 + pounce, 20 + s, 29, 2, fur)
    // Cuerpo.
    ooval(ctx, 15, 22 + pounce, 7, 4, fur)
    oval(ctx, 14, 20 + pounce, 4, 1, light)
    // Cabeza redonda con orejas puntiagudas.
    const hy = 15 + pounce
    otri(ctx, 18, hy - 3, 21, hy - 3, 18, hy - 8, fur)
    otri(ctx, 23, hy - 3, 26, hy - 3, 26, hy - 8, fur)
    px(ctx, 19, hy - 5, '#f9a8d4')
    px(ctx, 25, hy - 5, '#f9a8d4')
    ooval(ctx, 22, hy, 5, 4, fur)
    oval(ctx, 21, hy - 2, 2, 1, light)
    // Ojos verdes con pupila rasgada y collar con cascabel.
    fill(ctx, 19, hy, 2, 2, '#4ade80')
    fill(ctx, 24, hy, 2, 2, '#4ade80')
    px(ctx, 20, hy, OUTLINE)
    px(ctx, 25, hy, OUTLINE)
    px(ctx, 22, hy + 2, '#f9a8d4')
    fill(ctx, 18, hy + 4, 8, 1, '#dc2626')
    ooval(ctx, 22, hy + 5, 1, 1, '#facc15')
  }
}

function drawFairy(): CDraw {
  return (ctx, { f, atk }) => {
    const flap = [0, 2, 4, 2][f] ?? 0
    // Alas de libélula translúcidas.
    ooval(ctx, 11, 12 - flap / 2, 5, 3 + flap / 2, '#e0f2fe', Infinity, '#38bdf8')
    ooval(ctx, 12, 19, 4, 2, '#cffafe', Infinity, '#38bdf8')
    // Vestido de pétalos.
    otri(ctx, 12, 24, 20, 24, 16, 15, '#f472b6')
    fill(ctx, 13, 23, 7, 1, '#fbcfe8')
    // Cabeza, pelo dorado y cara.
    ooval(ctx, 17, 12, 4, 4, '#fde2c7')
    oval(ctx, 16, 9, 4, 2, '#facc15')
    px(ctx, 13, 12, '#facc15')
    fill(ctx, 18, 12, 1, 2, OUTLINE)
    fill(ctx, 20, 12, 1, 2, OUTLINE)
    px(ctx, 19, 14, '#f9a8d4')
    // Varita con estrella (brilla al curar).
    ostroke(ctx, 21, 18, 25, 14, 1, '#a16207')
    const glow = atk >= 0 ? 2 : 1
    ooval(ctx, 26, 13, glow, glow, '#fef9c3', Infinity, '#facc15')
    // Polvo de hada.
    const dust = [[8, 26], [24, 24], [27, 8], [6, 6]] as const
    const [dx, dy] = dust[f % 4] ?? [8, 26]
    px(ctx, dx, dy, '#fef08a')
  }
}

const PET_WOLF = drawWolf('#a16207', '#713f12', '#fde68a', '#38bdf8')
const PET_DRAGON: WyvernPal = { body: '#7c3aed', dark: '#4c1d95', belly: '#ddd6fe', membrane: '#c4b5fd', spine: '#fde68a', eye: '#facc15' }

// ---------------------------------------------------------------- API

export function hdCreatureSheet(key: SpriteKey, frameSize: number): GeneratedSheet | null {
  switch (key) {
    case 'wild_wolf':
      return creatureHdSheet(32, drawWolf('#78716c', '#44403c', '#d6d3d1', '#facc15'), false)
    case 'tower_wraith':
      return creatureHdSheet(32, drawWraith('#e0e7ff', '#a5b4fc', '#f87171', 'tower'), true)
    case 'glacial_wraith':
      return creatureHdSheet(32, drawWraith('#e0f2fe', '#7dd3fc', '#0ea5e9', 'glacial'), true)
    case 'vampire_bat':
      return creatureHdSheet(32, drawBat(), true)
    case 'wyvern_hatchling':
      return creatureHdSheet(32, drawWyvern(), true)
    case 'astral_wisp':
      return creatureHdSheet(32, drawWisp(), true)
    case 'obsidian_golem':
      return creatureHdSheet(frameSize, drawGolem(), false)
    case 'armored_crab':
      return creatureHdSheet(frameSize, drawCrab(), false)
    case 'eclipsed_colossus':
      // Coloso Eclipsado: roca índigo con grietas de luz violeta.
      return creatureHdSheet(frameSize, drawGolem('#3730a3', '#1e1b4b', '#818cf8', '#e879f9'), false)
    case 'pet_wolf':
      return creatureHdSheet(32, PET_WOLF, false)
    case 'pet_cat':
      return creatureHdSheet(32, drawCat(), false)
    case 'pet_fairy':
      return creatureHdSheet(32, drawFairy(), true)
    case 'pet_dragon':
      return creatureHdSheet(32, drawWyvern(PET_DRAGON), true)
    default:
      return null
  }
}

// ---------------------------------------------------------------- Mascotas evolucionadas

/**
 * Detalles de evolución dibujados ENCIMA de la mascota base (mismas coordenadas de pose).
 * Etapa 1: collar/runa sutil. Etapa 2: rasgos de la forma evolucionada. Se hornea una vez por etapa.
 */
type StageOverlay = (ctx: Ctx2D, p: CPose, stage: 1 | 2) => void

const WOLF_STAGE: StageOverlay = (ctx, { atk }, stage) => {
  const hy = atk === 1 || atk === 2 ? 12 : 11
  // Collar de cuero con runa.
  orect(ctx, 18, 17, 6, 1, stage === 2 ? '#a16207' : '#1e3a8a')
  px(ctx, 21, 18, stage === 2 ? '#fde047' : '#60a5fa')
  if (stage < 2) return
  // Lobo Alfa: melena erizada de plata y cicatriz de batalla sobre el ojo.
  for (let x = 9; x <= 18; x += 3) otri(ctx, x, 14, x + 3, 14, x + 2, 10, '#d6d3d1')
  ooval(ctx, 18, 16, 2, 3, '#a8a29e')
  px(ctx, 18, 14, '#e7e5e4')
  stroke(ctx, 24, hy - 3, 27, hy + 1, 1, '#fca5a5')
}

const FAIRY_STAGE: StageOverlay = (ctx, { f }, stage) => {
  // Corona de flores (etapa 1) o halo estelar (etapa 2).
  if (stage === 1) {
    px(ctx, 14, 8, '#f472b6')
    px(ctx, 17, 7, '#a7f3d0')
    px(ctx, 20, 8, '#f472b6')
    return
  }
  fill(ctx, 13, 4, 9, 1, '#fde68a')
  px(ctx, 12, 5, '#fde68a')
  px(ctx, 22, 5, '#fde68a')
  fill(ctx, 14, 3, 7, 1, '#fff7cc')
  // Estrellitas que orbitan.
  const orbit = [[9, 9], [24, 6], [26, 20], [8, 18]] as const
  const [sx, sy] = orbit[f % 4] ?? [9, 9]
  px(ctx, sx, sy, '#ffffff')
  px(ctx, sx - 1, sy, '#c4b5fd')
  px(ctx, sx + 1, sy, '#c4b5fd')
  px(ctx, sx, sy - 1, '#c4b5fd')
  px(ctx, sx, sy + 1, '#c4b5fd')
}

const CAT_STAGE: StageOverlay = (ctx, { f, atk }, stage) => {
  const hy = 15 + (atk === 1 || atk === 2 ? -2 : 0)
  // Collar con runa violeta.
  fill(ctx, 18, hy + 4, 8, 1, stage === 2 ? '#4c1d95' : '#7c3aed')
  ooval(ctx, 22, hy + 5, 1, 1, stage === 2 ? '#c084fc' : '#a78bfa')
  if (stage < 2) return
  // Gato de las Sombras: estela sombría tras la cola y ojos violeta.
  const w = f % 2
  fill(ctx, 1, 18 + w, 4, 1, '#6d28d9')
  fill(ctx, 0, 21 - w, 3, 1, '#4c1d95')
  px(ctx, 3, 15 + w, '#a78bfa')
  fill(ctx, 19, hy, 2, 2, '#c084fc')
  fill(ctx, 24, hy, 2, 2, '#c084fc')
  px(ctx, 20, hy, OUTLINE)
  px(ctx, 25, hy, OUTLINE)
}

const DRAGON_STAGE: StageOverlay = (ctx, { f, atk }, stage) => {
  const hy = atk === 1 || atk === 2 ? 8 : 9
  // Cuernos (más marcados en la etapa 2).
  otri(ctx, 24, hy - 2, 26, hy - 2, 25, hy - (stage === 2 ? 7 : 5), '#fde68a')
  if (stage < 2) return
  // Dragón Ancestral: cresta encendida y ascuas.
  otri(ctx, 21, hy - 2, 23, hy - 2, 21, hy - 7, '#f97316')
  for (let x = 10; x < 18; x += 3) otri(ctx, x, 15, x + 2, 15, x + 1, 11, '#f97316')
  const ember = [[6, 14], [4, 10], [7, 7], [5, 12]] as const
  const [ex, ey] = ember[f % 4] ?? [6, 14]
  px(ctx, ex, ey, '#fde047')
  px(ctx, ex + 1, ey + 1, '#fb923c')
}

const PET_BASE: Readonly<Record<PetSpriteKey, { draw: CDraw; overlay: StageOverlay; fly: boolean }>> = {
  pet_wolf: { draw: PET_WOLF, overlay: WOLF_STAGE, fly: false },
  pet_fairy: { draw: drawFairy(), overlay: FAIRY_STAGE, fly: true },
  pet_cat: { draw: drawCat(), overlay: CAT_STAGE, fly: false },
  pet_dragon: { draw: drawWyvern(PET_DRAGON), overlay: DRAGON_STAGE, fly: true },
}

export type PetSpriteKey = 'pet_wolf' | 'pet_fairy' | 'pet_cat' | 'pet_dragon'

/** Hoja `petHd` 32x32 de una etapa evolucionada (1 o 2). */
export function petStageSheet(key: PetSpriteKey, stage: 1 | 2): GeneratedSheet {
  const b = PET_BASE[key]
  return creatureHdSheet(32, (ctx, p) => {
    b.draw(ctx, p)
    b.overlay(ctx, p, stage)
  }, b.fly)
}
