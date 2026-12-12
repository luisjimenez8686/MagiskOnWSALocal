import { nativeImage, type NativeImage } from 'electron'

const SIZE = 16

/**
 * Genera el ícono de la bandeja en memoria (gota de ámbar con borde oscuro)
 * para no depender de archivos de recursos.
 * `createFromBitmap` espera píxeles en orden BGRA.
 */
export function createTrayIcon(): NativeImage {
  const buffer = Buffer.alloc(SIZE * SIZE * 4)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = (y * SIZE + x) * 4
      const border = x <= 1 || y <= 1 || x >= SIZE - 2 || y >= SIZE - 2
      const eye = y === 5 && (x === 5 || x === 10)
      // BGRA
      if (eye) {
        buffer.writeUInt32BE(0xffffffff, i)
      } else if (border) {
        buffer[i] = 0x21 // B
        buffer[i + 1] = 0x24 // G
        buffer[i + 2] = 0x1a // R
        buffer[i + 3] = 0xff // A
      } else {
        buffer[i] = 0x0b
        buffer[i + 1] = 0x9e
        buffer[i + 2] = 0xf5
        buffer[i + 3] = 0xff
      }
    }
  }
  return nativeImage.createFromBitmap(buffer, { width: SIZE, height: SIZE })
}
