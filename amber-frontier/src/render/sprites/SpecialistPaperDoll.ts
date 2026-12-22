import type { SpecialistId } from '../../game/SpecialistSystem'
import { fill, ooval, orect, ostroke, otri, oval, stroke } from './hdDraw'
import { createCanvas, px, type Ctx2D } from './pixelArt'
import { refineSheet } from './refine'
import { bakeSheet, OUTLINE, type AnimRow, type BakedSheet } from './sheet'

/**
 * Paper-doll de los especialistas: chibi de 32x32 por capas (pierna, torso, cabeza, sombrero,
 * herramienta, gadget) que cambian con los tiers del equipo de campo. Se hornea una vez por
 * combinación (ver SpecialistPaperDollCache) y se refina x2: 64x64 en pantalla, mismo estilo de
 * contorno que el resto del juego.
 */
export const SPECIALIST_ROWS: readonly AnimRow[] = [
  { name: 'idle', count: 4 },
  { name: 'walk', count: 4 },
  { name: 'work', count: 4 },
  { name: 'cheer', count: 2 },
]
export type SpecialistAnim = 'idle' | 'walk' | 'work' | 'cheer'

export type Expression = 'normal' | 'blink' | 'happy' | 'focus' | 'surprised'

export interface GearTiers {
  gear: number
  outfit: number
  gadget: number
  /** (F5·41) Paleta del chaleco (0 = la propia) y sombrero oculto. */
  palette: number
  hideHat: boolean
}

/** (F5·41) 8 paletas del guardarropa: [chaleco, sombra, brillo]; la 0 usa la del especialista. */
export const PALETTES: readonly (readonly [string, string, string] | null)[] = [
  null,
  ['#15803d', '#14532d', '#4ade80'],
  ['#b45309', '#78350f', '#fbbf24'],
  ['#0e7490', '#164e63', '#22d3ee'],
  ['#b91c1c', '#7f1d1d', '#f87171'],
  ['#334155', '#0f172a', '#64748b'],
  ['#a16207', '#713f12', '#fde047'],
  ['#e2e8f0', '#94a3b8', '#ffffff'],
  // (L3·31) Exclusivas de la Tienda de Medallas: Obsidiana y Magma, Hongo Lunar, Medalla de Campo y Ámbar Puro.
  ['#292524', '#0c0a09', '#f97316'],
  ['#6d28d9', '#3b0764', '#67e8f9'],
  ['#166534', '#052e16', '#fbbf24'],
  ['#d97706', '#78350f', '#fef3c7'],
]

interface Pose {
  oy: number
  stride: number
  /** Fase de trabajo 0..3 (-1 sin trabajar). */
  work: number
  cheer: boolean
  face: Expression
  /** Fase del gadget flotante (dron) 0..3. */
  bob: number
}

interface Look {
  skin: string
  skinShade: string
  hair: string
  hairDark: string
  iris: string
  shirt: string
  vest: string
  vestDark: string
  vestLight: string
  pants: string
  boots: string
}

const LOOKS: Readonly<Record<SpecialistId, Look>> = {
  tracker: { skin: '#c68642', skinShade: '#9a6332', hair: '#2b1b12', hairDark: '#140c08', iris: '#3f2a1a', shirt: '#e7e5e4', vest: '#65a30d', vestDark: '#3f6212', vestLight: '#a3e635', pants: '#78716c', boots: '#44403c' },
  vet: { skin: '#f1c27d', skinShade: '#d39e5c', hair: '#7c2d12', hairDark: '#431407', iris: '#166534', shirt: '#5eead4', vest: '#f8fafc', vestDark: '#cbd5e1', vestLight: '#ffffff', pants: '#334155', boots: '#1e293b' },
  photographer: { skin: '#ffdbac', skinShade: '#e7b98a', hair: '#facc15', hairDark: '#a16207', iris: '#1d4ed8', shirt: '#fef3c7', vest: '#b45309', vestDark: '#78350f', vestLight: '#f59e0b', pants: '#57534e', boots: '#292524' },
  paleontologist: { skin: '#8d5524', skinShade: '#6b3e18', hair: '#d6d3d1', hairDark: '#78716c', iris: '#292524', shirt: '#fde68a', vest: '#a16207', vestDark: '#713f12', vestLight: '#ca8a04', pants: '#6b5a45', boots: '#3f2d1d' },
  ranger: { skin: '#e0ac69', skinShade: '#b9854a', hair: '#3b2416', hairDark: '#1f130b', iris: '#14532d', shirt: '#d6c08f', vest: '#475569', vestDark: '#334155', vestLight: '#94a3b8', pants: '#57534e', boots: '#292524' },
  engineer: { skin: '#a96b43', skinShade: '#83502f', hair: '#9a3412', hairDark: '#6b2209', iris: '#0f766e', shirt: '#fed7aa', vest: '#059669', vestDark: '#065f46', vestLight: '#34d399', pants: '#3f4a5a', boots: '#292524' },
}

