import { isOuterBiome, type BiomeId, type OuterBiomeId } from '../../game/world/biomes'
import { fill, orect } from './hdDraw'
import { createCanvas, ctx2d, px } from './pixelArt'
import { OUTLINE } from './sheet'

/**
 * (L2·1–3) Equipo de bioma que se pone el equipo automáticamente, como el casco de buceo de la Laguna:
 * linterna frontal + mascarilla en la Marisma de Brea, parka térmica con capucha en la Meseta Helada y
 * visor térmico en los Picos de Ceniza. Cada pieza es un lienzo de 40x40 centrado en la cabeza
 * (mismo encuadre que el casco de buceo), horneado una sola vez.
 * (L4·24) Islas exteriores: gafas y pañuelo de arena, capa y arnés de dosel, sombrero de botánica con velo,
 * respirador mineral con visera ámbar y gafas espejadas con braga blanca de salar. Las piezas que bajan al torso usan
 * un lienzo más alto con la misma esquina superior izquierda. Sirven a los seis especialistas, Bio-Ingeniera incluida.
 */
export type GearBiome = 'tar_marsh' | 'frost_plateau' | 'ash_peaks' | OuterBiomeId

export const GEAR_SIZE = 40
const CX = 20
const CY = 19

export function isGearBiome(b: BiomeId): b is GearBiome {
  return b === 'tar_marsh' || b === 'frost_plateau' || b === 'ash_peaks' || isOuterBiome(b)
}

/** (L3·27) Equipo que lleva el escuadrón en cada bioma (en la Sima, el visor térmico de los Picos). */
export function gearOf(b: BiomeId): GearBiome | null {
  return b === 'geothermal_rift' ? 'ash_peaks' : isGearBiome(b) ? b : null
}

export function bakeBiomeGear(): Readonly<Record<GearBiome, HTMLCanvasElement>> {
  return {
    tar_marsh: headlampMask(), frost_plateau: parkaHood(), ash_peaks: thermalVisor(),
    ochre_dunes: sandGoggles(), primordial_canopy: canopyHarness(), magnolia_vale: botanistHat(), permian_basin: mineralRespirator(), mirror_salt: saltGoggles(),
  }
}

/** Cinta de la linterna sobre la frente, foco amarillo delante y mascarilla verde sobre boca y nariz. */
function headlampMask(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, GEAR_SIZE)
  const x = ctx2d(c)
  // Cinta elástica.
  fill(x, CX - 13, CY - 7, 25, 3, OUTLINE)
  fill(x, CX - 12, CY - 6, 23, 1, '#3f3f46')
  // Foco.
  orect(x, CX + 9, CY - 9, 6, 6, '#52525b')
  fill(x, CX + 11, CY - 8, 3, 4, '#fde047')
  px(x, CX + 12, CY - 8, '#fefce8')
  // Mascarilla de campo (con pliegues y gomas a la oreja).
  orect(x, CX - 1, CY + 9, 13, 6, '#a7c4a0')
  fill(x, CX, CY + 11, 11, 1, '#86a67f')
  fill(x, CX, CY + 13, 11, 1, '#86a67f')
  fill(x, CX - 7, CY + 9, 6, 1, OUTLINE)
  return c
}

/** Capucha de parka con ribete de piel alrededor de la cara y cuello acolchado. */
function parkaHood(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, GEAR_SIZE)
  const x = ctx2d(c)
  const shell = '#2563eb'
  const shellDark = '#1e40af'
  // Tela de la capucha (detrás de la cabeza y por arriba).
  for (let a = Math.PI * 0.55; a < Math.PI * 2.05; a += 0.03) {
    for (let r = 13; r <= 17; r++) {
      const col = r === 17 ? OUTLINE : r >= 16 ? shellDark : shell
      px(x, Math.round(CX + Math.cos(a) * r), Math.round(CY + Math.sin(a) * r), col)
    }
  }
  // Ribete de piel que enmarca la cara (lado delantero).
  for (let a = -Math.PI * 0.62; a < Math.PI * 0.5; a += 0.04) {
    for (let r = 12; r <= 15; r++) {
      const fur = (Math.round(a * 20) + r) % 3 === 0 ? '#e7e5e4' : '#fafaf9'
      px(x, Math.round(CX + 2 + Math.cos(a) * r * 0.85), Math.round(CY + Math.sin(a) * r), r === 15 ? '#a8a29e' : fur)
    }
  }
  // Cuello acolchado.
  orect(x, CX - 11, CY + 14, 22, 5, shell)
  fill(x, CX - 10, CY + 15, 20, 1, '#60a5fa')
  for (let k = CX - 8; k <= CX + 8; k += 5) fill(x, k, CY + 15, 1, 3, shellDark)
  return c
}

