import type { ClassId } from '../../game/classes/ClassRegistry'
import type { Enchant } from '../../game/items/ItemCatalog'
import type { CapeDef, DyeDef } from '../../game/wardrobe/WardrobeSystem'
import { ENCHANT_OVERLAY, type ArmorStyle, type ArmorVisual, type GearPalette, type WeaponStyle, type WeaponVisual } from '../equipmentVisuals'
import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './hdDraw'
import { HERO_LOOKS, heroSheet, type HeroLook, type HeroPose } from './HdSprites'
import type { GeneratedSheet } from './ProceduralSprites'
import { px, type Ctx2D } from './pixelArt'

/**
 * Paper-Doll de los héroes chibi HD: el aspecto base de la clase (cara con sus 4 expresiones, pelo,
 * capa) con el arma y la armadura equipadas encima. Capas: capa/espalda → piernas → torso →
 * detalle de armadura → cabeza → brazo y arma. Se hornea UNA vez por combinación (ver
 * HeroPaperDollCache); nada de esto corre por frame.
 */

export interface PaperDollSpec {
  classId: ClassId
  weapon: WeaponVisual | null
  armor: ArmorVisual | null
  enchant: Enchant | null
  /** Guardarropa (opcionales): capa, tinte y yelmo oculto. */
  cape?: CapeDef | null
  dye?: DyeDef | null
  hideHelm?: boolean
}

export function paperDollSheet(spec: PaperDollSpec): GeneratedSheet {
  const base: HeroLook = HERO_LOOKS[spec.classId]
  const look: HeroLook = { ...base }
  const armor = spec.armor
  const dye = spec.dye ?? null
  if (armor) {
    const a = applyDyePalette(armor.palette, dye)
    look.outfit = a.primary
    look.outfitDark = a.secondary
    look.outfitLight = a.glow
    look.trim = a.accent
    look.armorDetail = (ctx, p) => drawArmorDetail(ctx, armor.style, a, p)
  } else if (dye) {
    // Sin armadura: el tinte cambia la ropa base (nunca contorno, piel, ojos, pelo ni arma).
    look.outfit = dye.primary
    look.outfitDark = dye.shadow
    look.outfitLight = dye.highlight
    look.trim = dye.trim
  }
  const cape = spec.cape ?? null
  if (cape) {
    look.cape = (ctx, p) => drawCapeLayer(ctx, cape, p)
    // Manto sobre los hombros (delante del torso) para que la capa se lea siempre.
    const detail = look.armorDetail
    look.armorDetail = (ctx, p) => {
      detail?.(ctx, p)
      drawCapeMantle(ctx, cape, p)
    }
  }
  if (spec.hideHelm) look.headwear = (ctx, p) => drawChibiHair(ctx, base, spec.classId, p)
  const weapon = spec.weapon
  if (weapon) {
    const skin = base.skin
    const sleeve = look.outfitDark
    look.weapon = (ctx, p) => drawWeapon(ctx, weapon.style, weapon.palette, p, skin, sleeve, spec.enchant)
  } else if (spec.enchant) {
    // Arma base de la clase con el brillo del encantamiento (no debería darse: el encanto vive en un arma).
    const draw = base.weapon
    look.weapon = (ctx, p) => {
      draw(ctx, p)
      enchantSparks(ctx, 26, 9 + p.oy, spec.enchant)
    }
  }
  return heroSheet(look)
}

/** Tinte sobre la paleta de la armadura: tela/metal y ribete; el brillo pasa a ser el claro del tinte. */
export function applyDyePalette(a: GearPalette, dye: DyeDef | null): GearPalette {
  if (!dye) return a
  return { primary: dye.primary, secondary: dye.shadow, accent: dye.trim, glow: dye.highlight }
}

// ---------------------------------------------------------------- Guardarropa

