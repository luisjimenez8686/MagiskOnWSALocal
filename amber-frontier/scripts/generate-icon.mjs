// Genera build/icon.png (256x256) con el caballero pixel art, sin dependencias externas.
// Uso: node scripts/generate-icon.mjs
import { writeFileSync, mkdirSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const ART = [
  '................',
  '......kkkk......',
  '.....kHHHHk.....',
  '.....kHhhHk.....',
  '.....khsswk.....',
  '.....khsskk.....',
  '...CCkkkkkk.....',
  '..CCkTTTTTTk.M..',
  '..CCkTTyyTTkM...',
  '..CCkTTTTTTM....',
  '...CktttttTk....',
  '....kkkkkkkk....',
  '.....kLk.kLk....',
  '.....kLk.kLk....',
  '.....kkk.kkk....',
  '................',
]
const PAL = {
  k: [26, 28, 44], H: [226, 232, 240], h: [148, 163, 184], s: [244, 195, 155], w: [255, 255, 255],
  C: [185, 28, 28], T: [37, 99, 235], t: [30, 58, 138], y: [250, 204, 21], L: [51, 65, 85], M: [226, 232, 240],
}
const SIZE = 256
const SCALE = 16
const raw = Buffer.alloc((SIZE * 4 + 1) * SIZE)
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0
  for (let x = 0; x < SIZE; x++) {
    const ch = ART[Math.floor(y / SCALE)]?.[Math.floor(x / SCALE)] ?? '.'
    const c = PAL[ch]
    const i = y * (SIZE * 4 + 1) + 1 + x * 4
    if (c) {
      raw[i] = c[0]; raw[i + 1] = c[1]; raw[i + 2] = c[2]; raw[i + 3] = 255
    }
  }
}
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (buf) => {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type, data) => {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const td = Buffer.concat([Buffer.from(type), data])
  const c = Buffer.alloc(4)
  c.writeUInt32BE(crc(td))
  return Buffer.concat([len, td, c])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8
ihdr[9] = 6
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
])
mkdirSync('build', { recursive: true })
writeFileSync('build/icon.png', png)
console.log('build/icon.png generado')
