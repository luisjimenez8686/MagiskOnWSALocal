import { MORPH_IDS, REGION_IDS, type MorphId, type RegionId } from '../../game/sanctuary/Genome'
import { SPECIES_IDS, type SpeciesId } from '../../game/speciesCatalog'
import { setTurn, turnOf } from './dinoTurn'
import { alphaSheets, dinoSheets, strikeSheet, type StrikeSheet } from './HdDinosaurs'
import { setGlow } from '../Emissive'
import { paintCrystal, paintRegion } from './OddityPaint'
import { createCanvas, ctx2d } from './pixelArt'
import type { BakedSheet } from './sheet'
import { canvasBytes, SheetCache } from './SheetCache'

/**
 * (16) Morfos y (17) dimorfismo sutil: recolorea la hoja horneada de una especie (una sola vez por
 * combinación) y la guarda en una caché con tope de memoria (se suelta la que lleve más sin usarse). Nunca se llama con valores nuevos por frame:
 * la plantilla del Parque cambia pocas veces y cada variante se reutiliza.
 */
const MB = 1024 * 1024
const cache = new SheetCache<BakedSheet>(40 * MB, (s) => canvasBytes(s.canvas))
const strikes = new SheetCache<StrikeSheet>(12 * MB, (s) => canvasBytes(s.canvas))

/**
 * (L2·12) `pattern` (patternSeed 0–3) da una variación sutil por individuo: 0 es la hoja base; 1 más
 * cálida, 2 más fría y 3 algo más oscura. `park`: a la escala de los recintos del Parque; `alpha` (L4·43): el
 * Alfa del recinto, con su cresta y sus cicatrices; `region` (L4·52): la marca de la isla con cuyo clima se incubó.
 * La clave de la caché es numérica (sin cadenas por frame).
 */
export function variantSheet(id: SpeciesId, rare: boolean, morph: MorphId, female: boolean, pattern = 0, park = false, alpha = false, region: RegionId | null = null): BakedSheet {
  const own = alpha ? alphaSheets(id) : dinoSheets(id, park)
  const base = rare ? own.rare : own.normal
  const pat = pattern & 3
  if (morph === 'normal' && !female && pat === 0 && region === null) return base
  const key = keyOf(id, rare, morph, female, pat, park, alpha, region)
  const hit = cache.get(key)
  if (hit) return hit
  const sheet: BakedSheet = { ...base, canvas: recolor(base.canvas, morph, female, pat, region, base.frameWidth, base.frameHeight) }
  // Al girar lleva los mismos colores: se tiñe igual cada ángulo.
  const turn = turnOf(base.canvas)
  if (turn) setTurn(sheet.canvas, (k) => {
    const img = turn(k)
    return recolor(img, morph, female, pat, region, img.width, img.height)
  })
  return cache.set(key, sheet)
}

function keyOf(id: SpeciesId, rare: boolean, morph: MorphId, female: boolean, pat: number, park: boolean, alpha: boolean, region: RegionId | null): number {
  const where = region === null ? 0 : REGION_IDS.indexOf(region) + 1
  return ((((SPECIES_IDS.indexOf(id) * 4 + where) * 4 + (alpha ? 2 : 0) + (park ? 1 : 0)) * 2 + (rare ? 1 : 0)) * 8 + MORPH_IDS.indexOf(morph)) * 8 + (female ? 4 : 0) + pat
}

/** (L4·44) Posturas de ataque de un individuo del Parque, con sus mismos colores. `park`: a la escala del recinto (los topes amistosos). */
export function variantStrike(id: SpeciesId, rare: boolean, morph: MorphId, female: boolean, pattern: number, alpha: boolean, region: RegionId | null = null, park = true): StrikeSheet {
  const base = strikeSheet(id, rare, park, alpha)
  const pat = pattern & 3
  if (morph === 'normal' && !female && pat === 0 && region === null) return base
  const key = keyOf(id, rare, morph, female, pat, park, alpha, region)
  return strikes.get(key) ?? strikes.set(key, { ...base, canvas: recolor(base.canvas, morph, female, pat, region, base.frameWidth, base.frameHeight) })
}

function recolor(src: HTMLCanvasElement, morph: MorphId, female: boolean, pat: number, region: RegionId | null, fw: number, fh: number): HTMLCanvasElement {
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
      // (L2·12) Variación individual sutil.
      if (pat === 1) {
        r += 10
        b -= 6
      } else if (pat === 2) {
        r -= 6
        b += 10
      } else if (pat === 3) {
        r *= 0.92
        g *= 0.92
        b *= 0.92
      }
    }
    d[i] = Math.max(0, Math.min(255, r))
    d[i + 1] = Math.max(0, Math.min(255, g))
    d[i + 2] = Math.max(0, Math.min(255, b))
  }
  // (L4·51–52) Lo que necesita conocer la forma del cuerpo se pinta después, y su luz propia va aparte.
  if (morph === 'amber_crystal' || region !== null) {
    const glow = ctx.createImageData(c.width, c.height)
    const crystal = morph === 'amber_crystal'
    if (crystal) paintCrystal(d, glow.data, c.width, c.height, fw, fh)
    if (region !== null) paintRegion(region, d, glow.data, c.width, c.height, fw, fh, crystal)
    const g = createCanvas(c.width, c.height)
    ctx2d(g).putImageData(glow, 0, 0)
    setGlow(c, g)
  }
  ctx.putImageData(img, 0, 0)
  return c
}

/** (L5·4) El primer fotograma de una hoja, recortado a lo dibujado: retratos de la Tableta. */
export function sheetPortrait(s: BakedSheet): HTMLCanvasElement {
  const { frameWidth: w, frameHeight: h } = s
  const d = ctx2d(s.canvas).getImageData(0, (s.rows['idle'] ?? 0) * h, w, h).data
  let x0 = w
  let x1 = 0
  let y0 = h
  let y1 = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if ((d[(y * w + x) * 4 + 3] ?? 0) < 40) continue
    x0 = Math.min(x0, x)
    x1 = Math.max(x1, x)
    y0 = Math.min(y0, y)
    y1 = Math.max(y1, y)
  }
  const c = createCanvas(Math.max(1, x1 - x0 + 1), Math.max(1, y1 - y0 + 1))
  ctx2d(c).drawImage(s.canvas, -x0, -y0 - (s.rows['idle'] ?? 0) * h)
  return c
}