/** Capa al viento detrás del héroe: tela, pliegue en sombra y ribete inferior. */
export function drawCapeLayer(ctx: Ctx2D, cape: CapeDef, p: HeroPose): void {
  const oy = p.oy
  const sway = p.stride
  // Más amplia que la capa base para asomar por detrás del escudo y del carcaj.
  otri(ctx, 14, 16 + oy, 4 - sway, 29, 17, 28, cape.primary)
  tri(ctx, 13, 18 + oy, 6 - sway, 28, 10, 28, cape.shadow)
  stroke(ctx, 11, 20 + oy, 7 - sway, 27, 1, cape.shadow)
  stroke(ctx, 5 - sway, 28, 16, 28, 1, cape.trim)
  fill(ctx, 13, 17 + oy, 3, 1, cape.trim)
}

/** Manto: cuello de la capa sobre los hombros con broche del color del ribete. */
function drawCapeMantle(ctx: Ctx2D, cape: CapeDef, p: HeroPose): void {
  const oy = p.oy
  orect(ctx, 11, 17 + oy, 4, 4, cape.primary)
  fill(ctx, 11, 20 + oy, 4, 1, cape.shadow)
  fill(ctx, 12, 17 + oy, 9, 1, cape.primary)
  px(ctx, 19, 18 + oy, cape.trim)
  px(ctx, 12, 18 + oy, cape.trim)
}

/** Sin yelmo: pelo chibi de la clase (sus colores de pelo, nunca tintados). */
function drawChibiHair(ctx: Ctx2D, look: HeroLook, classId: ClassId, p: HeroPose): void {
  const oy = p.oy
  // Casquete de pelo con brillo, mechas oscuras y flequillo en picos (no debe leerse como un casco).
  ooval(ctx, 16, 8 + oy, 8, 5, look.hair, 8 + oy)
  for (let x = 9; x <= 23; x++) {
    px(ctx, x, 9 + oy, look.hair)
    if (x % 3 === 1) px(ctx, x, 10 + oy, look.hair)
  }
  px(ctx, 13, 5 + oy, look.hairDark)
  px(ctx, 14, 6 + oy, look.hairDark)
  px(ctx, 18, 6 + oy, look.hairDark)
  px(ctx, 19, 7 + oy, look.hairDark)
  px(ctx, 11, 8 + oy, look.hairDark)
  px(ctx, 17, 4 + oy, '#ffffff')
  px(ctx, 18, 4 + oy, '#ffffff')
  ooval(ctx, 9, 12 + oy, 1, 3, look.hair)
  px(ctx, 9, 14 + oy, look.hairDark)
  if (classId === 'warrior') ooval(ctx, 11, 12 + oy, 2, 4, look.hair)
  if (classId === 'mage') {
    // Cejas blancas pobladas (las del sombrero).
    fill(ctx, 13, 10 + oy, 3, 1, look.hair)
    fill(ctx, 18, 10 + oy, 3, 1, look.hair)
  }
}

// ---------------------------------------------------------------- Armaduras

function drawArmorDetail(ctx: Ctx2D, style: ArmorStyle, a: GearPalette, p: HeroPose): void {
  const oy = p.oy
  switch (style) {
    case 'cloth_tunic':
      // Cuello en V y faja de tela.
      px(ctx, 16, 18 + oy, a.secondary)
      px(ctx, 17, 19 + oy, a.secondary)
      fill(ctx, 12, 22 + oy, 9, 1, a.secondary)
      break
    case 'chainmail':
      // Anillas: retícula de puntos claros.
      for (let y = 19; y <= 22; y += 2) for (let x = 13 + (y % 4 === 1 ? 0 : 1); x <= 20; x += 2) px(ctx, x, y + oy, a.glow)
      break
    case 'ranger_leather':
      // Correa cruzada y hebilla.
      stroke(ctx, 13, 18 + oy, 20, 23 + oy, 1, a.secondary)
      px(ctx, 17, 21 + oy, a.accent)
      break
    case 'kingdom_plate':
    case 'royal_aegis':
      // Hombrera redonda y peto con emblema.
      ooval(ctx, 13, 18 + oy, 2, 2, a.primary)
      px(ctx, 13, 17 + oy, a.glow)
      fill(ctx, 16, 19 + oy, 2, 3, a.accent)
      px(ctx, 15, 20 + oy, a.accent)
      px(ctx, 18, 20 + oy, a.accent)
      if (style === 'royal_aegis') {
        // Gorguera dorada y cruz real.
        fill(ctx, 12, 18 + oy, 9, 1, a.accent)
        px(ctx, 16, 18 + oy, a.glow)
      }
      break
    case 'obsidian_plate':
      // Placas angulosas con vetas de magma.
      otri(ctx, 11, 18 + oy, 15, 18 + oy, 12, 15 + oy, a.primary)
      px(ctx, 14, 21 + oy, a.accent)
      px(ctx, 18, 20 + oy, a.accent)
      px(ctx, 19, 22 + oy, a.accent)
      break
    case 'wyvern_scales':
      // Escamas en filas alternas.
      for (let y = 19; y <= 22; y++) for (let x = 13 + (y % 2); x <= 20; x += 2) px(ctx, x, y + oy, y % 2 === 0 ? a.glow : a.secondary)
      break
    case 'archmage_robe':
      // Estola con runas doradas.
      fill(ctx, 16, 18 + oy, 2, 6, a.accent)
      px(ctx, 16, 20 + oy, a.glow)
      px(ctx, 17, 22 + oy, a.glow)
      break
  }
}

