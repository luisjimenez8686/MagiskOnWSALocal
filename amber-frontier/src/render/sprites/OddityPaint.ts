import type { RegionId } from '../../game/sanctuary/Genome'

/**
 * (L4·51–52) Pintura de lo raro de verdad: el Ámbar Cristalino (cuerpo traslúcido con vetas de luz) y las tres
 * adaptaciones regionales (pelaje polar, escama basáltica y tinte bioluminiscente). Trabaja sobre los píxeles de
 * una lámina ya horneada, siempre en coordenadas de su celda: el dibujo va con el cuerpo y no parpadea al andar.
 */

/** Lo que cada píxel sabe de su sitio en el cuerpo: distancia al borde, píxeles hasta el lomo y hasta el vientre. */
interface Body {
  edge: Uint8Array
  up: Uint8Array
  down: Uint8Array
}

function survey(d: Uint8ClampedArray, w: number, h: number, fh: number): Body {
  const n = w * h
  const edge = new Uint8Array(n)
  const up = new Uint8Array(n)
  const down = new Uint8Array(n)
  const solid = (i: number): boolean => (d[i * 4 + 3] ?? 0) > 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    if (!solid(i)) continue
    const above = y % fh === 0 ? 0 : up[i - w] ?? 0
    up[i] = Math.min(255, above + 1)
    const left = x === 0 ? 0 : edge[i - 1] ?? 0
    const top = y === 0 ? 0 : edge[i - w] ?? 0
    edge[i] = Math.min(255, Math.min(left, top) + 1)
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x
    if (!solid(i)) continue
    const below = y % fh === fh - 1 ? 0 : down[i + w] ?? 0
    down[i] = Math.min(255, below + 1)
    const right = x === w - 1 ? 0 : edge[i + 1] ?? 0
    const bottom = y === h - 1 ? 0 : edge[i + w] ?? 0
    edge[i] = Math.min(edge[i] ?? 0, Math.min(right, bottom) + 1)
  }
  return { edge, up, down }
}

function hash(x: number, y: number, s: number): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Ruido de valor suave (0–1). */
function smooth(x: number, y: number, s: number): number {
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  const a = hash(x0, y0, s) * (1 - u) + hash(x0 + 1, y0, s) * u
  const b = hash(x0, y0 + 1, s) * (1 - u) + hash(x0 + 1, y0 + 1, s) * u
  return a * (1 - v) + b * v
}

/** Celdas irregulares: cuánto falta para el borde entre dos (0 = justo encima) y el número de la celda. */
const plate = { gap: 0, id: 0, dx: 0, dy: 0 }
function plates(x: number, y: number, size: number, s: number): void {
  const gx = Math.floor(x / size)
  const gy = Math.floor(y / size)
  let d1 = 1e9
  let d2 = 1e9
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = (gx + i + 0.2 + 0.6 * hash(gx + i, gy + j, s)) * size
    const cy = (gy + j + 0.2 + 0.6 * hash(gx + i, gy + j, s + 1)) * size
    const d = Math.hypot(x - cx, y - cy)
    if (d < d1) {
      d2 = d1
      d1 = d
      plate.id = hash(gx + i, gy + j, s + 2)
      plate.dx = x - cx
      plate.dy = y - cy
    } else if (d < d2) d2 = d
  }
  plate.gap = d2 - d1
}

const mix = (a: number, b: number, k: number): number => a + (b - a) * Math.max(0, Math.min(1, k))

function set(d: Uint8ClampedArray, o: number, r: number, g: number, b: number, a = 255): void {
  d[o] = r
  d[o + 1] = g
  d[o + 2] = b
  d[o + 3] = a
}

/** Contorno: casi negro en todas las láminas. */
const INK = 42
const lumOf = (d: Uint8ClampedArray, o: number): number => 0.299 * (d[o] ?? 0) + 0.587 * (d[o + 1] ?? 0) + 0.114 * (d[o + 2] ?? 0)

