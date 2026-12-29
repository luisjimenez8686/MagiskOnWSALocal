import { emote } from './emotes'
import { embossed, shrinkTo, twice } from './enlarge'
import { SoftImage } from './SoftCanvas'

/** Los tamaños que Windows busca dentro de un `.ico`: barra de tareas, escritorio, instalador y vista grande. */
export const ICON_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256] as const

const SIDE = 24
/** De la luz de arriba a la sombra de abajo: una pieza de ámbar pulido. */
const AMBER: readonly (readonly [number, number, number])[] = [
  [255, 226, 122], [255, 205, 84], [255, 186, 60], [250, 166, 40], [240, 146, 26], [222, 124, 20],
]
const INK: readonly [number, number, number] = [27, 18, 48]

/** Cuánto entra el borde en cada fila contando desde la esquina: así queda redondeada. */
const CORNER = [4, 2, 1, 1] as const
const inset = (y: number): number => CORNER[Math.min(y, SIDE - 1 - y)] ?? 0

function put(img: SoftImage, x: number, y: number, c: readonly [number, number, number]): void {
  const o = (y * SIDE + x) * 4
  img.data[o] = c[0]
  img.data[o + 1] = c[1]
  img.data[o + 2] = c[2]
  img.data[o + 3] = 255
}

/** El icono a 24 px: la cabeza del T. rex sonriente sobre una pieza de ámbar. */
function tile(): SoftImage {
  const img = new SoftImage(SIDE, SIDE)
  const inside = (x: number, y: number): boolean => y >= 0 && y < SIDE && x >= inset(y) && x < SIDE - inset(y)
  for (let y = 0; y < SIDE; y++) {
    for (let x = 0; x < SIDE; x++) {
      if (!inside(x, y)) continue
      const edge = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y - 1) || !inside(x, y + 1)
      const band = Math.min(AMBER.length - 1, Math.floor((y / SIDE) * AMBER.length))
      const lit = !edge && (y === 1 || x === 1 || (y === 2 && x < 9))
      const c = edge ? INK : lit ? ([255, 244, 184] as const) : AMBER[band]
      if (c) put(img, x, y, c)
    }
  }
  const head = emote('af_rexjoy', 18)
  for (let y = 0; y < 18; y++) {
    for (let x = 0; x < 18; x++) {
      const o = (y * 18 + x) * 4
      if ((head.data[o + 3] ?? 0) === 0) continue
      put(img, x + 3, y + 3, [head.data[o] ?? 0, head.data[o + 1] ?? 0, head.data[o + 2] ?? 0])
    }
  }
  return img
}

/** El icono de la aplicación a `size` px: 24 es el dibujo tal cual y los demás salen de ampliarlo suavizado. */
export function appIcon(size: number): SoftImage {
  const small = tile()
  if (size === SIDE) return small
  const big = twice(twice(twice(twice(small))))
  return shrinkTo(size >= 64 ? embossed(big, 12) : big, size, size)
}

/** Un `.ico` con todos los tamaños: mapas de bits de 32 bits hasta 128 px y PNG el de 256, que es lo que admiten NSIS y Windows. */
export function icoFile(png: (img: SoftImage) => Buffer): Buffer {
  const images = ICON_SIZES.map((size) => ({ size, body: size === 256 ? png(appIcon(size)) : bitmap(appIcon(size)) }))
  const head = Buffer.alloc(6 + images.length * 16)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let at = head.length
  images.forEach(({ size, body }, i) => {
    const o = 6 + i * 16
    head[o] = size === 256 ? 0 : size
    head[o + 1] = size === 256 ? 0 : size
    head.writeUInt16LE(1, o + 4)
    head.writeUInt16LE(32, o + 6)
    head.writeUInt32LE(body.length, o + 8)
    head.writeUInt32LE(at, o + 12)
    at += body.length
  })
  return Buffer.concat([head, ...images.map((x) => x.body)])
}

/** Imagen de un `.ico` sin comprimir: cabecera de 40 bytes, filas BGRA de abajo arriba y la máscara de transparencia. */
function bitmap(img: SoftImage): Buffer {
  const { width: w, height: h } = img
  const maskRow = Math.ceil(w / 32) * 4
  const out = Buffer.alloc(40 + w * h * 4 + maskRow * h)
  out.writeUInt32LE(40, 0)
  out.writeInt32LE(w, 4)
  out.writeInt32LE(h * 2, 8)
  out.writeUInt16LE(1, 12)
  out.writeUInt16LE(32, 14)
  out.writeUInt32LE(w * h * 4 + maskRow * h, 20)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = ((h - 1 - y) * w + x) * 4
      const to = 40 + (y * w + x) * 4
      out[to] = img.data[from + 2] ?? 0
      out[to + 1] = img.data[from + 1] ?? 0
      out[to + 2] = img.data[from] ?? 0
      out[to + 3] = img.data[from + 3] ?? 0
      if ((img.data[from + 3] ?? 0) === 0) {
        const m = 40 + w * h * 4 + y * maskRow + (x >> 3)
        out[m] = (out[m] ?? 0) | (0x80 >> (x & 7))
      }
    }
  }
  return out
}
