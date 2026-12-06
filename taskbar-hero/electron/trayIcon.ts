import { nativeImage, type NativeImage } from 'electron'

const SIZE = 16

/**
 * Genera el ícono de la bandeja en memoria (cuadrado azul con borde, como el héroe provisional)
 * para no depender de archivos de recursos durante la Fase 1.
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
        buffer[i] = 0x80 // B
        buffer[i + 1] = 0x2a // G
        buffer[i + 2] = 0x0f // R
        buffer[i + 3] = 0xff // A
      } else {
        buffer[i] = 0xf6
        buffer[i + 1] = 0x82
        buffer[i + 2] = 0x3b
        buffer[i + 3] = 0xff
      }
    }
  }
  return nativeImage.createFromBitmap(buffer, { width: SIZE, height: SIZE })
}
