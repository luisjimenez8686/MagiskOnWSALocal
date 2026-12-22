import type { BiomeId } from '../../game/world/biomes'
import { fill, orect } from './hdDraw'
import { createCanvas, ctx2d, px } from './pixelArt'
import { OUTLINE } from './sheet'

/**
 * (L2·1–3) Equipo de bioma que se pone el equipo automáticamente, como el casco de buceo de la Laguna:
 * linterna frontal + mascarilla en la Marisma de Brea, parka térmica con capucha en la Meseta Helada y
 * visor térmico en los Picos de Ceniza. Cada pieza es un lienzo de 40x40 centrado en la cabeza
 * (mismo encuadre que el casco de buceo), horneado una sola vez.
 */
export type GearBiome = 'tar_marsh' | 'frost_plateau' | 'ash_peaks'

export const GEAR_SIZE = 40
const CX = 20
const CY = 19

export function isGearBiome(b: BiomeId): b is GearBiome {
  return b === 'tar_marsh' || b === 'frost_plateau' || b === 'ash_peaks'
}

/** (L3·27) Equipo que lleva el escuadrón en cada bioma (en la Sima, el visor térmico de los Picos). */
export function gearOf(b: BiomeId): GearBiome | null {
  return b === 'geothermal_rift' ? 'ash_peaks' : isGearBiome(b) ? b : null
}

export function bakeBiomeGear(): Readonly<Record<GearBiome, HTMLCanvasElement>> {
  return { tar_marsh: headlampMask(), frost_plateau: parkaHood(), ash_peaks: thermalVisor() }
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