/** Aspecto con la paleta del guardarropa aplicada (se calcula al hornear, nunca por frame). */
function lookOf(id: SpecialistId, t: GearTiers): Look {
  const base = LOOKS[id]
  const p = PALETTES[t.palette]
  if (!p) return base
  return { ...base, vest: p[0], vestDark: p[1], vestLight: p[2] }
}

/** Color del metal/acento según el tier (gris → plata → azul → violeta → ámbar → oro). */
const TIER_ACCENT = ['#9ca3af', '#d1d5db', '#60a5fa', '#a78bfa', '#f59e0b', '#fde047'] as const
const accent = (tier: number): string => TIER_ACCENT[Math.max(0, Math.min(5, tier))] ?? '#9ca3af'

// ---------------------------------------------------------------- capas

function drawLegs(ctx: Ctx2D, l: Look, t: GearTiers, p: Pose): void {
  const s = p.stride
  ostroke(ctx, 14, 24, 14 - s, 28, 3, l.pants)
  orect(ctx, 12 - s, 28, 4, 2, l.boots)
  ostroke(ctx, 18, 24, 18 + s, 28, 3, l.pants)
  orect(ctx, 17 + s, 28, 4, 2, l.boots)
  // (F5·40) Botas de caña alta con ribete (atuendo 3+).
  if (t.outfit >= 3) {
    fill(ctx, 13 - s, 27, 3, 1, accent(t.outfit))
    fill(ctx, 17 + s, 27, 3, 1, accent(t.outfit))
  }
}