// ---------------------------------------------------------------- Armas

/** Ángulos del tajo cuerpo a cuerpo (reposo, carga, golpe, remate). */
const SWING = [-2.1, -1.1, -0.05, 0.5] as const

function drawWeapon(ctx: Ctx2D, style: WeaponStyle, w: GearPalette, p: HeroPose, skin: string, sleeve: string, enchant: Enchant | null): void {
  switch (style) {
    case 'shortbow':
    case 'longbow':
    case 'elven_bow':
      return drawBow(ctx, style, w, p, skin, sleeve, enchant)
    case 'crossbow':
      return drawCrossbow(ctx, w, p, skin, sleeve, enchant)
    case 'wand':
    case 'staff':
    case 'scepter':
      return drawStaff(ctx, style, w, p, skin, sleeve, enchant)
    case 'tome':
      return drawTome(ctx, w, p, skin, sleeve, enchant)
    default:
      return drawMelee(ctx, style, w, p, skin, sleeve, enchant)
  }
}

function drawMelee(ctx: Ctx2D, style: WeaponStyle, w: GearPalette, p: HeroPose, skin: string, sleeve: string, enchant: Enchant | null): void {
  const a = p.atk < 0 ? -1.2 : (SWING[p.atk] ?? -1.2)
  const hx = 22
  const hy = 21 + p.oy
  const c = Math.cos(a)
  const s = Math.sin(a)
  ostroke(ctx, 19, 19 + p.oy, hx, hy, 3, sleeve)
  const at = (d: number): [number, number] => [hx + c * d, hy + s * d]
  const side = (d: number, o: number): [number, number] => [hx + c * d - s * o, hy + s * d + c * o]
  switch (style) {
    case 'dagger': {
      const [x0, y0] = at(2)
      const [x1, y1] = at(8)
      ostroke(ctx, x0, y0, x1, y1, 1, w.primary)
      ostroke(ctx, ...side(2, -2), ...side(2, 2), 1, w.secondary)
      break
    }
    case 'sword':
    case 'runeblade': {
      ostroke(ctx, ...at(3), ...at(13), 2, w.primary)
      stroke(ctx, ...at(4), ...at(12), 1, w.glow)
      ostroke(ctx, ...side(2, -3), ...side(2, 3), 1, w.accent)
      if (style === 'runeblade') for (const d of [6, 9, 12]) px(ctx, ...at(d), w.accent)
      break
    }
    case 'greatsword': {
      ostroke(ctx, ...at(3), ...at(16), 3, w.primary)
      stroke(ctx, ...at(4), ...at(15), 1, w.glow)
      ostroke(ctx, ...side(2, -4), ...side(2, 4), 1, w.accent)
      px(ctx, ...at(-1), w.accent)
      break
    }
    case 'axe':
    case 'greataxe': {
      const len = style === 'greataxe' ? 14 : 11
      ostroke(ctx, ...at(-1), ...at(len), 1, w.secondary === '#7f1d1d' ? '#78350f' : '#92400e')
      const r = style === 'greataxe' ? 4 : 3
      otri(ctx, ...side(len - r, 0), ...side(len, r + 1), ...side(len - 2 * r, r + 1), w.primary)
      if (style === 'greataxe') otri(ctx, ...side(len - r, 0), ...side(len, -r - 1), ...side(len - 2 * r, -r - 1), w.primary)
      px(ctx, ...side(len - r, r), w.glow)
      break
    }
    case 'hammer': {
      ostroke(ctx, ...at(-1), ...at(12), 1, '#92400e')
      const [cx, cy] = at(12)
      orect(ctx, cx - 3, cy - 2, 6, 4, w.primary)
      fill(ctx, cx - 3, cy - 2, 6, 1, w.glow)
      px(ctx, cx, cy, w.accent)
      break
    }
    default:
      break
  }
  ooval(ctx, hx, hy, 1, 1, skin)
  if (p.atk === 2) stroke(ctx, hx + 8, hy - 8, hx + 12, hy + 2, 1, enchant ? ENCHANT_OVERLAY[enchant].core : '#fef9c3')
  if (enchant) enchantSparks(ctx, ...at(style === 'greatsword' ? 15 : 11), enchant)
}

