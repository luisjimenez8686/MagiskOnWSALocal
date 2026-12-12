import type { AnimName } from '../../game/graphics/SpriteAnimator'
import { DEFAULT_FRAMES, type SpriteKey } from '../../game/graphics/SpriteManifest'
import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './hdDraw'
import { px, type Ctx2D } from './pixelArt'
import { buildSheet, OUTLINE, T, type GeneratedSheet } from './ProceduralSprites'

/**
 * Monstruos humanoides en alta resolución (32x32 a x2), en el estilo del dragón: cada parte con
 * contorno negro propio, volumen con luz/sombra y anatomía distinta por criatura (goblin, orco,
 * esqueleto, encapuchado, caballero, naga...). Mismo tamaño en pantalla que los antiguos 16x16 a x4.
 */

export interface MPose {
  /** Bote del torso y la cabeza. */
  oy: number
  /** Zancada: + adelanta la pierna delantera. */
  stride: number
  /** Fase de ataque 0..3; -1 sin atacar. */
  atk: number
  hurt: boolean
}

interface Build {
  /** Centro y radios de la cabeza. */
  hx: number
  hy: number
  hrx: number
  hry: number
  /** Torso. */
  tx: number
  ty: number
  tw: number
  th: number
  /** Grosor de piernas y brazos. */
  limb: number
}

const NORMAL: Build = { hx: 18, hy: 9, hrx: 5, hry: 5, tx: 13, ty: 15, tw: 9, th: 8, limb: 3 }
const BULKY: Build = { hx: 20, hy: 9, hrx: 5, hry: 5, tx: 11, ty: 15, tw: 12, th: 8, limb: 4 }
const SHORT: Build = { hx: 18, hy: 13, hrx: 6, hry: 5, tx: 14, ty: 19, tw: 8, th: 5, limb: 3 }

type HeadKind = 'human' | 'orc' | 'goblin' | 'skull' | 'hood' | 'helm' | 'naga' | 'pale'
type WeaponKind = 'sword' | 'dagger' | 'axe' | 'bigaxe' | 'staff' | 'trident' | 'spear' | 'stick' | 'none'
type LowerKind = 'legs' | 'bones' | 'robe' | 'tail' | 'smoke'

interface MonsterLook {
  build: Build
  head: HeadKind
  lower: LowerKind
  weapon: WeaponKind
  skin: string
  skinShade: string
  outfit: string
  outfitDark: string
  outfitLight: string
  trim: string
  pants: string
  boots: string
  eye: string
  /** Color del arma (hoja/cabeza) y del mango/orbe. */
  metal: string
  wood: string
  /** Detrás de todo (capas, alas, sacos). */
  back?: (ctx: Ctx2D, p: MPose, b: Build) => void
  /** Sobre la cabeza (sombreros, cascos, crestas). */
  top?: (ctx: Ctx2D, p: MPose, b: Build) => void
  /** Sobre el torso (colgantes, correas, costillas). */
  chest?: (ctx: Ctx2D, p: MPose, b: Build) => void
}

// ---------------------------------------------------------------- Partes

function drawLower(ctx: Ctx2D, m: MonsterLook, p: MPose): void {
  const b = m.build
  const hip = b.ty + b.th
  const s = p.stride
  const lx = b.tx + 2
  const rx = b.tx + b.tw - 3
  switch (m.lower) {
    case 'legs':
    case 'bones': {
      const w = m.lower === 'bones' ? 2 : b.limb
      ostroke(ctx, lx, hip, lx - s, 27, w, m.lower === 'bones' ? m.skin : m.pants)
      orect(ctx, lx - s - 2, 28, 4, 2, m.boots)
      ostroke(ctx, rx, hip, rx + s, 27, w, m.lower === 'bones' ? m.skin : m.pants)
      orect(ctx, rx + s - 1, 28, 4, 2, m.boots)
      if (m.lower === 'bones') {
        px(ctx, lx - Math.round(s / 2), 25, m.skinShade) // rodillas
        px(ctx, rx + Math.round(s / 2), 25, m.skinShade)
      }
      return
    }
    case 'robe': {
      const sw = s
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, 1]] as const) {
        tri(ctx, b.tx + dx, hip - 2, b.tx + b.tw + dx, hip - 2, b.tx - 3 - sw + dx, 29 + dy, OUTLINE)
        tri(ctx, b.tx + b.tw + dx, hip - 2, b.tx - 3 - sw + dx, 29 + dy, b.tx + b.tw + 3 - sw + dx, 29 + dy, OUTLINE)
      }
      tri(ctx, b.tx, hip - 2, b.tx + b.tw, hip - 2, b.tx - 3 - sw, 29, m.outfit)
      tri(ctx, b.tx + b.tw, hip - 2, b.tx - 3 - sw, 29, b.tx + b.tw + 3 - sw, 29, m.outfit)
      tri(ctx, b.tx, hip - 2, b.tx + 2, hip - 2, b.tx - 3 - sw, 29, m.outfitDark)
      fill(ctx, b.tx - 3 - sw, 28, b.tw + 7, 1, m.trim)
      return
    }
    case 'tail': {
      // Cola de serpiente enroscada con vientre claro.
      ooval(ctx, 16, 26, 8, 3, m.skin)
      oval(ctx, 17, 27, 6, 1, m.outfitLight)
      ostroke(ctx, 9, 26, 4, 23 - (s > 0 ? 1 : 0), 3, m.skin)
      ostroke(ctx, 4, 23, 2, 19, 2, m.skin)
      for (let x = 11; x < 23; x += 3) px(ctx, x, 25, m.skinShade)
      ostroke(ctx, b.tx + 3, hip, 14, 25, 5, m.skin)
      return
    }
    case 'smoke': {
      // Flota sobre humo: jirones que ondulan.
      ooval(ctx, 17, hip + 2, 6, 3, m.outfitDark)
      const w = [0, 1, 0, -1][(s + 4) % 4] ?? 0
      otri(ctx, 12, hip + 3, 16, hip + 3, 13 + w, 29, m.outfitDark)
      otri(ctx, 17, hip + 3, 22, hip + 3, 20 - w, 28, m.outfitDark)
      px(ctx, 14 + w, 26, m.trim)
      px(ctx, 20 - w, 25, m.trim)
      return
    }
  }
}