function drawTorso(ctx: Ctx2D, id: SpecialistId, l: Look, t: GearTiers, p: Pose): void {
  const oy = p.oy
  orect(ctx, 12, 18 + oy, 9, 7, l.shirt)
  if (id === 'vet') {
    // Bata de campo: larga, con solapas y bolsillo con bolígrafo.
    orect(ctx, 11, 18 + oy, 11, 9, l.vest)
    fill(ctx, 16, 18 + oy, 1, 9, l.vestDark)
    fill(ctx, 11, 18 + oy, 2, 9, l.vestDark)
    fill(ctx, 14, 18 + oy, 2, 3, l.shirt)
    fill(ctx, 18, 21 + oy, 3, 2, l.vestDark)
    px(ctx, 19, 20 + oy, accent(t.outfit))
    if (t.outfit >= 3) fill(ctx, 11, 26 + oy, 11, 1, accent(t.outfit))
  } else if (id === 'engineer') {
    // (L4·11) Mono de taller con peto y tirantes; más tiers = bolsillo, rodilleras de luz y ribete.
    fill(ctx, 12, 21 + oy, 9, 4, l.vest)
    fill(ctx, 14, 19 + oy, 5, 3, l.vest)
    fill(ctx, 13, 18 + oy, 1, 4, l.vestDark)
    fill(ctx, 19, 18 + oy, 1, 4, l.vestDark)
    fill(ctx, 12, 21 + oy, 1, 4, l.vestDark)
    if (t.outfit >= 1) fill(ctx, 15, 21 + oy, 3, 2, l.vestDark)
    if (t.outfit >= 2) px(ctx, 18, 20 + oy, l.vestLight)
    if (t.outfit >= 3) px(ctx, 16, 20 + oy, accent(t.outfit))
    if (t.outfit >= 4) fill(ctx, 14, 19 + oy, 5, 1, accent(t.outfit))
  } else if (t.outfit >= 1) {
    // Chaleco de campo con bolsillos; más tiers = más bolsillos y ribete.
    fill(ctx, 12, 18 + oy, 3, 7, l.vest)
    fill(ctx, 18, 18 + oy, 3, 7, l.vest)
    fill(ctx, 12, 18 + oy, 1, 7, l.vestDark)
    fill(ctx, 18, 21 + oy, 3, 2, l.vestDark)
    if (t.outfit >= 2) fill(ctx, 12, 21 + oy, 3, 2, l.vestDark)
    if (t.outfit >= 3) px(ctx, 19, 19 + oy, l.vestLight)
    if (t.outfit >= 4) {
      fill(ctx, 12, 18 + oy, 9, 1, accent(t.outfit))
      px(ctx, 13, 19 + oy, accent(t.outfit))
    }
  } else {
    fill(ctx, 12, 18 + oy, 2, 7, l.vestDark)
  }
  fill(ctx, 12, 24 + oy, 9, 1, '#44403c') // cinturón
  px(ctx, 16, 24 + oy, accent(t.outfit))
  // (F5·40) Piezas visibles: bolsa de cinturón (herramienta 2+), funda (herramienta 4+), insignia
  // (gadget 2+), parche de hombro con radio (gadget 4+); el Guardabosques lleva siempre su placa.
  if (t.gear >= 2) orect(ctx, 19, 23 + oy, 2, 2, '#78350f')
  if (t.gear >= 4) px(ctx, 20, 23 + oy, accent(t.gear))
  if (t.gadget >= 2 || id === 'ranger') {
    px(ctx, 14, 20 + oy, id === 'ranger' ? '#fde047' : accent(t.gadget))
    if (id === 'ranger') {
      px(ctx, 13, 20 + oy, '#ca8a04')
      px(ctx, 14, 21 + oy, '#ca8a04')
    }
  }
  if (t.gadget >= 4) fill(ctx, 12, 19 + oy, 1, 2, accent(t.gadget))
}

function drawEyes(ctx: Ctx2D, l: Look, p: Pose): void {
  const y = 11 + p.oy
  for (const x of [14, 19]) {
    switch (p.face) {
      case 'blink':
        fill(ctx, x, y + 1, 2, 1, OUTLINE)
        break
      case 'happy':
        px(ctx, x, y + 2, OUTLINE)
        fill(ctx, x, y + 1, 2, 1, OUTLINE)
        px(ctx, x + 1, y + 2, OUTLINE)
        break
      case 'surprised':
        fill(ctx, x, y, 2, 3, OUTLINE)
        px(ctx, x, y, '#ffffff')
        break
      default:
        fill(ctx, x, y, 2, 1, OUTLINE)
        fill(ctx, x, y + 1, 2, 2, l.iris)
        px(ctx, x, y + 1, '#ffffff')
        if (p.face === 'focus') fill(ctx, x, y, 2, 1, l.hairDark)
    }
  }
}

function drawMouth(ctx: Ctx2D, p: Pose): void {
  const oy = p.oy
  if (p.face === 'happy' || p.cheer) {
    fill(ctx, 16, 15 + oy, 3, 1, OUTLINE)
    fill(ctx, 17, 16 + oy, 1, 1, '#b91c1c')
  } else if (p.face === 'surprised') {
    fill(ctx, 17, 15 + oy, 2, 2, OUTLINE)
  } else if (p.face === 'focus') {
    fill(ctx, 16, 15 + oy, 3, 1, OUTLINE)
  } else {
    px(ctx, 16, 14 + oy, OUTLINE)
    px(ctx, 17, 15 + oy, OUTLINE)
    px(ctx, 18, 15 + oy, OUTLINE)
  }
}

