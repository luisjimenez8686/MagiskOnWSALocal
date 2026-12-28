import { boxer, GH, GW, onFrame, ring, type FramePaint } from './photoKit'

/** (L5·93) Marco de Pionero: carta de navegación de noche, con la ruta del primer viaje, su bandera y una brújula de latón. */
const NIGHT = ['#101c38', '#142446', '#182b50'] as const
const BRASS = { dark: '#7a4d14', mid: '#c98f2c', lit: '#f7c65a', hot: '#fff0b8' } as const

/** Islas de la carta: centro, radios y si van sobre el margen de arriba o el de abajo. */
const ISLES = [[30, 3, 13, 3], [92, 2, 18, 3], [168, 4, 12, 3], [231, 2, 20, 4], [14, 143, 9, 9], [286, 60, 6, 13], [4, 74, 5, 16]] as const

export const PIONEER_FRAME: FramePaint = {
  base: '#142446', text: '#ffe2a0', sub: '#b9cdf0', ink: '#f7c65a',
  draw: (ctx, stamped) => {
    const b = boxer(ctx)
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x += 2) if (onFrame(x, y)) b(x, y, 2, 1, NIGHT[(x * 7 + y * 13 + ((x * y) >> 3)) % 11 === 0 ? 2 : y > 130 ? 1 : 0])
    // Meridianos y paralelos.
    for (let x = 10; x < GW; x += 20) for (let y = 0; y < GH; y += 2) if (onFrame(x, y)) b(x, y, 1, 1, '#2b4474')
    for (const y of [18, 38, 58, 78, 98, 118, 145]) for (let x = 0; x < GW; x += 2) if (onFrame(x, y)) b(x, y, 1, 1, '#2b4474')
    // Islas con su orilla.
    for (const [cx, cy, rx, ry] of ISLES) {
      for (let j = -ry - 1; j <= ry + 1; j++) for (let i = -rx - 1; i <= rx + 1; i++) {
        const d = Math.hypot(i / (rx + 0.5), j / (ry + 0.5)) + Math.sin(i * 1.3 + cx) * 0.08 + Math.cos(j * 1.7 + cy) * 0.08
        if (d > 1.12 || !onFrame(cx + i, cy + j)) continue
        b(cx + i, cy + j, 1, 1, d > 0.94 ? '#8fd0c8' : d > 0.7 ? '#e6cf96' : j < 0 ? '#79b45c' : '#4f8c4a')
      }
    }
    // Estrellas para orientarse.
    for (let i = 0; i < 34; i++) {
      const x = (i * 73) % GW
      const y = i % 2 === 0 ? (i * 5) % 7 : 133 + ((i * 11) % 25)
      if (x > 52 && x < 248 && y > 136) continue
      b(x, y, 1, 1, i % 3 === 0 ? '#ffffff' : '#8fb0e8')
    }
    ring(b, 0, 1, '#070d1c')
    ring(b, 1, 1, BRASS.lit)
    ring(b, 2, 1, BRASS.dark)
    // Cantoneras de latón con su remache.
    for (const [x, y, sx, sy] of [[5, 3, 1, 1], [294, 3, -1, 1], [5, 134, 1, -1], [294, 134, -1, -1]] as const) {
      for (let k = 0; k < 14; k++) for (let w = 0; w < 4; w++) {
        const c = w === 0 ? BRASS.hot : w === 3 ? BRASS.dark : BRASS.mid
        b(x + sx * k, y + sy * w, 1, 1, c)
        b(x + sx * w, y + sy * k, 1, 1, c)
      }
      b(x + sx, y + sy, 2, 2, BRASS.hot)
    }
    // La ruta: del embarcadero a la bandera.
    for (let k = 0; k < 30; k++) {
      if (k % 3 === 2) continue
      b(17 + k, 150 - Math.round(Math.sin((k / 30) * Math.PI) * 6), 1, 1, '#ff8a5c')
    }
    b(47, 139, 1, 14, '#efe4cc')
    for (let k = 0; k < 5; k++) b(48, 139 + k, 7 - Math.abs(2 - k) - (k === 2 ? 2 : 0), 1, k < 2 ? '#ff9a5c' : '#e2602c')
    // La brújula, donde no estorbe al matasellos.
    if (!stamped) compass(b, 281, 146, 11)
  },
}

function compass(b: (x: number, y: number, w: number, h: number, c: string) => void, x: number, y: number, r: number): void {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const d = Math.hypot(i, j)
    if (d > r + 0.3) continue
    b(x + i, y + j, 1, 1, d > r - 1 ? BRASS.dark : d > r - 2.4 ? (i + j < 0 ? BRASS.hot : BRASS.mid) : '#f4ecd4')
  }
  for (const [i, j] of [[0, -1], [1, 0], [0, 1], [-1, 0]] as const) b(x + i * (r - 4), y + j * (r - 4), 1, 1, '#3a2414')
  // Aguja: la mitad que mira al norte, en rojo.
  for (let k = -6; k <= 6; k++) {
    const w = 2 - Math.abs(k) / 3.2
    for (let s = -Math.floor(w); s <= Math.floor(w); s++) b(x + Math.round(k * 0.5) + s, y - Math.round(k * 0.87), 1, 1, k > 0 ? (s < 0 ? '#ff7a5c' : '#d23c2c') : s < 0 ? '#8aa0c4' : '#4c628c')
  }
  b(x, y, 1, 1, BRASS.hot)
}
