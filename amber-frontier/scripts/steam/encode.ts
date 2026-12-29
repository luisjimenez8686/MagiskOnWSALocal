import { deflateSync } from 'node:zlib'

/** (L5·91) PNG y JPEG de una imagen RGBA, sin dependencias: lo que pide Steamworks y nada más. */
export interface Raw { readonly data: Uint8ClampedArray; readonly width: number; readonly height: number }

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data])
  let c = 0xffffffff
  for (const b of body) c = (CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8)
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE((c ^ 0xffffffff) >>> 0, body.length + 4)
  return out
}

/** PNG de 8 bits con transparencia. */
export function png({ data, width, height }: Raw): Buffer {
  const head = Buffer.alloc(13)
  head.writeUInt32BE(width, 0)
  head.writeUInt32BE(height, 4)
  head[8] = 8
  head[9] = 6
  const row = width * 4
  const raw = Buffer.alloc((row + 1) * height)
  for (let y = 0; y < height; y++) {
    // Filtro «arriba»: en imágenes ampliadas casi todas las filas repiten la de antes.
    raw[y * (row + 1)] = y === 0 ? 0 : 2
    for (let i = 0; i < row; i++) raw[y * (row + 1) + 1 + i] = ((data[y * row + i] ?? 0) - (y === 0 ? 0 : (data[(y - 1) * row + i] ?? 0))) & 255
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', new Uint8Array(0))])
}

// ---------------------------------------------------------------- JPEG de base (ITU-T T.81), sin submuestreo de color
const ZIGZAG = [0, 1, 8, 16, 9, 2, 3, 10, 17, 24, 32, 25, 18, 11, 4, 5, 12, 19, 26, 33, 40, 48, 41, 34, 27, 20, 13, 6, 7, 14, 21, 28, 35, 42, 49, 56, 57, 50, 43, 36, 29, 22, 15, 23, 30, 37, 44, 51, 58, 59, 52, 45, 38, 31, 39, 46, 53, 60, 61, 54, 47, 55, 62, 63]
const LUMA = [16, 11, 10, 16, 24, 40, 51, 61, 12, 12, 14, 19, 26, 58, 60, 55, 14, 13, 16, 24, 40, 57, 69, 56, 14, 17, 22, 29, 51, 87, 80, 62, 18, 22, 37, 56, 68, 109, 103, 77, 24, 35, 55, 64, 81, 104, 113, 92, 49, 64, 78, 87, 103, 121, 120, 101, 72, 92, 95, 98, 112, 100, 103, 99]
const CHROMA = [17, 18, 24, 47, 99, 99, 99, 99, 18, 21, 26, 66, 99, 99, 99, 99, 24, 26, 56, 99, 99, 99, 99, 99, 47, 66, 99, 99, 99, 99, 99, 99, ...Array.from({ length: 32 }, () => 99)]
/** Tablas de Huffman del anexo K: cuántos códigos hay de cada longitud y qué valores llevan. */
const DC_BITS = [[0, 1, 5, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0], [0, 3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0]] as const
const DC_VALS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const AC_BITS = [[0, 2, 1, 3, 3, 2, 4, 3, 5, 5, 4, 4, 0, 0, 1, 0x7d], [0, 2, 1, 2, 4, 4, 3, 4, 7, 5, 4, 4, 0, 1, 2, 0x77]] as const
const AC_VALS = [
  '01020300041105122131410613516107227114328191a1082342b1c11552d1f02433627282090a161718191a25262728292a3435363738393a434445464748494a535455565758595a636465666768696a737475767778797a838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae1e2e3e4e5e6e7e8e9eaf1f2f3f4f5f6f7f8f9fa',
  '0001020311040521310612415107617113223281081442 91a1b1c109233352f0156272d10a162434e125f11718191a262728292a35363738393a434445464748494a535455565758595a636465666768696a737475767778797a82838485868788898a92939495969798999aa2a3a4a5a6a7a8a9aab2b3b4b5b6b7b8b9bac2c3c4c5c6c7c8c9cad2d3d4d5d6d7d8d9dae2e3e4e5e6e7e8e9eaf2f3f4f5f6f7f8f9fa',
].map((s) => [...Buffer.from(s.replaceAll(' ', ''), 'hex')])

type Codes = readonly (readonly [code: number, length: number] | undefined)[]
function codesOf(bits: readonly number[], vals: readonly number[]): Codes {
  const out: ([number, number] | undefined)[] = []
  let code = 0
  let at = 0
  bits.forEach((n, i) => {
    for (let k = 0; k < n; k++) out[vals[at++] ?? 0] = [code++, i + 1]
    code <<= 1
  })
  return out
}
const COS = Array.from({ length: 64 }, (_, i) => Math.cos((((i >> 3) * 2 + 1) * (i & 7) * Math.PI) / 16) * ((i & 7) === 0 ? Math.SQRT1_2 : 1) * 0.5)

/** Las frecuencias de la imagen, bloque a bloque y en zigzag: lo caro de un JPEG, que no depende de la calidad. */
interface Spectrum { readonly width: number; readonly height: number; readonly blocks: Float32Array }
function spectrum({ data, width, height }: Raw): Spectrum {
  const blocks = new Float32Array(Math.ceil(width / 8) * Math.ceil(height / 8) * 3 * 64)
  const px = new Float64Array(64)
  const mid = new Float64Array(64)
  let to = 0
  for (let by = 0; by < height; by += 8) for (let bx = 0; bx < width; bx += 8) for (let ch = 0; ch < 3; ch++) {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const i = (Math.min(height - 1, by + y) * width + Math.min(width - 1, bx + x)) * 4
      const a = (data[i + 3] ?? 0) / 255
      const r = (data[i] ?? 0) * a
      const g = (data[i + 1] ?? 0) * a
      const b = (data[i + 2] ?? 0) * a
      px[y * 8 + x] = ch === 0 ? 0.299 * r + 0.587 * g + 0.114 * b - 128 : ch === 1 ? -0.168736 * r - 0.331264 * g + 0.5 * b : 0.5 * r - 0.418688 * g - 0.081312 * b
    }
    // Coseno por filas y luego por columnas.
    for (let y = 0; y < 8; y++) for (let u = 0; u < 8; u++) {
      let s = 0
      for (let x = 0; x < 8; x++) s += (px[y * 8 + x] ?? 0) * (COS[x * 8 + u] ?? 0)
      mid[y * 8 + u] = s
    }
    for (let z = 0; z < 64; z++) {
      const at = ZIGZAG[z] ?? 0
      let s = 0
      for (let y = 0; y < 8; y++) s += (mid[y * 8 + (at & 7)] ?? 0) * (COS[y * 8 + (at >> 3)] ?? 0)
      blocks[to++] = s
    }
  }
  return { width, height, blocks }
}