function drawHair(ctx: Ctx2D, id: SpecialistId, l: Look, oy: number): void {
  switch (id) {
    case 'tracker':
      // Trenzas cortas por detrás.
      ooval(ctx, 10, 14 + oy, 2, 4, l.hair)
      break
    case 'vet':
      // Coleta alta.
      ooval(ctx, 9, 9 + oy, 3, 3, l.hair)
      ostroke(ctx, 8, 11 + oy, 7, 16 + oy, 2, l.hair)
      break
    case 'photographer':
      oval(ctx, 11, 13 + oy, 2, 3, l.hair)
      break
    case 'paleontologist':
      // Barba corta canosa (se dibuja tras la cara en faceExtra).
      break
    case 'ranger':
      // Pelo corto por detrás.
      ooval(ctx, 11, 12 + oy, 2, 3, l.hair)
      break
    case 'engineer':
      // Moño bajo cobrizo con un lápiz atravesado.
      ooval(ctx, 9, 13 + oy, 3, 3, l.hair)
      ostroke(ctx, 6, 10 + oy, 10, 13 + oy, 1, '#fbbf24')
      px(ctx, 9, 12 + oy, '#c2571f')
      break
  }
}

/** (F5·41) Sin sombrero: el pelo de cada especialista a la vista. */
function drawBareHair(ctx: Ctx2D, id: SpecialistId, l: Look, oy: number): void {
  ooval(ctx, 16, 6 + oy, 7, 4, l.hair, 7 + oy)
  fill(ctx, 9, 7 + oy, 4, 3, l.hair)
  fill(ctx, 19, 7 + oy, id === 'paleontologist' ? 2 : 4, 1, l.hair)
  px(ctx, 14, 4 + oy, l.hairDark)
  if (id === 'photographer') fill(ctx, 19, 8 + oy, 4, 2, l.hair)
}

function drawHeadwear(ctx: Ctx2D, id: SpecialistId, l: Look, t: GearTiers, oy: number): void {
  const tier = t.outfit
  if (t.hideHat) {
    drawBareHair(ctx, id, l, oy)
    return
  }
  switch (id) {
    case 'ranger': {
      // Sombrero de campaña: ala plana ancha y copa con pellizco; banda con el color del tier.
      fill(ctx, 8, 7 + oy, 17, 2, '#a3895b')
      orect(ctx, 8, 7 + oy, 17, 1, '#8b7349')
      ooval(ctx, 16, 4 + oy, 5, 3, '#b49a68', 6 + oy)
      px(ctx, 16, 1 + oy, '#8b7349')
      fill(ctx, 11, 6 + oy, 11, 1, tier >= 3 ? accent(tier) : '#57534e')
      if (tier >= 5) px(ctx, 13, 5 + oy, '#fde047')
      fill(ctx, 9, 9 + oy, 3, 2, l.hair)
      break
    }
    case 'engineer': {
      // (L4·11) Gafas de soldadura subidas a la frente; el cristal toma el color del tier.
      ooval(ctx, 16, 6 + oy, 7, 4, l.hair, 7 + oy)
      fill(ctx, 9, 7 + oy, 4, 4, l.hair)
      fill(ctx, 20, 7 + oy, 3, 2, l.hair)
      fill(ctx, 13, 3 + oy, 5, 1, '#c2571f')
      fill(ctx, 9, 6 + oy, 15, 2, '#292524')
      for (const x of [13, 18]) {
        orect(ctx, x, 5 + oy, 4, 3, '#57534e')
        fill(ctx, x + 1, 6 + oy, 2, 1, tier === 0 ? '#5eead4' : accent(tier))
        px(ctx, x + 1, 5 + oy, '#ecfeff')
      }
      if (tier >= 3) px(ctx, 11, 6 + oy, accent(tier))
      if (tier >= 5) fill(ctx, 13, 4 + oy, 9, 1, '#fde047')
      break
    }
    case 'tracker':
      if (tier <= 1) {
        // Pañuelo verde.
        ooval(ctx, 16, 6 + oy, 7, 4, '#4d7c0f', 6 + oy)
        fill(ctx, 9, 6 + oy, 15, 2, '#4d7c0f')
        ostroke(ctx, 9, 7 + oy, 6, 10 + oy, 2, '#4d7c0f')
      } else {
        // Gorra con visera hacia delante; tier 4+ con gafas de campo sobre la visera.
        ooval(ctx, 16, 6 + oy, 7, 4, '#3f6212', 6 + oy)
        fill(ctx, 9, 6 + oy, 15, 2, '#3f6212')
        orect(ctx, 20, 7 + oy, 6, 1, '#365314')
        px(ctx, 15, 4 + oy, '#a3e635')
        if (tier >= 4) {
          orect(ctx, 12, 5 + oy, 3, 2, '#1f2937')
          orect(ctx, 17, 5 + oy, 3, 2, '#1f2937')
          px(ctx, 13, 5 + oy, '#7dd3fc')
          px(ctx, 18, 5 + oy, '#7dd3fc')
        }
      }
      fill(ctx, 9, 8 + oy, 3, 3, l.hair)
      break
    case 'vet':
      // Flequillo; con tier 2+ linterna frontal.
      ooval(ctx, 16, 6 + oy, 7, 4, l.hair, 7 + oy)
      fill(ctx, 9, 7 + oy, 4, 3, l.hair)
      fill(ctx, 19, 7 + oy, 4, 1, l.hair)
      if (tier >= 2) {
        fill(ctx, 9, 6 + oy, 15, 1, '#1f2937')
        orect(ctx, 19, 4 + oy, 3, 2, accent(tier))
        px(ctx, 20, 4 + oy, '#fef9c3')
      }
      break
    case 'photographer':
      // Gorra hacia atrás; tier 3+ con gafas de sol en la gorra.
      ooval(ctx, 16, 6 + oy, 7, 4, '#b45309', 6 + oy)
      fill(ctx, 9, 6 + oy, 15, 2, '#b45309')
      orect(ctx, 7, 7 + oy, 4, 1, '#78350f')
      fill(ctx, 19, 8 + oy, 4, 2, l.hair)
      if (tier >= 3) {
        orect(ctx, 13, 4 + oy, 7, 1, '#111827')
        px(ctx, 14, 4 + oy, '#fbbf24')
      }
      break
    case 'paleontologist': {
      // Sombrero de ala ancha; la banda toma el color del tier.
      ooval(ctx, 16, 7 + oy, 12, 2, '#a16207', 8 + oy)
      ooval(ctx, 16, 4 + oy, 6, 4, '#ca8a04', 6 + oy)
      fill(ctx, 10, 6 + oy, 13, 1, accent(tier))
      px(ctx, 13, 2 + oy, '#fde68a')
      break
    }
  }
}