function drawTorso(ctx: Ctx2D, m: MonsterLook, p: MPose): void {
  const b = m.build
  const y = b.ty + p.oy
  orect(ctx, b.tx, y, b.tw, b.th, m.outfit)
  fill(ctx, b.tx, y, 2, b.th, m.outfitDark)
  fill(ctx, b.tx + b.tw - 3, y + 1, 2, 2, m.outfitLight)
  fill(ctx, b.tx, y + b.th - 2, b.tw, 1, m.trim)
}

function drawHead(ctx: Ctx2D, m: MonsterLook, p: MPose): void {
  const b = m.build
  const hx = b.hx
  const hy = b.hy + p.oy
  const ex = hx + 2
  const ey = hy - 1
  const eye = (): void => {
    if (p.hurt) {
      fill(ctx, ex, ey + 1, 2, 1, OUTLINE)
      return
    }
    fill(ctx, ex, ey, 2, 2, '#ffffff')
    px(ctx, ex + 1, ey + 1, OUTLINE)
    px(ctx, ex + 1, ey, m.eye)
  }
  switch (m.head) {
    case 'human':
    case 'pale': {
      ooval(ctx, hx, hy, b.hrx, b.hry, m.skin)
      oval(ctx, hx - 3, hy + 1, 1, 3, m.skinShade)
      eye()
      fill(ctx, hx + 2, hy + 3, 3, 1, m.head === 'pale' ? '#4b5563' : '#7c2d12')
      return
    }
    case 'orc': {
      // Oreja puntiaguda hacia atrás, cabeza ancha, mandíbula con colmillos.
      otri(ctx, hx - 4, hy - 1, hx - 3, hy + 2, hx - 8, hy - 3, m.skin)
      ooval(ctx, hx, hy, b.hrx, b.hry, m.skin)
      oval(ctx, hx - 1, hy - 3, 2, 1, m.outfitLight === m.skin ? m.skin : m.skinShade)
      orect(ctx, hx - 1, hy + 2, 7, 3, m.skin)
      fill(ctx, hx - 1, hy + 2, 7, 1, '#3f1d1d')
      orect(ctx, hx, hy + 1, 1, 1, '#fffbeb')
      orect(ctx, hx + 4, hy + 1, 1, 1, '#fffbeb')
      fill(ctx, hx, hy - 3, 6, 1, m.skinShade) // ceño
      if (!p.hurt) {
        fill(ctx, ex, ey, 2, 1, '#ffffff')
        px(ctx, ex + 1, ey, m.eye)
      } else fill(ctx, ex, ey, 2, 1, OUTLINE)
      px(ctx, hx + 5, hy, m.skinShade) // nariz
      return
    }
    case 'goblin': {
      // Cabezota, orejas enormes, nariz larga y sonrisa dentuda.
      otri(ctx, hx - 4, hy - 2, hx - 3, hy + 2, hx - 11, hy - 5, m.skin)
      tri(ctx, hx - 5, hy - 1, hx - 4, hy + 1, hx - 9, hy - 3, m.skinShade)
      ooval(ctx, hx, hy, b.hrx, b.hry, m.skin)
      oval(ctx, hx - 1, hy - 3, 3, 1, m.outfitLight)
      ooval(ctx, hx + 6, hy + 1, 2, 1, m.skin)
      fill(ctx, ex - 1, ey - 1, 3, 3, '#ffffff')
      px(ctx, ex + 1, ey, p.hurt ? '#ffffff' : OUTLINE)
      px(ctx, ex, ey - 1, m.eye)
      fill(ctx, hx, hy + 3, 5, 1, OUTLINE)
      px(ctx, hx + 1, hy + 2, '#ffffff')
      px(ctx, hx + 3, hy + 2, '#ffffff')
      return
    }
    case 'skull': {
      ooval(ctx, hx, hy, b.hrx, b.hry, m.skin)
      oval(ctx, hx - 2, hy - 2, 2, 1, '#ffffff')
      oval(ctx, ex, ey + 1, 1, 1, OUTLINE)
      px(ctx, ex, ey + 1, m.eye)
      px(ctx, hx - 1, ey + 1, OUTLINE)
      px(ctx, hx + 4, hy + 1, OUTLINE) // nariz
      orect(ctx, hx - 1, hy + 3, 6, 2, m.skin)
      for (let x = hx; x < hx + 5; x += 2) px(ctx, x, hy + 3, OUTLINE)
      return
    }
    case 'hood': {
      // Capucha con abertura oscura y ojos que brillan.
      otri(ctx, hx - 3, hy - 4, hx - 2, hy + 3, hx - 8, hy + 4, m.outfit)
      ooval(ctx, hx, hy, b.hrx + 1, b.hry + 1, m.outfit)
      oval(ctx, hx - 1, hy - 4, 3, 1, m.outfitLight)
      ooval(ctx, hx + 2, hy + 1, 3, 3, '#0f0f17')
      if (!p.hurt) {
        fill(ctx, hx + 2, hy, 1, 1, m.eye)
        fill(ctx, hx + 4, hy, 1, 1, m.eye)
      }
      return
    }
    case 'helm': {
      ooval(ctx, hx, hy, b.hrx, b.hry, m.outfit)
      oval(ctx, hx - 1, hy - 3, 3, 1, m.outfitLight)
      fill(ctx, hx - 1, hy - 1, 7, 2, '#030712') // visera
      if (!p.hurt) {
        px(ctx, hx + 2, hy - 1, m.eye)
        px(ctx, hx + 4, hy - 1, m.eye)
      }
      for (let y = hy + 2; y < hy + 5; y += 2) fill(ctx, hx + 1, y, 4, 1, m.outfitDark)
      return
    }
    case 'naga': {
      // Cabeza de serpiente con aletas.
      otri(ctx, hx - 3, hy - 3, hx - 2, hy + 2, hx - 8, hy - 6, m.outfitLight)
      otri(ctx, hx - 1, hy - 4, hx + 2, hy - 4, hx - 2, hy - 9, m.outfitLight)
      ooval(ctx, hx, hy, b.hrx, b.hry - 1, m.skin)
      ooval(ctx, hx + 5, hy + 1, 2, 2, m.skin)
      oval(ctx, hx - 1, hy - 2, 2, 1, m.outfitLight)
      fill(ctx, ex, ey, 2, 2, m.eye)
      px(ctx, ex + 1, ey, OUTLINE)
      fill(ctx, hx + 2, hy + 3, 5, 1, OUTLINE)
      px(ctx, hx + 7, hy + 4, '#f43f5e') // lengua
      return
    }
  }
}