/** JPEG de base con la calidad pedida (1–100). La transparencia cae sobre negro. */
export const jpeg = (img: Raw, quality: number): Buffer => written(spectrum(img), quality)

function written({ width, height, blocks }: Spectrum, quality: number): Buffer {
  const k = quality < 50 ? 5000 / quality : 200 - quality * 2
  const quant = [LUMA, CHROMA].map((t) => t.map((v) => Math.max(1, Math.min(255, Math.floor((v * k + 50) / 100)))))
  const dc = DC_BITS.map((b) => codesOf(b, DC_VALS))
  const ac = AC_BITS.map((b, i) => codesOf(b, AC_VALS[i] ?? []))
  const seg = (mark: number, body: readonly number[]): number[] => [0xff, mark, (body.length + 2) >> 8, (body.length + 2) & 255, ...body]
  const out: number[] = [
    0xff, 0xd8, ...seg(0xe0, [0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]),
    ...quant.flatMap((t, i) => seg(0xdb, [i, ...ZIGZAG.map((z) => t[z] ?? 1)])),
    ...seg(0xc0, [8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x11, 0, 2, 0x11, 1, 3, 0x11, 1]),
    ...[0, 1].flatMap((i) => [...seg(0xc4, [i, ...(DC_BITS[i] ?? []), ...DC_VALS]), ...seg(0xc4, [0x10 | i, ...(AC_BITS[i] ?? []), ...(AC_VALS[i] ?? [])])]),
    ...seg(0xda, [3, 1, 0, 2, 0x11, 3, 0x11, 0, 63, 0]),
  ]
  let acc = 0
  let free = 8
  const emit = (v: number, n: number): void => {
    for (let i = n - 1; i >= 0; i--) {
      acc |= ((v >> i) & 1) << --free
      if (free > 0) continue
      out.push(acc)
      if (acc === 0xff) out.push(0)
      acc = 0
      free = 8
    }
  }
  const code = (t: Codes | undefined, v: number): void => {
    const c = t?.[v]
    if (!c) throw new Error(`JPEG: sin código para ${v}`)
    emit(c[0], c[1])
  }
  const bitsOf = (v: number): number => 32 - Math.clz32(Math.abs(v))
  const last = [0, 0, 0]
  const q = new Int32Array(64)
  const steps = quant.map((t) => ZIGZAG.map((at) => t[at] ?? 1))
  for (let from = 0, ch = 0; from < blocks.length; from += 64, ch = (ch + 1) % 3) {
    const step = steps[ch === 0 ? 0 : 1] ?? []
    for (let z = 0; z < 64; z++) q[z] = Math.round((blocks[from + z] ?? 0) / (step[z] ?? 1))
    const t = ch === 0 ? 0 : 1
    const put = (v: number, n: number): void => { if (n > 0) emit(v < 0 ? v + (1 << n) - 1 : v, n) }
    const diff = (q[0] ?? 0) - (last[ch] ?? 0)
    last[ch] = q[0] ?? 0
    code(dc[t], bitsOf(diff))
    put(diff, bitsOf(diff))
    let end = 63
    while (end > 0 && q[end] === 0) end--
    let run = 0
    for (let z = 1; z <= end; z++) {
      const v = q[z] ?? 0
      if (v === 0) {
        run++
        continue
      }
      for (; run > 15; run -= 16) code(ac[t], 0xf0)
      const n = bitsOf(v)
      code(ac[t], (run << 4) | n)
      put(v, n)
      run = 0
    }
    if (end < 63) code(ac[t], 0)
  }
  while (free < 8) emit(1, 1)
  out.push(0xff, 0xd9)
  return Buffer.from(out)
}

/** El JPEG de mejor calidad que cabe en `max` bytes. */
export function jpegWithin(img: Raw, max: number): { file: Buffer; quality: number } {
  const s = spectrum(img)
  let best: { file: Buffer; quality: number } | null = null
  // A más calidad, más bytes: se busca partiendo por la mitad entre 40 y 95.
  for (let [lo, hi] = [40, 95]; lo <= hi;) {
    const quality = (lo + hi) >> 1
    const file = written(s, quality)
    if (file.length <= max) [best, lo] = [{ file, quality }, quality + 1]
    else hi = quality - 1
  }
  if (!best) throw new Error(`Ni con calidad 40 cabe en ${max} bytes`)
  return best
}