/** (L4·51) Ámbar Cristalino. `glow` recibe lo que sigue brillando de noche. */
export function paintCrystal(d: Uint8ClampedArray, glow: Uint8ClampedArray, w: number, h: number, fw: number, fh: number): void {
  const b = survey(d, w, h, fh)
  const size = Math.max(7, fh * 0.13)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const o = i * 4
    if ((d[o + 3] ?? 0) === 0) continue
    const lum = lumOf(d, o)
    if (lum < INK) {
      // El contorno se tuesta: la luz también atraviesa el borde.
      set(d, o, 98, 44, 8)
      continue
    }
    const cx = x % fw
    const cy = y % fh
    const edge = b.edge[i] ?? 0
    const up = b.up[i] ?? 1
    const rel = up / (up + (b.down[i] ?? 1))
    const k = lum / 255
    // Donde el cuerpo es fino pasa más luz; el centro es resina honda y el vientre la recoge.
    const thin = Math.max(0, 1 - (edge - 1) / Math.max(4, fh * 0.09))
    const t = 0.1 + 0.42 * k + 0.4 * thin + 0.22 * Math.max(0, rel - 0.6) * 2 + 0.12 * (smooth(cx / size, cy / size, 5) - 0.5)
    let r = mix(206, 255, t)
    let g = mix(104, 222, t)
    let c = mix(16, 128, t * t)
    let a = 206 + 34 * k
    // Vetas: crestas finas de ruido que se ramifican.
    const wx = cx + 5 * smooth(cx / 9, cy / 9, 11)
    const wy = cy + 5 * smooth(cx / 9, cy / 9, 12)
    const ridge = 1 - Math.abs(2 * smooth(wx / size, wy / (size * 0.8), 7) - 1)
    if (edge > 1 && ridge > 0.93) {
      r = 255
      g = 252
      c = 226
      a = 255
      set(glow, o, 255, 240, 176, 255)
    } else if (edge > 1 && ridge > 0.84) {
      r = mix(r, 255, 0.6)
      g = mix(g, 236, 0.6)
      c = mix(c, 150, 0.6)
      set(glow, o, 250, 190, 84, 130)
    } else if (edge > 2 && hash(cx, cy, 21) > 0.988) {
      // Burbujas atrapadas.
      set(glow, o, 255, 250, 220, 220)
      r = 255
      g = 250
      c = 214
    } else set(glow, o, r, g * 0.86, c * 0.6, 92)
    set(d, o, r, g, c, a)
  }
}

/** (L4·52) Marca de la isla en la que se incubó. Sobre un Ámbar Cristalino (`veil`) deja ver el cristal debajo. */
export function paintRegion(region: RegionId, d: Uint8ClampedArray, glow: Uint8ClampedArray, w: number, h: number, fw: number, fh: number, veil = false): void {
  const b = survey(d, w, h, fh)
  const under = veil ? d.slice() : null
  if (region === 'polar') polar(d, b, w, h, fw, fh)
  else if (region === 'basalt') basalt(d, glow, b, w, h, fw, fh)
  else luminous(d, glow, b, w, h, fw, fh)
  if (!under) return
  const keep = region === 'polar' ? 0.25 : 0.55
  for (let o = 0; o < d.length; o += 4) {
    if ((under[o + 3] ?? 0) === 0 || (glow[o + 3] ?? 0) === 255) continue
    for (let k = 0; k < 3; k++) d[o + k] = mix(d[o + k] ?? 0, under[o + k] ?? 0, keep)
  }
}

/** Pelaje Polar: manto espeso y blanco por el lomo, mechones que asoman del contorno y calzas claras. */
function polar(d: Uint8ClampedArray, b: Body, w: number, h: number, fw: number, fh: number): void {
  const deep = Math.max(3, fh * 0.11)
  const tufts: number[] = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const o = i * 4
    if ((d[o + 3] ?? 0) === 0) continue
    const cx = x % fw
    const cy = y % fh
    const up = b.up[i] ?? 1
    const lum = lumOf(d, o)
    if (up === 1 && cy > 0 && y > 0 && hash(cx, 3, 31) > 0.42) tufts.push(i)
    if (lum < INK) continue
    const k = lum / 255
    // Todo el animal se enfría un poco.
    let r = mix(d[o] ?? 0, 196 + 40 * k, 0.3)
    let g = mix(d[o + 1] ?? 0, 212 + 36 * k, 0.3)
    let c = mix(d[o + 2] ?? 0, 226 + 29 * k, 0.34)
    // El manto termina en mechones desiguales.
    const hem = deep * (0.55 + 0.9 * smooth(cx / 3.2, 0, 33)) + (cx % 3 === 0 ? 1.5 : 0)
    if (up <= hem || (b.down[i] ?? 9) <= hem * 0.28) {
      const strand = hash(cx - Math.floor(cy * 0.6), Math.floor(cy / 3), 35)
      const shade = up <= hem ? 1 - 0.16 * (up / hem) : 0.9
      const v = strand > 0.72 ? 0.86 : strand < 0.2 ? 1.05 : 1
      r = 240 * shade * v
      g = 247 * shade * v
      c = 253 * Math.min(1, shade * v + 0.05)
    }
    set(d, o, r, g, c, d[o + 3] ?? 255)
  }
  for (const i of tufts) {
    const o = i * 4
    set(d, o, 178, 200, 216)
    if ((d[o - w * 4 + 3] ?? 1) === 0) set(d, o - w * 4, 214, 230, 240)
  }
}