function weaponPose(atk: number): number {
  const angles = [-2.1, -1.1, -0.05, 0.5]
  return atk < 0 ? -1.2 : (angles[atk] ?? -1.2)
}

function drawWeapon(ctx: Ctx2D, m: MonsterLook, p: MPose): void {
  const b = m.build
  const sx = b.tx + b.tw - 2
  const sy = b.ty + 1 + p.oy
  const hx = sx + 3
  const hy = sy + 5
  const armColor = m.head === 'skull' ? m.skin : m.outfitDark
  const fist = (): void => ooval(ctx, hx, hy, 1, 1, m.head === 'hood' || m.head === 'helm' ? m.outfitDark : m.skin)
  if (m.weapon === 'none') {
    ostroke(ctx, sx, sy, hx, hy, b.limb - 1, armColor)
    fist()
    return
  }
  if (m.weapon === 'staff' || m.weapon === 'stick') {
    const tilt = p.atk === 1 || p.atk === 2 ? 2 : p.atk === 0 ? -1 : 0
    const top = b.ty - 6 + p.oy
    ostroke(ctx, sx, sy, hx, hy, 2, armColor)
    ostroke(ctx, hx, 29, hx + tilt, top, 1, m.wood)
    if (m.weapon === 'staff') {
      const glow = p.atk === 1 || p.atk === 2
      ooval(ctx, hx + tilt, top - 2, 2, 2, m.metal)
      px(ctx, hx + tilt - 1, top - 3, '#ffffff')
      if (glow) {
        px(ctx, hx + tilt + 3, top - 4, m.metal)
        px(ctx, hx + tilt - 3, top - 3, m.metal)
        px(ctx, hx + tilt, top - 6, '#ffffff')
      }
    }
    fist()
    return
  }
  if (m.weapon === 'trident' || m.weapon === 'spear') {
    const thrust = p.atk === 1 || p.atk === 2 ? 4 : p.atk === 0 ? -2 : 0
    const y = hy - 1
    ostroke(ctx, sx, sy, hx + thrust / 2, y, b.limb - 1, armColor)
    ostroke(ctx, hx - 7 + thrust, y, hx + 7 + thrust, y, 1, m.wood)
    const tip = hx + 8 + thrust
    if (m.weapon === 'trident') {
      ostroke(ctx, tip, y - 2, tip, y + 2, 1, m.metal)
      ostroke(ctx, tip, y - 2, tip + 3, y - 2, 1, m.metal)
      ostroke(ctx, tip, y, tip + 4, y, 1, m.metal)
      ostroke(ctx, tip, y + 2, tip + 3, y + 2, 1, m.metal)
    } else {
      otri(ctx, tip, y - 2, tip, y + 2, tip + 4, y, m.metal)
    }
    ooval(ctx, hx + thrust / 2, y, 1, 1, m.skin)
    return
  }
  // Armas de tajo: espada, daga y hachas.
  const a = weaponPose(p.atk)
  const c = Math.cos(a)
  const s = Math.sin(a)
  ostroke(ctx, sx, sy, hx, hy, b.limb - 1, armColor)
  const len = m.weapon === 'dagger' ? 7 : m.weapon === 'bigaxe' ? 13 : 11
  if (m.weapon === 'sword' || m.weapon === 'dagger') {
    ostroke(ctx, hx + c * 2, hy + s * 2, hx + c * len, hy + s * len, m.weapon === 'dagger' ? 1 : 2, m.metal)
    if (m.weapon === 'sword') stroke(ctx, hx + c * 3, hy + s * 3, hx + c * (len - 1), hy + s * (len - 1), 1, '#ffffff')
    ostroke(ctx, hx + c * 2 - s * 2, hy + s * 2 + c * 2, hx + c * 2 + s * 2, hy + s * 2 - c * 2, 1, m.wood)
  } else {
    ostroke(ctx, hx - c * 2, hy - s * 2, hx + c * len, hy + s * len, 1, m.wood)
    // Cabeza del hacha: media luna perpendicular al mango.
    const bx = hx + c * (len - 2)
    const by = hy + s * (len - 2)
    const r = m.weapon === 'bigaxe' ? 4 : 3
    otri(ctx, bx - c * 2, by - s * 2, bx + c * 2, by + s * 2, bx + s * r, by - c * r, m.metal)
    if (m.weapon === 'bigaxe') otri(ctx, bx - c * 2, by - s * 2, bx + c * 2, by + s * 2, bx - s * r, by + c * r, m.metal)
    px(ctx, bx + s * (r - 1), by - c * (r - 1), '#ffffff')
  }
  fist()
  if (p.atk === 2) stroke(ctx, hx + 7, hy - 8, hx + 11, hy + 2, 1, '#fef9c3')
}