/** Visor térmico: banda ancha sobre los ojos con cristal ámbar y reflejo. */
function thermalVisor(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, GEAR_SIZE)
  const x = ctx2d(c)
  const V = 6
  fill(x, CX - 13, CY - 3 + V, 4, 3, OUTLINE)
  orect(x, CX - 9, CY - 5 + V, 23, 8, '#3f3f46')
  const g = x.createLinearGradient(0, CY - 4 + V, 0, CY + 2 + V)
  g.addColorStop(0, '#fb923c')
  g.addColorStop(1, '#b91c1c')
  x.fillStyle = g
  x.fillRect(CX - 7, CY - 4 + V, 20, 6)
  fill(x, CX - 5, CY - 3 + V, 6, 1, '#fed7aa')
  fill(x, CX + 9, CY - 3 + V, 2, 1, '#fed7aa')
  // Sensor lateral.
  orect(x, CX - 12, CY - 7 + V, 4, 4, '#52525b')
  px(x, CX - 11, CY - 6 + V, '#ef4444')
  return c
}

/** Alto del lienzo de las piezas que llegan al torso. */
const TALL = 62

/** (L4·24) Dunas: gafas estancas de arena y pañuelo ocre anudado, con la punta al viento. */
function sandGoggles(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, GEAR_SIZE)
  const x = ctx2d(c)
  // Correa y montura.
  fill(x, CX - 13, CY + 1, 8, 4, OUTLINE)
  fill(x, CX - 13, CY + 2, 8, 2, '#7c4a22')
  orect(x, CX - 5, CY - 1, 19, 8, '#a16207')
  fill(x, CX - 4, CY, 8, 6, '#1e293b')
  fill(x, CX + 5, CY, 8, 6, '#1e293b')
  fill(x, CX - 3, CY + 1, 6, 4, '#fb923c')
  fill(x, CX + 6, CY + 1, 6, 4, '#fb923c')
  fill(x, CX - 3, CY + 1, 3, 1, '#ffedd5')
  fill(x, CX + 6, CY + 1, 3, 1, '#ffedd5')
  // Pañuelo sobre nariz y boca, con pliegues, y nudo detrás.
  for (let k = 0; k < 9; k++) {
    const w = 23 - Math.round((k * k) / 7)
    fill(x, CX - 9, CY + 8 + k, w + 1, 1, OUTLINE)
    fill(x, CX - 8, CY + 8 + k, w - 1, 1, k % 3 === 1 ? '#c2662a' : '#e08a3e')
  }
  fill(x, CX - 7, CY + 8, 19, 1, '#f5b26b')
  orect(x, CX - 12, CY + 9, 4, 4, '#c2662a')
  orect(x, CX - 17, CY + 11, 6, 3, '#e08a3e')
  px(x, CX - 17, CY + 14, '#c2662a')
  return c
}

/** (L4·24) Dosel: capa ligera impermeable sobre los hombros y arnés de escalada con mosquetón. */
function canopyHarness(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, TALL)
  const x = ctx2d(c)
  const top = CY + 14
  // Capa: cae por la espalda y apenas cubre el hombro.
  for (let k = 0; k < 19; k++) {
    const w = 8 + Math.round(k * 0.28)
    fill(x, CX - 12 - Math.round(k * 0.18), top + k, w + 2, 1, OUTLINE)
    fill(x, CX - 11 - Math.round(k * 0.18), top + k, w, 1, k % 6 === 5 ? '#2f6b3a' : '#4b8f45')
    px(x, CX - 11 - Math.round(k * 0.18), top + k, '#7dbb58')
  }
  fill(x, CX - 15, top + 19, 14, 1, OUTLINE)
  orect(x, CX - 10, top - 1, 19, 3, '#4b8f45')
  fill(x, CX - 9, top - 1, 17, 1, '#7dbb58')
  // Cintas del arnés cruzadas, cinturón y mosquetón.
  for (let k = 0; k < 13; k++) {
    fill(x, CX - 5 + Math.round(k * 0.8), top + 3 + k, 3, 1, '#ea580c')
    fill(x, CX + 6 - Math.round(k * 0.8), top + 3 + k, 3, 1, '#c2410c')
  }
  orect(x, CX - 8, top + 16, 17, 3, '#ea580c')
  fill(x, CX - 7, top + 16, 15, 1, '#fdba74')
  orect(x, CX, top + 8, 4, 5, '#d4d4d8')
  fill(x, CX + 1, top + 9, 2, 3, '#3f3f46')
  // Cinta en la frente con una hoja.
  fill(x, CX - 12, CY - 8, 24, 3, OUTLINE)
  fill(x, CX - 11, CY - 7, 22, 1, '#7dbb58')
  orect(x, CX - 11, CY - 13, 3, 6, '#5d9d4a')
  px(x, CX - 10, CY - 12, '#b6e07c')
  return c
}