function drawBow(ctx: Ctx2D, style: WeaponStyle, w: GearPalette, p: HeroPose, skin: string, sleeve: string, enchant: Enchant | null): void {
  const bx = 24
  const tall = style === 'longbow' ? 1 : style === 'shortbow' ? -3 : 0
  const top = 7 - tall + p.oy + (style === 'shortbow' ? 3 : 0)
  const bottom = 29 + Math.min(0, tall) + (style === 'shortbow' ? -3 : 0)
  const bend = style === 'elven_bow' ? 4 : 3
  const pull = p.atk === 0 ? 3 : p.atk === 1 ? 5 : 0
  ostroke(ctx, 19, 19 + p.oy, bx - 1, 19 + p.oy, 2, sleeve)
  let prevX = bx - 1
  let prevY = top
  for (let i = 1; i <= 11; i++) {
    const y = top + ((bottom - top) * i) / 11
    const x = bx - 1 + Math.round(bend * Math.sin((Math.PI * i) / 11))
    ostroke(ctx, prevX, prevY, x, y, 1, w.primary)
    prevX = x
    prevY = y
  }
  // Puntas recurvadas del arco élfico y empuñadura.
  if (style === 'elven_bow') {
    px(ctx, bx - 3, top, w.accent)
    px(ctx, bx - 3, bottom, w.accent)
  }
  px(ctx, bx + bend - 1, 18 + p.oy, w.accent)
  const sx = bx - 1 - pull
  const sy = 18 + p.oy
  stroke(ctx, bx - 1, top, sx, sy, 1, '#e5e7eb')
  stroke(ctx, sx, sy, bx - 1, bottom, 1, '#e5e7eb')
  if (p.atk === 0 || p.atk === 1) {
    stroke(ctx, sx, sy, 30, sy, 1, '#d6d3d1')
    px(ctx, 31, sy, enchant ? ENCHANT_OVERLAY[enchant].core : '#94a3b8')
    ooval(ctx, sx, sy, 1, 1, skin)
  }
  ooval(ctx, bx - 1, 19 + p.oy, 1, 1, skin)
  if (enchant) enchantSparks(ctx, bx + 1, top + 2, enchant)
}

function drawCrossbow(ctx: Ctx2D, w: GearPalette, p: HeroPose, skin: string, sleeve: string, enchant: Enchant | null): void {
  const y = 20 + p.oy
  const recoil = p.atk === 2 ? -1 : 0
  ostroke(ctx, 19, 19 + p.oy, 21, y, 2, sleeve)
  // Culata y tablero horizontales; arco corto vertical en la punta.
  ostroke(ctx, 18 + recoil, y + 1, 29 + recoil, y, 2, '#78350f')
  ostroke(ctx, 27 + recoil, y - 5, 27 + recoil, y + 5, 1, w.primary)
  px(ctx, 27 + recoil, y - 6, w.accent)
  px(ctx, 27 + recoil, y + 6, w.accent)
  stroke(ctx, 27 + recoil, y - 5, 23 + recoil, y, 1, '#e5e7eb')
  stroke(ctx, 23 + recoil, y, 27 + recoil, y + 5, 1, '#e5e7eb')
  if (p.atk !== 2) {
    stroke(ctx, 23 + recoil, y - 1, 30 + recoil, y - 1, 1, w.secondary)
    px(ctx, 31 + recoil, y - 1, enchant ? ENCHANT_OVERLAY[enchant].core : w.glow)
  }
  ooval(ctx, 21, y, 1, 1, skin)
  if (enchant) enchantSparks(ctx, 29, y - 3, enchant)
}