function drawFaceExtra(ctx: Ctx2D, id: SpecialistId, l: Look, oy: number): void {
  if (id === 'paleontologist') {
    fill(ctx, 12, 15 + oy, 9, 2, l.hair)
    fill(ctx, 13, 17 + oy, 7, 1, l.hair)
    fill(ctx, 16, 15 + oy, 3, 1, l.skin)
  }
  if (id === 'engineer') px(ctx, 20, 13 + oy, '#44403c') // tizne del taller
  if (id === 'tracker') fill(ctx, 12, 10 + oy, 1, 1, '#365314') // pintura de camuflaje
}

function drawHead(ctx: Ctx2D, id: SpecialistId, l: Look, t: GearTiers, p: Pose): void {
  const oy = p.oy
  drawHair(ctx, id, l, oy)
  ooval(ctx, 16, 10 + oy, 7, 7, l.skin)
  oval(ctx, 12, 12 + oy, 2, 4, l.skinShade)
  drawHeadwear(ctx, id, l, t, oy)
  drawEyes(ctx, l, p)
  fill(ctx, 12, 14 + oy, 2, 1, '#f9a8a8')
  fill(ctx, 20, 14 + oy, 2, 1, '#f9a8a8')
  drawMouth(ctx, p)
  drawFaceExtra(ctx, id, l, oy)
}

// ---- herramienta principal (ranura `gear`) en el brazo delantero

function frontArm(ctx: Ctx2D, l: Look, sleeve: string, x1: number, y1: number): void {
  ostroke(ctx, 20, 19, x1, y1, 3, sleeve)
  fill(ctx, x1 - 1, y1 - 1, 2, 2, l.skin)
}

/** (L4·11) Exobrazalete de la Bio-Ingeniera: placas de metal del tier y testigo verde. */
function exoBracer(ctx: Ctx2D, x: number, y: number, tier: number): void {
  orect(ctx, x, y, 3, 3, tier === 0 ? '#64748b' : accent(tier))
  px(ctx, x + 1, y + 1, '#34d399')
  if (tier >= 3) px(ctx, x + 2, y, '#ecfeff')
  if (tier >= 5) px(ctx, x, y + 2, '#fff7d6')
}