/** (L4·24) Magnolias: sombrero de paja con cinta, una magnolia prendida y velo contra el polen. */
function botanistHat(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, GEAR_SIZE)
  const x = ctx2d(c)
  // Velo translúcido por delante de la cara.
  x.globalAlpha = 0.3
  fill(x, CX - 13, CY - 5, 28, 20, '#fdf2f8')
  x.globalAlpha = 0.55
  for (let k = 0; k < 28; k += 4) fill(x, CX - 13 + k, CY - 5, 1, 20, '#ffffff')
  for (let k = 0; k < 28; k += 2) px(x, CX - 13 + k, CY + 15, '#fbcfe8')
  x.globalAlpha = 1
  // Copa redondeada que cubre el tocado propio, cinta y ala ancha.
  for (let k = 0; k < 12; k++) {
    const w = k === 0 ? 16 : k === 1 ? 22 : k < 4 ? 26 : 28
    fill(x, CX - (w >> 1) + 1, CY - 19 + k, w, 1, OUTLINE)
    if (k > 0) fill(x, CX - (w >> 1) + 2, CY - 19 + k, w - 2, 1, k < 3 ? '#f8e2a8' : k > 8 ? '#be185d' : k % 2 ? '#e8c878' : '#dcb964')
  }
  fill(x, CX - 9, CY - 16, 9, 1, '#fdf0c8')
  orect(x, CX - 19, CY - 8, 38, 4, '#e8c878')
  fill(x, CX - 18, CY - 8, 36, 1, '#f8e2a8')
  for (let k = -17; k < 18; k += 4) fill(x, CX + k, CY - 5, 2, 1, '#b98b3a')
  // Flor.
  orect(x, CX + 4, CY - 15, 7, 6, '#f9a8c9')
  fill(x, CX + 6, CY - 16, 3, 8, '#fff1f6')
  fill(x, CX + 7, CY - 13, 2, 2, '#fde047')
  return c
}

/** (L4·24) Pérmico: respirador de doble filtro violeta y visera panorámica ámbar. */
function mineralRespirator(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, GEAR_SIZE)
  const x = ctx2d(c)
  fill(x, CX - 13, CY, 5, 3, OUTLINE)
  fill(x, CX - 12, CY + 10, 6, 2, OUTLINE)
  // Visera curva.
  orect(x, CX - 8, CY - 4, 22, 11, '#3f3f46')
  const g = x.createLinearGradient(0, CY - 3, 0, CY + 6)
  g.addColorStop(0, '#fde68a')
  g.addColorStop(0.5, '#f59e0b')
  g.addColorStop(1, '#b45309')
  x.fillStyle = g
  x.globalAlpha = 0.82
  x.fillRect(CX - 7, CY - 3, 20, 9)
  x.globalAlpha = 1
  fill(x, CX - 5, CY - 2, 8, 1, '#fffbeb')
  fill(x, CX + 9, CY - 1, 2, 4, '#fef3c7')
  // Mascarilla y filtros.
  orect(x, CX - 1, CY + 8, 13, 7, '#52525b')
  fill(x, CX, CY + 8, 11, 1, '#a1a1aa')
  for (let k = 0; k < 3; k++) fill(x, CX + 4, CY + 10 + k * 2, 4, 1, '#27272a')
  orect(x, CX - 6, CY + 9, 6, 6, '#7e22ce')
  fill(x, CX - 5, CY + 10, 4, 1, '#d8b4fe')
  fill(x, CX - 5, CY + 13, 4, 1, '#581c87')
  orect(x, CX + 12, CY + 9, 4, 6, '#7e22ce')
  fill(x, CX + 13, CY + 10, 2, 1, '#d8b4fe')
  return c
}

/** (L4·24) Salar: gafas glaciar espejadas con protector de nariz y braga blanca contra el resplandor. */
function saltGoggles(): HTMLCanvasElement {
  const c = createCanvas(GEAR_SIZE, GEAR_SIZE)
  const x = ctx2d(c)
  // Braga de cuello: cubre barbilla y nuca, con franja turquesa.
  for (let k = 0; k < 8; k++) {
    const w = 25 - Math.round((k * k) / 9)
    fill(x, CX - 12, CY + 10 + k, w + 2, 1, OUTLINE)
    fill(x, CX - 11, CY + 10 + k, w, 1, k === 2 || k === 3 ? '#0ea5e9' : k > 5 ? '#cbd5e1' : '#f8fafc')
  }
  fill(x, CX - 11, CY + 9, 26, 1, OUTLINE)
  for (let k = 0; k < 24; k += 4) px(x, CX - 9 + k, CY + 13, '#e0f2fe')
  // Gafas espejadas: cielo, horizonte y sal; cinta y protector de nariz.
  fill(x, CX - 13, CY, 9, 4, OUTLINE)
  fill(x, CX - 13, CY + 1, 8, 2, '#0ea5e9')
  orect(x, CX - 5, CY - 2, 19, 8, '#f8fafc')
  for (const lx of [CX - 4, CX + 5]) {
    fill(x, lx, CY - 1, 8, 6, OUTLINE)
    fill(x, lx, CY - 1, 8, 3, '#38bdf8')
    fill(x, lx, CY + 2, 8, 1, '#ffffff')
    fill(x, lx, CY + 3, 8, 2, '#c4b5fd')
    fill(x, lx + 1, CY - 1, 3, 1, '#e0f2fe')
  }
  orect(x, CX + 3, CY + 6, 3, 2, '#f8fafc')
  return c
}
