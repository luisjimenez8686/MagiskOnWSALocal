import { bayer, clamp, type RGB } from '../../src/render/art/Painter'
import { SoftImage } from './SoftCanvas'

/** El doble de grande sin escalones: cada píxel mira a sus cuatro vecinos y redondea la esquina que le toca (Scale2x). */
export function twice(a: SoftImage): SoftImage {
  const { width: w, height: h } = a
  const src = new Uint32Array(a.data.buffer, a.data.byteOffset, w * h)
  const out = new SoftImage(w * 2, h * 2)
  const dst = new Uint32Array(out.data.buffer)
  const at = (x: number, y: number): number => src[clamp(y, 0, h - 1) * w + clamp(x, 0, w - 1)] ?? 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const e = at(x, y)
    const [b, d, f, k] = [at(x, y - 1), at(x - 1, y), at(x + 1, y), at(x, y + 1)]
    const o = y * 2 * w * 2 + x * 2
    const open = b !== k && d !== f
    dst[o] = open && d === b ? d : e
    dst[o + 1] = open && b === f ? f : e
    dst[o + w * 2] = open && d === k ? d : e
    dst[o + w * 2 + 1] = open && k === f ? f : e
  }
  return out
}

/** Ampliación entera, píxel a píxel. */
export function times(a: SoftImage, k: number): SoftImage {
  const out = new SoftImage(a.width * k, a.height * k)
  const src = new Uint32Array(a.data.buffer, a.data.byteOffset, a.width * a.height)
  const dst = new Uint32Array(out.data.buffer)
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) dst[y * out.width + x] = src[Math.floor(y / k) * a.width + Math.floor(x / k)] ?? 0
  return out
}

/** Reducción por áreas, con la transparencia bien pesada. */
export function shrinkTo(a: SoftImage, w: number, h: number): SoftImage {
  const out = new SoftImage(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = (x * a.width) / w
    const x1 = ((x + 1) * a.width) / w
    const y0 = (y * a.height) / h
    const y1 = ((y + 1) * a.height) / h
    const s = [0, 0, 0, 0]
    let area = 0
    for (let j = Math.floor(y0); j < y1; j++) for (let i = Math.floor(x0); i < x1; i++) {
      const k = (Math.min(i + 1, x1) - Math.max(i, x0)) * (Math.min(j + 1, y1) - Math.max(j, y0))
      const o = (j * a.width + i) * 4
      const al = ((a.data[o + 3] ?? 0) / 255) * k
      for (let c = 0; c < 3; c++) s[c] = (s[c] ?? 0) + (a.data[o + c] ?? 0) * al
      s[3] = (s[3] ?? 0) + al
      area += k
    }
    const o = (y * w + x) * 4
    const al = s[3] ?? 0
    for (let c = 0; c < 3; c++) out.data[o + c] = al > 0 ? (s[c] ?? 0) / al : 0
    out.data[o + 3] = (al / area) * 255
  }
  return out
}

/** Escala de grises con las luces algo recogidas: así se ve un logro sin conseguir. */
export function greyed(a: SoftImage): SoftImage {
  const out = new SoftImage(a.width, a.height)
  for (let i = 0; i < a.data.length; i += 4) {
    const v = (0.299 * (a.data[i] ?? 0) + 0.587 * (a.data[i + 1] ?? 0) + 0.114 * (a.data[i + 2] ?? 0)) * 0.78 + 8
    out.data[i] = out.data[i + 1] = out.data[i + 2] = v
    out.data[i + 3] = a.data[i + 3] ?? 0
  }
  return out
}

/**
 * Afina el contorno: al ampliar un icono, su borde de un píxel se vuelve una franja negra. Se quita desde fuera lo que quede a más de
 * `keep` px del color, sin tocar los trazos oscuros de dentro.
 */
export function thinned(a: SoftImage, keep: number): SoftImage {
  const { width: w, height: h, data } = a
  const kind = new Uint8Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const o = i * 4
    if ((data[o + 3] ?? 0) < 60) continue
    kind[i] = (data[o] ?? 0) + (data[o + 1] ?? 0) + (data[o + 2] ?? 0) < 130 ? 1 : 2
  }
  const far = (x: number, y: number): boolean => {
    for (let j = -keep; j <= keep; j++) for (let i = -keep; i <= keep; i++) {
      if (i * i + j * j > keep * keep + 1 || x + i < 0 || y + j < 0 || x + i >= w || y + j >= h) continue
      if (kind[(y + j) * w + x + i] === 2) return false
    }
    return true
  }
  const out = new SoftImage(w, h)
  out.data.set(data)
  const seen = new Uint8Array(w * h)
  const queue: number[] = []
  const visit = (x: number, y: number): void => {
    if (x < 0 || y < 0 || x >= w || y >= h) return
    const i = y * w + x
    if (seen[i] || kind[i] === 2 || (kind[i] === 1 && !far(x, y))) return
    seen[i] = 1
    out.data[i * 4 + 3] = 0
    queue.push(i)
  }
  for (let x = 0; x < w; x++) for (const y of [0, h - 1]) visit(x, y)
  for (let y = 0; y < h; y++) for (const x of [0, w - 1]) visit(x, y)
  for (let i = queue.pop(); i !== undefined; i = queue.pop()) {
    const [x, y] = [i % w, Math.floor(i / w)]
    visit(x - 1, y)
    visit(x + 1, y)
    visit(x, y - 1)
    visit(x, y + 1)
  }
  return out
}

/**
 * Volumen para un dibujo plano: la luz entra por arriba a la izquierda. Se mide lo lejos que está cada píxel del borde y se aclara el
 * lado que mira a la luz y se oscurece el contrario, con trama.
 */
export function embossed(a: SoftImage, depth: number): SoftImage {
  const { width: w, height: h, data } = a
  const solid = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && (data[(y * w + x) * 4 + 3] ?? 0) > 60
  const same = (x: number, y: number, o: number): boolean => {
    if (!solid(x, y)) return false
    const p = (y * w + x) * 4
    return Math.abs((data[p] ?? 0) - (data[o] ?? 0)) + Math.abs((data[p + 1] ?? 0) - (data[o + 1] ?? 0)) + Math.abs((data[p + 2] ?? 0) - (data[o + 2] ?? 0)) < 40
  }
  const out = new SoftImage(w, h)
  out.data.set(data)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4
    if (!solid(x, y)) continue
    const dark = (data[o] ?? 0) + (data[o + 1] ?? 0) + (data[o + 2] ?? 0) < 130
    if (dark) continue
    const run = (dx: number, dy: number): number => {
      let k = 1
      while (k <= depth && same(x + dx * k, y + dy * k, o)) k++
      return k - 1
    }
    // Cerca del borde de arriba a la izquierda, luz; cerca del de abajo a la derecha, sombra.
    const l = ((depth - Math.min(run(-1, 0), run(0, -1))) - (depth - Math.min(run(1, 0), run(0, 1)))) / depth
    const t = Math.round((l + (bayer(x, y) - 0.5) * 0.5) * 3) / 3
    const to: RGB = t > 0 ? [255, 248, 224] : [28, 22, 52]
    const k = Math.abs(t) * (t > 0 ? 0.34 : 0.3)
    for (let c = 0; c < 3; c++) out.data[o + c] = (data[o + c] ?? 0) * (1 - k) + (to[c] ?? 0) * k
  }
  return out
}