function monsterPose(m: MonsterLook, p: MPose): (ctx: Ctx2D) => void {
  return (ctx) => {
    const b = m.build
    m.back?.(ctx, p, b)
    // Brazo trasero.
    const bsx = b.tx + 2
    const bsy = b.ty + 1 + p.oy
    ostroke(ctx, bsx, bsy, bsx - 2, bsy + 6, b.limb - 1, m.head === 'skull' ? m.skin : m.outfitDark)
    drawLower(ctx, m, p)
    drawTorso(ctx, m, p)
    m.chest?.(ctx, p, b)
    drawHead(ctx, m, p)
    m.top?.(ctx, p, b)
    drawWeapon(ctx, m, p)
  }
}

export function monsterSheet(m: MonsterLook): GeneratedSheet {
  return buildSheet(32, 32, DEFAULT_FRAMES, (anim: AnimName, i: number) => {
    switch (anim) {
      case 'idle':
        return { pose: monsterPose(m, { oy: [0, 0, 1, 1][i] ?? 0, stride: 0, atk: -1, hurt: false }), t: T() }
      case 'walk':
        return { pose: monsterPose(m, { oy: [1, 0, 1, 0][i] ?? 0, stride: [0, 2, 0, -2][i] ?? 0, atk: -1, hurt: false }), t: T() }
      case 'attack':
        return { pose: monsterPose(m, { oy: 0, stride: i === 2 ? 2 : 0, atk: i, hurt: false }), t: T(i === 2 ? 2 : 0) }
      case 'hit':
        return { pose: monsterPose(m, { oy: 0, stride: 0, atk: -1, hurt: true }), t: T(i === 0 ? -2 : -1) }
      case 'death': {
        const sy = [0.85, 0.6, 0.42, 0.3][i] ?? 0.3
        return { pose: monsterPose(m, { oy: 0, stride: 0, atk: -1, hurt: true }), t: T(-i * 2, 0, 1 + i * 0.08, sy, 1 - i * 0.1) }
      }
    }
  })
}

// ---------------------------------------------------------------- Bestiario

const base = {
  outfitLight: '#a8a29e', trim: '#a16207', pants: '#57534e', boots: '#44403c', eye: '#dc2626',
  metal: '#d6d3d1', wood: '#78350f',
}