function drawTool(ctx: Ctx2D, id: SpecialistId, l: Look, t: GearTiers, p: Pose): void {
  const oy = p.oy
  const tier = t.gear
  const sleeve = id === 'vet' ? l.vest : l.shirt
  if (p.cheer) {
    ostroke(ctx, 20, 19 + oy, 24, 12 + oy, 3, sleeve)
    fill(ctx, 23, 10 + oy, 2, 2, l.skin)
    if (id === 'engineer') exoBracer(ctx, 22, 13 + oy, tier)
    return
  }
  const w = p.work
  switch (id) {
    case 'tracker': {
      if (w >= 0) {
        // Prismáticos a los ojos.
        frontArm(ctx, l, sleeve, 21, 13 + oy)
        orect(ctx, 20, 10 + oy, 5, 3, '#1f2937')
        px(ctx, 24, 11 + oy, accent(tier))
        if (w === 2) px(ctx, 25, 10 + oy, '#ffffff')
      } else {
        frontArm(ctx, l, sleeve, 21, 24 + oy)
        orect(ctx, 15, 21 + oy, 4, 2, '#1f2937') // prismáticos al pecho
        px(ctx, 18, 21 + oy, accent(tier))
      }
      break
    }
    case 'vet': {
      // Maletín médico con cruz; al trabajar lo abre y saca la jeringa de calma.
      const bx = w >= 0 ? 22 : 21
      const by = w >= 0 ? 22 + oy : 24 + oy
      frontArm(ctx, l, sleeve, bx, by - 1)
      orect(ctx, bx - 2, by, 6, 4, '#b91c1c')
      fill(ctx, bx, by + 1, 2, 2, '#ffffff')
      fill(ctx, bx - 2, by, 6, 1, accent(tier))
      if (w === 1 || w === 2) ostroke(ctx, bx + 3, by - 2, bx + 6, by - 4, 1, '#bae6fd')
      break
    }
    case 'photographer': {
      // Cámara: con tier 3+ objetivo largo; al trabajar sale el flash.
      frontArm(ctx, l, sleeve, 21, w >= 0 ? 14 + oy : 21 + oy)
      const cy = w >= 0 ? 11 + oy : 19 + oy
      orect(ctx, 19, cy, 5, 4, '#27272a')
      orect(ctx, 24, cy + 1, tier >= 3 ? 4 : 2, 2, '#3f3f46')
      px(ctx, 20, cy, accent(tier))
      if (w === 1) {
        fill(ctx, 28, cy - 1, 2, 2, '#fffbeb')
        px(ctx, 30, cy - 2, '#fef08a')
        px(ctx, 30, cy + 2, '#fef08a')
      }
      break
    }
    case 'ranger': {
      // Radio portátil: al trabajar la lleva a la boca y la linterna barre (tier 3+: linterna).
      const talk = w >= 0
      frontArm(ctx, l, sleeve, 21, talk ? 14 + oy : 23 + oy)
      const ry = talk ? 10 + oy : 20 + oy
      orect(ctx, 20, ry, 3, 5, '#1f2937')
      fill(ctx, 22, ry - 3, 1, 3, '#111827')
      px(ctx, 21, ry + 1, w === 1 || w === 3 ? '#4ade80' : accent(tier))
      if (tier >= 3 && !talk) {
        orect(ctx, 23, ry + 2, 3, 2, '#334155')
        px(ctx, 26, ry + 2, '#fef9c3')
      }
      break
    }
    case 'engineer': {
      // (L4·11) Exobrazalete con soldador; al trabajar saltan chispas.
      const ty = w >= 0 ? (w === 1 || w === 3 ? 20 : 18) + oy : 23 + oy
      frontArm(ctx, l, sleeve, w >= 0 ? 23 : 21, ty)
      exoBracer(ctx, w >= 0 ? 21 : 20, ty - 2, tier)
      if (w >= 0) {
        ostroke(ctx, 24, ty, 27, ty, 1, '#94a3b8')
        px(ctx, 28, ty, '#fef9c3')
        if (w === 1 || w === 3) {
          px(ctx, 30, ty - 2, '#fde047')
          px(ctx, 30, ty + 2, '#fb923c')
          px(ctx, 29, ty + 1, '#fef9c3')
        }
      } else {
        // Llave inglesa en la mano.
        ostroke(ctx, 21, ty + 1, 24, ty + 3, 1, tier >= 3 ? accent(tier) : '#94a3b8')
        px(ctx, 25, ty + 2, '#cbd5e1')
        px(ctx, 24, ty + 4, '#cbd5e1')
      }
      break
    }
    case 'paleontologist': {
      // Piqueta: golpea en la fase de trabajo; tier = color del metal.
      const up = w === 0 || w === 2
      const hx = up ? 22 : 24
      const hy = up ? 12 + oy : 23 + oy
      frontArm(ctx, l, sleeve, 21, up ? 15 + oy : 22 + oy)
      ostroke(ctx, 21, up ? 15 + oy : 22 + oy, hx, hy, 1, '#78350f')
      otri(ctx, hx - 2, hy - 1, hx + 3, hy - 2, hx + 1, hy + 1, accent(tier))
      if (w === 1 || w === 3) {
        px(ctx, 27, 27, '#fde68a')
        px(ctx, 25, 26, '#d6d3d1')
      }
      break
    }
  }
}