/** Escama Basáltica: placas de roca oscura; por las juntas del lomo todavía asoma la brasa. */
function basalt(d: Uint8ClampedArray, glow: Uint8ClampedArray, b: Body, w: number, h: number, fw: number, fh: number): void {
  const size = Math.max(4.5, fh * 0.1)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const o = i * 4
    if ((d[o + 3] ?? 0) === 0) continue
    const lum = lumOf(d, o)
    if (lum < INK) continue
    const cx = x % fw
    const cy = y % fh
    const up = b.up[i] ?? 1
    const rel = up / (up + (b.down[i] ?? 1))
    const k = lum / 255
    plates(cx, cy, size, 41)
    // Cada placa es una columna de basalto con su cara iluminada arriba a la izquierda.
    const facet = 0.86 + 0.24 * plate.id - 0.03 * (plate.dx + plate.dy) / (size / 5)
    const v = (0.5 + 0.75 * k) * facet
    const cover = rel < 0.68 ? 0.8 : 0.42
    let r = mix(d[o] ?? 0, 92 * v, cover)
    let g = mix(d[o + 1] ?? 0, 88 * v, cover)
    let c = mix(d[o + 2] ?? 0, 100 * v, cover)
    if (plate.gap < 0.95 && (b.edge[i] ?? 0) > 1) {
      const heat = smooth(cx / 13, cy / 11, 43) + (rel < 0.45 ? 0.1 : -0.2)
      if (heat > 0.6) {
        const hot = heat > 0.84
        r = 255
        g = hot ? 196 : 122
        c = hot ? 92 : 36
        set(glow, o, r, g, c, 255)
      } else {
        r *= 0.5
        g *= 0.48
        c *= 0.52
      }
    } else if (up === 2) {
      r += 34
      g += 32
      c += 38
    }
    set(d, o, r, g, c, d[o + 3] ?? 255)
  }
}

/** Tinte Bioluminiscente: piel azulada, motas de luz repartidas y la línea del costado a trazos. */
function luminous(d: Uint8ClampedArray, glow: Uint8ClampedArray, b: Body, w: number, h: number, fw: number, fh: number): void {
  const size = Math.max(7.5, fh * 0.16)
  const big = Math.max(1, fh / 62)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x
    const o = i * 4
    if ((d[o + 3] ?? 0) === 0 || lumOf(d, o) < INK) continue
    const cx = x % fw
    const cy = y % fh
    const up = b.up[i] ?? 1
    const down = b.down[i] ?? 1
    const edge = b.edge[i] ?? 0
    const rel = up / (up + down)
    let r = (d[o] ?? 0) * 0.62
    let g = (d[o + 1] ?? 0) * 0.84 + 10
    let c = (d[o + 2] ?? 0) * 0.92 + 40
    const gx = Math.floor(cx / size)
    const gy = Math.floor(cy / size)
    const px = (gx + 0.25 + 0.5 * hash(gx, gy, 51)) * size
    const py = (gy + 0.25 + 0.5 * hash(gx, gy, 52)) * size
    const rad = big * (0.75 + 0.95 * hash(gx, gy, 53))
    const dist = Math.hypot(cx - px, cy - py)
    const line = up + down > fh * 0.16 && Math.abs(up - (up + down) * 0.56) < 0.6 && Math.floor(cx / 2) % 5 < 1
    if (edge > 2 && (dist < rad || line)) {
      r = 176
      g = 255
      c = 246
      set(glow, o, r, g, c, 255)
    } else if (edge > 1 && dist < rad + 1.3 && hash(gx, gy, 54) > 0.35) {
      r = mix(r, 40, 0.62)
      g = mix(g, 206, 0.62)
      c = mix(c, 224, 0.62)
      set(glow, o, 34, 190, 214, 170)
    } else if (rel > 0.5 && down === 2) {
      r = 52
      g = 196
      c = 204
      set(glow, o, r, g, c, 120)
    }
    set(d, o, r, g, c, d[o + 3] ?? 255)
  }
}