const LOOKS: Partial<Record<SpriteKey, MonsterLook>> = {
  orc_warlord: {
    ...base, build: BULKY, head: 'orc', lower: 'legs', weapon: 'bigaxe',
    skin: '#4d7c0f', skinShade: '#365314', outfit: '#44403c', outfitDark: '#292524', outfitLight: '#78716c',
    trim: '#a16207', pants: '#292524', boots: '#1c1917', eye: '#ef4444', metal: '#e7e5e4', wood: '#451a03',
    back: (ctx, p) => {
      // Capa roja de caudillo y estandarte del clan.
      otri(ctx, 13, 14 + p.oy, 4, 29, 14, 29, '#991b1b')
      tri(ctx, 12, 16 + p.oy, 8, 27, 12, 27, '#7f1d1d')
      ostroke(ctx, 6, 29, 6, 2, 1, '#451a03')
      otri(ctx, 7, 3, 7, 10, 13, 6, '#991b1b')
      ooval(ctx, 9, 6, 1, 1, '#e7e5e4')
    },
    chest: (ctx, p) => {
      // Peto con cráneo de bestia y hombreras de pinchos.
      ooval(ctx, 17, 18 + p.oy, 2, 2, '#e7e5e4')
      fill(ctx, 16, 18 + p.oy, 1, 1, OUTLINE)
      fill(ctx, 18, 18 + p.oy, 1, 1, OUTLINE)
      ooval(ctx, 23, 15 + p.oy, 3, 2, '#57534e')
      otri(ctx, 22, 13 + p.oy, 24, 13 + p.oy, 23, 8 + p.oy, '#e7e5e4')
      ooval(ctx, 11, 15 + p.oy, 2, 2, '#57534e')
    },
    top: (ctx, p) => {
      // Yelmo con grandes cuernos curvos.
      ooval(ctx, 20, 6 + p.oy, 5, 2, '#57534e', 6 + p.oy)
      fill(ctx, 15, 6 + p.oy, 11, 1, '#a16207')
      ostroke(ctx, 16, 5 + p.oy, 13, 1 + p.oy, 2, '#f5f5f4')
      ostroke(ctx, 13, 1 + p.oy, 12, -1 + p.oy, 1, '#f5f5f4')
      ostroke(ctx, 24, 5 + p.oy, 27, 1 + p.oy, 2, '#f5f5f4')
      ostroke(ctx, 27, 1 + p.oy, 28, -1 + p.oy, 1, '#f5f5f4')
    },
  },
  eclipse_king: {
    ...base, build: NORMAL, head: 'helm', lower: 'legs', weapon: 'sword',
    skin: '#312e81', skinShade: '#1e1b4b', outfit: '#7e22ce', outfitDark: '#4c1d95', outfitLight: '#c084fc',
    trim: '#fde68a', pants: '#1e1b4b', boots: '#0b0718', eye: '#e879f9', metal: '#e879f9', wood: '#fde68a',
    back: (ctx, p) => {
      // Halo de eclipse: disco negro con corona de luz dorada.
      ooval(ctx, 17, 9 + p.oy, 9, 9, '#0b0718', Infinity, '#fde68a')
      for (const [x, y] of [[17, -1], [27, 9], [7, 9], [24, 2], [10, 2]] as const) px(ctx, x, y + p.oy, '#fff7cc')
      // Capa morada real.
      otri(ctx, 13, 14 + p.oy, 5, 29, 14, 29, '#581c87')
      tri(ctx, 12, 17 + p.oy, 9, 28, 12, 28, '#3b0764')
    },
    chest: (ctx, p) => {
      fill(ctx, 13, 17 + p.oy, 9, 1, '#fde68a')
      ooval(ctx, 17, 19 + p.oy, 1, 1, '#e879f9')
      ooval(ctx, 22, 15 + p.oy, 3, 2, '#581c87')
    },
    top: (ctx, p) => {
      // Corona rota.
      fill(ctx, 15, 4 + p.oy, 8, 1, '#fde68a')
      otri(ctx, 15, 4 + p.oy, 17, 4 + p.oy, 16, 0 + p.oy, '#fde68a')
      otri(ctx, 19, 4 + p.oy, 21, 4 + p.oy, 20, 1 + p.oy, '#fde68a')
      px(ctx, 23, 3 + p.oy, '#fde68a')
      px(ctx, 16, 2 + p.oy, '#e879f9')
    },
  },
  chat_boss: {
    ...base, build: BULKY, head: 'hood', lower: 'robe', weapon: 'staff',
    skin: '#c4b5fd', skinShade: '#7c3aed', outfit: '#9146ff', outfitDark: '#5b21b6', outfitLight: '#c4b5fd',
    trim: '#f5f5f4', eye: '#ffffff', metal: '#f5f5f4', wood: '#3b0764',
    back: (ctx, p) => {
      // Burbujas de chat que flotan detrás.
      orect(ctx, 3, 4 + p.oy, 8, 5, '#f5f5f4')
      otri(ctx, 5, 9 + p.oy, 8, 9 + p.oy, 5, 12 + p.oy, '#f5f5f4')
      fill(ctx, 4, 6 + p.oy, 1, 1, '#9146ff')
      fill(ctx, 6, 6 + p.oy, 1, 1, '#9146ff')
      fill(ctx, 8, 6 + p.oy, 1, 1, '#9146ff')
      orect(ctx, 2, 15 - p.oy, 5, 3, '#c4b5fd')
    },
    chest: (ctx, p) => {
      // Emblema de pantalla con dos ojos.
      orect(ctx, 14, 16 + p.oy, 6, 4, '#f5f5f4')
      fill(ctx, 15, 17 + p.oy, 1, 2, '#9146ff')
      fill(ctx, 18, 17 + p.oy, 1, 2, '#9146ff')
    },
    top: (ctx, p) => {
      otri(ctx, 15, 4 + p.oy, 18, 4 + p.oy, 14, -1 + p.oy, '#9146ff')
      otri(ctx, 21, 4 + p.oy, 24, 4 + p.oy, 25, -1 + p.oy, '#9146ff')
    },
  },
  goblin_raider: {
    ...base, build: SHORT, head: 'goblin', lower: 'legs', weapon: 'dagger',
    skin: '#84cc16', skinShade: '#4d7c0f', outfit: '#a16207', outfitDark: '#78350f', outfitLight: '#bef264',
    pants: '#78350f', eye: '#facc15',
    back: (ctx, p) => {
      // Saco de botín.
      ooval(ctx, 11, 21 + p.oy, 4, 4, '#a16207')
      fill(ctx, 10, 17 + p.oy, 3, 1, '#78350f')
      px(ctx, 11, 22 + p.oy, '#fde047')
      px(ctx, 9, 20 + p.oy, '#fde047')
    },
    top: (ctx, p) => {
      ooval(ctx, 19, 8 + p.oy, 4, 1, '#7f1d1d') // gorro rojo
      px(ctx, 13, 15 + p.oy, '#facc15') // aro dorado
    },
  },
  orc_warrior: {
    ...base, build: BULKY, head: 'orc', lower: 'legs', weapon: 'axe',
    skin: '#65a30d', skinShade: '#3f6212', outfit: '#57534e', outfitDark: '#44403c', outfitLight: '#a8a29e',
    trim: '#a16207', pants: '#44403c', eye: '#ef4444',
    chest: (ctx, p) => {
      ostroke(ctx, 12, 16 + p.oy, 21, 22 + p.oy, 1, '#78350f') // correa
      ooval(ctx, 22, 15 + p.oy, 3, 2, '#78716c') // hombrera
      otri(ctx, 21, 13 + p.oy, 23, 13 + p.oy, 22, 9 + p.oy, '#e7e5e4') // pincho
    },
    top: (ctx, p) => {
      // Yelmo de hierro con cuernos.
      ooval(ctx, 20, 6 + p.oy, 5, 2, '#78716c', 6 + p.oy)
      fill(ctx, 15, 6 + p.oy, 11, 1, '#a8a29e')
      otri(ctx, 15, 5 + p.oy, 17, 5 + p.oy, 13, 0 + p.oy, '#f5f5f4')
      otri(ctx, 23, 5 + p.oy, 25, 5 + p.oy, 27, 0 + p.oy, '#f5f5f4')
    },
  },
  orc_berserker: {
    ...base, build: BULKY, head: 'orc', lower: 'legs', weapon: 'bigaxe',
    skin: '#4d7c0f', skinShade: '#365314', outfit: '#4d7c0f', outfitDark: '#365314', outfitLight: '#65a30d',
    trim: '#7f1d1d', pants: '#7f1d1d', eye: '#facc15', metal: '#e5e7eb',
    chest: (ctx, p) => {
      // Pecho desnudo con pintura de guerra y cinturón de calaveras.
      ostroke(ctx, 13, 16 + p.oy, 21, 21 + p.oy, 1, '#dc2626')
      px(ctx, 15, 21 + p.oy, '#f5f5f4')
      px(ctx, 19, 21 + p.oy, '#f5f5f4')
    },
    top: (ctx, p) => {
      // Cresta roja y pintura en la cara.
      for (let i = 0; i < 4; i++) otri(ctx, 16 + i * 2, 5 + p.oy, 18 + i * 2, 5 + p.oy, 17 + i * 2, 1 + p.oy, '#dc2626')
      fill(ctx, 21, 10 + p.oy, 4, 1, '#dc2626')
    },
  },
  skeleton_squire: {
    ...base, build: NORMAL, head: 'skull', lower: 'bones', weapon: 'sword',
    skin: '#e7e5e4', skinShade: '#a8a29e', outfit: '#292524', outfitDark: '#1c1917', outfitLight: '#44403c',
    trim: '#78350f', boots: '#57534e', eye: '#38bdf8', metal: '#a8a29e', wood: '#57534e',
    back: (ctx, p) => {
      // Escudo redondo oxidado.
      ooval(ctx, 10, 20 + p.oy, 4, 4, '#92400e')
      oval(ctx, 10, 20 + p.oy, 1, 1, '#a8a29e')
      px(ctx, 8, 18 + p.oy, '#c2410c')
    },
    chest: (ctx, p) => {
      // Costillas.
      for (let y = 16; y < 21; y += 2) fill(ctx, 15, y + p.oy, 6, 1, '#e7e5e4')
      fill(ctx, 17, 15 + p.oy, 1, 7, '#d6d3d1')
    },
  },
  void_sovereign: {
    ...base, build: BULKY, head: 'helm', lower: 'legs', weapon: 'sword',
    skin: '#1e1b4b', skinShade: '#0b0718', outfit: '#2e1065', outfitDark: '#1e0a3c', outfitLight: '#7c3aed',
    trim: '#fbbf24', pants: '#1e0a3c', boots: '#0b0718', eye: '#fde047', metal: '#c4b5fd', wood: '#fbbf24',
    back: (ctx, p) => {
      // Sol eclipsado tras el trono: disco negro, corona dorada y astillas violetas.
      ooval(ctx, 18, 8 + p.oy, 10, 10, '#05030c', Infinity, '#fbbf24')
      for (const [x, y] of [[18, -3], [29, 8], [7, 8], [26, 0], [10, 0], [26, 16], [10, 16]] as const) px(ctx, x, y + p.oy, '#fff7cc')
      otri(ctx, 13, 14 + p.oy, 3, 30, 14, 30, '#1e0a3c')
      tri(ctx, 12, 17 + p.oy, 7, 29, 12, 29, '#4c1d95')
    },
    chest: (ctx, p) => {
      fill(ctx, 11, 17 + p.oy, 12, 1, '#fbbf24')
      ooval(ctx, 17, 20 + p.oy, 2, 2, '#05030c', Infinity, '#e879f9')
      px(ctx, 17, 20 + p.oy, '#fde047')
    },
    top: (ctx, p) => {
      // Corona de picos fracturados.
      fill(ctx, 14, 4 + p.oy, 11, 1, '#fbbf24')
      otri(ctx, 14, 4 + p.oy, 16, 4 + p.oy, 15, -1 + p.oy, '#fbbf24')
      otri(ctx, 18, 4 + p.oy, 21, 4 + p.oy, 19, -2 + p.oy, '#fbbf24')
      otri(ctx, 23, 4 + p.oy, 25, 4 + p.oy, 24, 0 + p.oy, '#fbbf24')
      px(ctx, 19, 1 + p.oy, '#e879f9')
    },
  },
  void_echo_knight: {
    ...base, build: NORMAL, head: 'helm', lower: 'legs', weapon: 'sword',
    skin: '#a5b4fc', skinShade: '#6366f1', outfit: '#4338ca', outfitDark: '#312e81', outfitLight: '#a5b4fc',
    trim: '#fbbf24', pants: '#312e81', boots: '#1e1b4b', eye: '#f0abfc', metal: '#c7d2fe', wood: '#312e81',
    back: (ctx, p) => {
      // Estela de eco: una silueta translúcida desplazada.
      ooval(ctx, 9, 13 + p.oy, 3, 5, '#6d28d9')
      px(ctx, 8, 11 + p.oy, '#c4b5fd')
      otri(ctx, 14, 15 + p.oy, 8, 26, 15, 25, '#4c1d95')
    },
    chest: (ctx, p) => {
      fill(ctx, 13, 17 + p.oy, 9, 1, '#fbbf24')
      px(ctx, 17, 19 + p.oy, '#f0abfc')
    },
    top: (ctx, p) => {
      otri(ctx, 17, 4 + p.oy, 19, 4 + p.oy, 14, 0 + p.oy, '#a78bfa') // penacho espectral
    },
  },
  void_weaver: {
    ...base, build: NORMAL, head: 'hood', lower: 'robe', weapon: 'staff',
    skin: '#f5d0fe', skinShade: '#c026d3', outfit: '#3b0764', outfitDark: '#2e1065', outfitLight: '#a855f7',
    trim: '#fbbf24', eye: '#fde047', metal: '#f0abfc', wood: '#1e0a3c',
    back: (ctx, p) => {
      // Hilos del Vacío tendidos entre dos orbes.
      ooval(ctx, 5, 9 + p.oy * 2, 1, 1, '#e879f9')
      ooval(ctx, 9, 3 - p.oy, 1, 1, '#fbbf24')
      stroke(ctx, 5, 9 + p.oy * 2, 9, 3 - p.oy, 1, '#a855f7')
    },
    chest: (ctx, p) => {
      fill(ctx, 13, 19 + p.oy, 9, 1, '#fbbf24')
      for (let y = 15; y < 19; y += 2) px(ctx, 17, y + p.oy, '#f0abfc')
    },
  },
  dark_cultist: {
    ...base, build: NORMAL, head: 'hood', lower: 'robe', weapon: 'staff',
    skin: '#e9d5ff', skinShade: '#c4b5fd', outfit: '#7c3aed', outfitDark: '#5b21b6', outfitLight: '#a78bfa',
    trim: '#fbbf24', eye: '#f87171', metal: '#d8b4fe', wood: '#4c1d95',
    chest: (ctx, p) => {
      fill(ctx, 13, 19 + p.oy, 9, 1, '#b91c1c') // fajín
      ooval(ctx, 18, 17 + p.oy, 1, 1, '#f5f5f4') // colgante de calavera
      px(ctx, 18, 17 + p.oy, OUTLINE)
    },
  },
  undead_knight: {
    ...base, build: NORMAL, head: 'helm', lower: 'legs', weapon: 'sword',
    skin: '#9ca3af', skinShade: '#4b5563', outfit: '#4b5563', outfitDark: '#374151', outfitLight: '#9ca3af',
    trim: '#1f2937', pants: '#374151', boots: '#1f2937', eye: '#38bdf8', metal: '#9ca3af', wood: '#1f2937',
    back: (ctx, p) => {
      // Capa hecha jirones.
      otri(ctx, 14, 15 + p.oy, 8, 26, 15, 25, '#7f1d1d')
      ctx.clearRect(9, 24, 1, 2)
      ctx.clearRect(12, 25, 1, 1)
    },
    top: (ctx, p) => {
      otri(ctx, 17, 4 + p.oy, 19, 4 + p.oy, 13, 1 + p.oy, '#7f1d1d') // penacho marchito
    },
  },
  drowned_sailor: {
    ...base, build: NORMAL, head: 'pale', lower: 'legs', weapon: 'sword',
    skin: '#9cc5a1', skinShade: '#6b9a73', outfit: '#e2e8f0', outfitDark: '#1e40af', outfitLight: '#ffffff',
    trim: '#78350f', pants: '#1e3a8a', boots: '#334155', eye: '#fde047', metal: '#cbd5e1', wood: '#ca8a04',
    chest: (ctx, p) => {
      for (let y = 16; y < 22; y += 2) fill(ctx, 13, y + p.oy, 9, 1, '#1e40af') // rayas
      px(ctx, 14, 23 + p.oy, '#15803d') // algas
      px(ctx, 14, 24 + p.oy, '#15803d')
    },
    top: (ctx, p) => {
      // Tricornio con ribete dorado.
      ooval(ctx, 18, 5 + p.oy, 7, 1, '#1c1917')
      ooval(ctx, 18, 3 + p.oy, 4, 2, '#1c1917', 4 + p.oy)
      fill(ctx, 11, 5 + p.oy, 15, 1, '#ca8a04')
      px(ctx, 18, 2 + p.oy, '#f5f5f4')
    },
  },
  tide_naga: {
    ...base, build: NORMAL, head: 'naga', lower: 'tail', weapon: 'trident',
    skin: '#14b8a6', skinShade: '#0f766e', outfit: '#0d9488', outfitDark: '#0f766e', outfitLight: '#99f6e4',
    trim: '#fbbf24', eye: '#fde047', metal: '#fbbf24', wood: '#78350f',
    chest: (ctx, p) => {
      ooval(ctx, 17, 17 + p.oy, 3, 1, '#fbbf24') // peto dorado
      for (let y = 19; y < 23; y += 2) px(ctx, 16, y + p.oy, '#5eead4')
    },
  },
  star_sentinel: {
    ...base, build: NORMAL, head: 'helm', lower: 'legs', weapon: 'spear',
    skin: '#fef3c7', skinShade: '#eab308', outfit: '#fef3c7', outfitDark: '#eab308', outfitLight: '#ffffff',
    trim: '#a5b4fc', pants: '#e0e7ff', boots: '#ca8a04', eye: '#a5b4fc', metal: '#e0e7ff', wood: '#ca8a04',
    back: (ctx, p) => {
      // Alas plateadas.
      otri(ctx, 13, 16 + p.oy, 2, 6 + p.oy, 5, 22 + p.oy, '#ffffff')
      tri(ctx, 12, 17 + p.oy, 5, 12 + p.oy, 7, 20 + p.oy, '#c7d2fe')
      stroke(ctx, 12, 16 + p.oy, 3, 7 + p.oy, 1, '#a5b4fc')
    },
    top: (ctx, p) => {
      ooval(ctx, 18, 1 + p.oy, 4, 0, '#fde047') // halo
      px(ctx, 18, 1 + p.oy, '#fff7cc')
    },
  },
  void_sorcerer: {
    ...base, build: NORMAL, head: 'hood', lower: 'smoke', weapon: 'staff',
    skin: '#e879f9', skinShade: '#a21caf', outfit: '#52525b', outfitDark: '#3f3f46', outfitLight: '#71717a',
    trim: '#d946ef', eye: '#f0abfc', metal: '#e879f9', wood: '#27272a',
    back: (ctx, p) => {
      // Orbes del Vacío flotando.
      ooval(ctx, 6, 10 + p.oy * 2, 1, 1, '#d946ef')
      ooval(ctx, 9, 4 - p.oy, 1, 1, '#a21caf')
    },
    chest: (ctx, p) => {
      fill(ctx, 16, 15 + p.oy, 2, 8, '#a21caf')
      px(ctx, 17, 18 + p.oy, '#f0abfc')
    },
  },
  treasure_goblin: {
    ...base, build: SHORT, head: 'goblin', lower: 'legs', weapon: 'none',
    skin: '#a3e635', skinShade: '#4d7c0f', outfit: '#a16207', outfitDark: '#78350f', outfitLight: '#d9f99d',
    pants: '#3f6212', eye: '#facc15',
    back: (ctx, p) => {
      // Saco enorme lleno de oro.
      ooval(ctx, 10, 18 + p.oy, 6, 6, '#facc15')
      oval(ctx, 8, 16 + p.oy, 2, 2, '#fff7ae')
      fill(ctx, 8, 12 + p.oy, 4, 1, '#a16207')
      px(ctx, 12, 20 + p.oy, '#ca8a04')
      px(ctx, 7, 21 + p.oy, '#ca8a04')
    },
  },
  merchant: {
    ...base, build: NORMAL, head: 'human', lower: 'robe', weapon: 'stick',
    skin: '#f4c39b', skinShade: '#d6a173', outfit: '#6d28d9', outfitDark: '#4c1d95', outfitLight: '#8b5cf6',
    trim: '#facc15', eye: '#78350f', wood: '#a16207',
    back: (ctx, p) => {
      // Mochila enorme con mercancía.
      orect(ctx, 5, 12 + p.oy, 8, 12, '#92400e')
      fill(ctx, 5, 16 + p.oy, 8, 1, '#78350f')
      ooval(ctx, 9, 11 + p.oy, 2, 1, '#facc15')
      px(ctx, 7, 19 + p.oy, '#facc15')
    },
    top: (ctx, p) => {
      // Gorro morado y barba gris.
      ooval(ctx, 18, 5 + p.oy, 5, 2, '#7c3aed', 6 + p.oy)
      ooval(ctx, 20, 13 + p.oy, 3, 2, '#d6d3d1')
    },
  },
}

/** Hoja HD de un monstruo humanoide; null si la clave no está en el bestiario HD. */
export function hdMonsterSheet(key: SpriteKey): GeneratedSheet | null {
  const look = LOOKS[key]
  return look ? monsterSheet(look) : null
}