// ---- gadget (ranura `gadget`): detrás o encima del personaje

function drawGadgetBack(ctx: Ctx2D, id: SpecialistId, t: GearTiers, p: Pose): void {
  const tier = t.gadget
  const oy = p.oy
  const l = lookOf(id, t)
  // (F5·40) Mochila de campo (atuendo 2+) y saco de dormir enrollado encima (atuendo 4+).
  if (t.outfit >= 2) {
    orect(ctx, 8, 17 + oy, 5, 7, l.vestDark)
    fill(ctx, 9, 19 + oy, 3, 1, l.vest)
    if (t.outfit >= 4) {
      ooval(ctx, 10, 16 + oy, 4, 2, '#65a30d')
      fill(ctx, 9, 16 + oy, 1, 1, accent(t.outfit))
    }
  }
  if (id === 'ranger') {
    // Cuerda enrollada a la cadera; con gadget 3+ mochila de radio con antena.
    ostroke(ctx, 13, 19 + oy, 11, 24 + oy, 3, l.vestDark)
    px(ctx, 11, 25 + oy, l.skin)
    if (tier >= 1) ooval(ctx, 10, 23 + oy, 2, 2, '#d6c08f')
    if (tier >= 3) {
      orect(ctx, 8, 16 + oy, 4, 6, '#334155')
      fill(ctx, 9, 11 + oy, 1, 5, '#111827')
      px(ctx, 9, 10 + oy, '#f87171')
    }
    return
  }
  if (id === 'engineer') {
    // (L4·11) Torreta plegada a la espalda: trípode recogido, cabezal (1+), altavoz (3+) y baliza (5).
    ostroke(ctx, 13, 19 + oy, 11, 24 + oy, 3, l.shirt)
    px(ctx, 11, 25 + oy, l.skin)
    ostroke(ctx, 8, 14 + oy, 8, 25 + oy, 1, '#94a3b8')
    ostroke(ctx, 6, 15 + oy, 7, 25 + oy, 1, '#64748b')
    if (tier >= 1) {
      orect(ctx, 5, 12 + oy, 5, 4, '#334155')
      px(ctx, 6, 13 + oy, '#34d399')
    }
    if (tier >= 2) fill(ctx, 5, 15 + oy, 5, 1, accent(tier))
    if (tier >= 3) ooval(ctx, 5, 13 + oy, 1, 2, '#a7f3d0')
    if (tier >= 5) {
      fill(ctx, 8, 9 + oy, 1, 3, '#94a3b8')
      px(ctx, 8, 8 + oy, '#fde047')
    }
    return
  }
  // Brazo trasero (siempre).
  if (id === 'paleontologist' && tier >= 1) {
    // Maletín de ADN en la mano trasera; tier 3+ con vial brillante.
    ostroke(ctx, 13, 19 + oy, 11, 24 + oy, 3, l.shirt)
    orect(ctx, 7, 24 + oy, 6, 4, '#475569')
    fill(ctx, 9, 23 + oy, 2, 1, '#1f2937')
    px(ctx, 8, 25 + oy, accent(tier))
    if (tier >= 3) fill(ctx, 11, 25 + oy, 1, 2, '#4ade80')
    return
  }
  ostroke(ctx, 13, 19 + oy, 11, 24 + oy, 3, l.vestDark)
  px(ctx, 11, 25 + oy, l.skin)
  if (id === 'tracker' && tier >= 1) {
    // Bolsa de cebos a la cadera y red plegada a la espalda (tier 3+).
    orect(ctx, 10, 23 + oy, 3, 3, '#a16207')
    if (tier >= 3) {
      ooval(ctx, 10, 17 + oy, 2, 3, '#d6d3d1')
      px(ctx, 10, 16 + oy, '#a8a29e')
    }
  }
  if (id === 'vet' && tier >= 1) {
    // Monitor de constantes en la muñeca trasera.
    orect(ctx, 10, 22 + oy, 2, 2, '#0f172a')
    px(ctx, 10, 22 + oy, tier >= 3 ? '#4ade80' : '#22d3ee')
  }
}

