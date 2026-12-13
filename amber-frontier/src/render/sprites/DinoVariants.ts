import type { MorphId } from '../../game/sanctuary/Genome'
import type { SpeciesId } from '../../game/speciesCatalog'
import { dinoSheets } from './HdDinosaurs'
import { createCanvas, ctx2d } from './pixelArt'
import type { BakedSheet } from './sheet'

/**
 * (16) Morfos y (17) dimorfismo sutil: recolorea la hoja horneada de una especie (una sola vez por
 * combinación) y la guarda en una caché LRU de tamaño fijo. Nunca se llama con valores nuevos por frame:
 * la plantilla del Parque cambia pocas veces y cada variante se reutiliza.
 */
const LRU_MAX = 32
const cache = new Map<string, BakedSheet>()

export function variantSheet(id: SpeciesId, rare: boolean, morph: MorphId, female: boolean): BakedSheet {
  const base = rare ? dinoSheets(id).rare : dinoSheets(id).normal
  if (morph === 'normal' && !female) return base
  const key = `${id}|${rare ? 1 : 0}|${morph}|${female ? 1 : 0}`
  const hit = cache.get(key)
  if (hit) {
    // Mover al final (más reciente).
    cache.delete(key)
    cache.set(key, hit)
    return hit
  }
  const sheet: BakedSheet = { ...base, canvas: recolor(base.canvas, morph, female) }
  cache.set(key, sheet)
  if (cache.size > LRU_MAX) {
    const oldest = cache.keys().next().value
    if (oldest !== undefined) cache.delete(oldest)
  }
  return sheet
}

function recolor(src: HTMLCanvasElement, morph: MorphId, female: boolean): HTMLCanvasElement {
  const c = createCanvas(src.width, src.height)
  const ctx = ctx2d(c)
  ctx.drawImage(src, 0, 0)
  const img = ctx.getImageData(0, 0, c.width, c.height)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    if ((d[i + 3] ?? 0) === 0) continue
    let r = d[i] ?? 0
    let g = d[i + 1] ?? 0
    let b = d[i + 2] ?? 0
    const lum = 0.299 * r + 0.587 * g + 0.114 * b
    // El contorno (muy oscuro) se conserva en todos los morfos para mantener la lectura del sprite.
    const outline = lum < 42
    if (!outline) {
      switch (morph) {
        case 'albino': {
          const k = 0.55 + (lum / 255) * 0.45
          r = 255 * k
          g = 236 * k
          b = 232 * k
          break
        }
        case 'melanistic':
          r = r * 0.36 + 12
          g = g * 0.36 + 14
          b = b * 0.42 + 24
          break
        case 'amber_gold': {
          const k = lum / 255
          r = 120 + 133 * Math.min(1, k * 1.25)
          g = 70 + 160 * k
          b = 16 + 120 * k * k
          break
        }
        case 'feathered': {
          // Brillo iridiscente: desplaza hacia turquesa y aclara las luces.
          const k = lum / 255
          r = r * 0.55 + 40 * k
          g = g * 0.7 + 110 * k
          b = b * 0.7 + 120 * k
          break
        }
        default:
          break
      }
      if (female) {
        // Dimorfismo sutil: algo más claro y menos saturado.
        const m = (r + g + b) / 3
        r = (r * 0.82 + m * 0.18) * 1.06
        g = (g * 0.82 + m * 0.18) * 1.06
        b = (b * 0.82 + m * 0.18) * 1.06
      }
    }
    d[i] = Math.min(255, r)
    d[i + 1] = Math.min(255, g)
    d[i + 2] = Math.min(255, b)
  }
  ctx.putImageData(img, 0, 0)
  return c
}