function drawStaff(ctx: Ctx2D, style: WeaponStyle, w: GearPalette, p: HeroPose, skin: string, sleeve: string, enchant: Enchant | null): void {
  const tilt = p.atk === 1 || p.atk === 2 ? 2 : p.atk === 0 ? -1 : 0
  const sx = 23 + tilt
  const short = style === 'wand' ? 10 : style === 'scepter' ? 6 : 0
  const top = 7 + short + p.oy
  const glow = p.atk === 1 || p.atk === 2
  ostroke(ctx, 19, 20 + p.oy, 22, 21 + p.oy, 2, sleeve)
  const bottom = style === 'staff' ? 30 : 24 + p.oy
  ostroke(ctx, 23, bottom, sx, top, 1, w.primary)
  if (style === 'scepter') {
    // Cetro: corona dorada y orbe.
    px(ctx, sx - 2, top - 1, w.accent)
    px(ctx, sx + 2, top - 1, w.accent)
    ooval(ctx, sx, top - 3, 2, 2, glow ? w.glow : w.accent)
  } else if (style === 'wand') {
    ooval(ctx, sx, top - 1, 1, 1, glow ? w.glow : w.accent)
  } else {
    px(ctx, sx - 1, top - 1, '#facc15')
    px(ctx, sx + 1, top - 1, '#facc15')
    ooval(ctx, sx, top - 3, 2, 2, glow ? w.glow : w.accent)
    px(ctx, sx - 1, top - 4, '#ffffff')
  }
  if (glow) {
    px(ctx, sx + 3, top - 6, w.glow)
    px(ctx, sx - 3, top - 5, w.accent)
    px(ctx, sx, top - 7, '#ffffff')
  }
  ooval(ctx, 22, 21 + p.oy, 1, 1, skin)
  if (enchant) enchantSparks(ctx, sx, top - 3, enchant)
}

function drawTome(ctx: Ctx2D, w: GearPalette, p: HeroPose, skin: string, sleeve: string, enchant: Enchant | null): void {
  const lift = p.atk === 1 || p.atk === 2 ? -3 : 0
  const x = 22
  const y = 19 + p.oy + lift
  ostroke(ctx, 19, 20 + p.oy, x, y + 2, 2, sleeve)
  // Libro abierto: tapas, páginas y runa flotante al atacar.
  orect(ctx, x, y - 1, 7, 5, w.primary)
  fill(ctx, x + 1, y, 2, 3, '#fef3c7')
  fill(ctx, x + 4, y, 2, 3, '#fef3c7')
  fill(ctx, x + 3, y - 1, 1, 5, w.secondary)
  px(ctx, x + 1, y + 3, w.accent)
  if (lift !== 0) {
    oval(ctx, x + 3, y - 5, 1, 1, w.accent)
    px(ctx, x + 3, y - 7, w.glow)
    px(ctx, x + 6, y - 4, w.glow)
  }
  ooval(ctx, x, y + 2, 1, 1, skin)
  if (enchant) enchantSparks(ctx, x + 3, y - 3, enchant)
}

/** Brillo del encantamiento: núcleo + 2 chispas (horneado, nunca por frame). */
function enchantSparks(ctx: Ctx2D, x: number, y: number, enchant: Enchant | null): void {
  if (!enchant) return
  const e = ENCHANT_OVERLAY[enchant]
  px(ctx, x, y, e.core)
  px(ctx, x + 1, y - 1, e.edge)
  px(ctx, x - 1, y - 2, e.spark)
  if (enchant === 'lightning') {
    px(ctx, x + 2, y - 3, e.core)
    px(ctx, x + 1, y - 4, e.spark)
  } else if (enchant === 'fire') {
    px(ctx, x, y - 3, e.edge)
  } else {
    px(ctx, x - 2, y, e.edge)
  }
}