function drawDrone(ctx: Ctx2D, t: GearTiers, p: Pose): void {
  if (t.gadget < 1) return
  const y = 3 + (p.bob === 1 || p.bob === 2 ? 1 : 0)
  const x = 5
  stroke(ctx, x - 3, y, x + 3, y, 1, OUTLINE)
  orect(ctx, x - 1, y + 1, 3, 2, '#334155')
  px(ctx, x, y + 2, t.gadget >= 3 ? '#f87171' : '#4ade80')
  fill(ctx, x - 4, y - 1, 2, 1, (p.bob & 1) === 0 ? '#e5e7eb' : '#94a3b8')
  fill(ctx, x + 3, y - 1, 2, 1, (p.bob & 1) === 0 ? '#94a3b8' : '#e5e7eb')
}

function pose(id: SpecialistId, t: GearTiers, p: Pose): (ctx: Ctx2D) => void {
  const l = lookOf(id, t)
  return (ctx) => {
    drawGadgetBack(ctx, id, t, p)
    drawLegs(ctx, l, t, p)
    drawTorso(ctx, id, l, t, p)
    drawHead(ctx, id, l, t, p)
    drawTool(ctx, id, l, t, p)
    if (id === 'photographer') drawDrone(ctx, t, p)
  }
}

function frame(id: SpecialistId, t: GearTiers, anim: string, i: number): (ctx: Ctx2D) => void {
  switch (anim) {
    case 'walk':
      return pose(id, t, { oy: [1, 0, 1, 0][i] ?? 0, stride: [0, 2, 0, -2][i] ?? 0, work: -1, cheer: false, face: 'normal', bob: i })
    case 'work':
      return pose(id, t, { oy: i === 1 ? 1 : 0, stride: 0, work: i, cheer: false, face: i === 3 ? 'happy' : 'focus', bob: i })
    case 'cheer':
      return pose(id, t, { oy: i === 0 ? -1 : 0, stride: 0, work: -1, cheer: true, face: 'happy', bob: i * 2 })
    default:
      return pose(id, t, { oy: [0, 0, 1, 1][i] ?? 0, stride: 0, work: -1, cheer: false, face: i === 3 ? 'blink' : 'normal', bob: i })
  }
}

/** Hornea la hoja de un especialista con su equipo (refinada x2: celdas de 64x64). */
export function specialistSheet(id: SpecialistId, tiers: GearTiers): BakedSheet {
  const raw = bakeSheet(32, 32, SPECIALIST_ROWS, (anim, i) => frame(id, tiers, anim, i), createCanvas)
  const refined = refineSheet(raw, 2)
  return { ...refined, rows: raw.rows }
}

/** Retrato 32x32 sin refinar (pestaña Equipo): primera celda de idle. */
export function specialistPortrait(id: SpecialistId, tiers: GearTiers): HTMLCanvasElement {
  const c = createCanvas(32, 32)
  const ctx = c.getContext('2d')
  if (ctx) {
    ctx.imageSmoothingEnabled = false
    frame(id, tiers, 'idle', 0)(ctx)
  }
  return c
}
