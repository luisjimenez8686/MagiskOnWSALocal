import {
  AMBER, B, BONE, BONE_SHADE, boulder, CONCRETE, CONCRETE_DARK, CONCRETE_LIGHT, flag, frond, H, seeded, speckle, STEEL, STEEL_LIGHT, VOID, W, window2,
  WOOD, WOOD_DARK, type BiomePalette, type Ctx, type Rand,
} from './DestinationKit'
import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { px } from './sprites/pixelArt'

/**
 * (L4·27) Cinco destinos nuevos, a escala del equipo (62 px = 1,75 m):
 * - Fosa de Fósiles Colosal: excavación en terrazas con un saurópodo de costillas más altas que una persona;
 * - Torre de Radio en Ruinas: patas de celosía que salen de la franja, tramo caído y caseta de transmisión;
 * - Geoda de Ámbar Gigante: peñasco de 3 m partido en dos, con cristales e inclusiones;
 * - Estación Meteorológica: cabina con radomo, veleta, garita meteorológica a la altura del pecho y globo sonda;
 * - Muelle Hundido (solo Laguna): pilotes, tablones rotos y una barca de 3 m con su ancla.
 */

const ROPE = '#d8b478'
const OUT = '#1a1c2c'

function crate(g: Ctx, x: number, w: number, h: number, y = B): void {
  orect(g, x, y - h, w, h, WOOD)
  fill(g, x, y - h, w, 2, '#b48a55')
  stroke(g, x + 1, y - h + 2, x + w - 2, y - 2, 1, WOOD_DARK)
  stroke(g, x + w - 2, y - h + 2, x + 1, y - 2, 1, WOOD_DARK)
}

// ------------------------------------------------------------------ Fosa de Fósiles Colosal

/** Terraza excavada: borde irregular, estratos horizontales y luz en el canto. */
function terrace(g: Ctx, x0: number, x1: number, top: number, p: BiomePalette, r: Rand, k: number): void {
  for (let x = x0; x < x1; x++) {
    // El borde izquierdo es un talud: la tierra cae hacia el equipo, no se corta a plomo.
    const slope = Math.max(0, 30 - (x - x0)) ** 1.25 * 0.95
    const y = Math.min(B, top + Math.round(Math.sin(x * 0.11 + k) * 1.4 + Math.sin(x * 0.37 + k) * 0.8 + slope))
    fill(g, x, y, 1, B - y + 1, k % 2 ? p.dirt : p.rock)
    fill(g, x, y, 1, 3, p.dirtLight)
    for (let yy = y + 9; yy < B; yy += 9) if ((x + yy) % 13 > 2) px(g, x, yy + Math.round(Math.sin(x * 0.09 + yy)), p.dark)
  }
  for (let i = 0; i < 14; i++) px(g, x0 + 32 + r() * (x1 - x0 - 32), top + 5 + r() * (B - top - 6), p.light)
}

export function pit(g: Ctx, p: BiomePalette, explored: boolean): void {
  const r = seeded(51)
  terrace(g, 26, W, 26, p, r, 1)
  terrace(g, 10, 262, 58, p, r, 2)
  // Pared oscura del corte donde asoma el esqueleto.
  for (let x = 52; x < 236; x++) {
    const y = 40 + Math.round(((x - 144) / 92) ** 2 * 26)
    fill(g, x, y, 1, 100 - y, p.dark)
  }
  speckle(g, r, 420, 26, 26, W, B, [p.light, p.dark, p.dirtLight])
  // Columna vertebral arqueada y costillas (≈ 45 px: 1,3 m en el flanco, a medio desenterrar).
  const spine = (t: number): readonly [number, number] => [66 + t * 158, 58 - Math.sin(t * Math.PI * 0.9 + 0.25) * 13]
  for (let i = 0; i < 9; i++) {
    const [x, y] = spine(0.2 + i * 0.075)
    const h = 40 - Math.abs(4 - i) * 4
    ostroke(g, x, y + 2, x + 7, y + h * 0.55, 2, BONE)
    ostroke(g, x + 7, y + h * 0.55, x + 4, y + h, 2, BONE_SHADE)
    px(g, x + 1, y + 6, '#fffaf0')
  }
  for (let i = 0; i <= 26; i++) {
    const [x, y] = spine(i / 26)
    const s = 3 - Math.abs(13 - i) / 9
    ooval(g, x, Math.round(y), Math.max(1, Math.round(s)), Math.max(1, Math.round(s)), BONE)
    if (i > 3 && i < 23 && i % 2 === 0) stroke(g, x, y - s, x - 1, y - s - 4, 1, BONE_SHADE)
  }
  // Fémur de pie junto al corte: más alto que una persona.
  ostroke(g, 246, 46, 250, B - 14, 7, BONE)
  ooval(g, 243, 44, 6, 5, BONE)
  ooval(g, 251, 43, 5, 5, BONE)
  ooval(g, 247, B - 12, 6, 4, BONE)
  ooval(g, 255, B - 12, 5, 4, BONE)
  fill(g, 245, 50, 2, 44, '#fffaf0')
  // Suelo de la excavación con cuadrícula de cordel.
  for (let x = 0; x < W; x++) {
    const y = 100 + Math.round(Math.sin(x * 0.07) * 1.2)
    fill(g, x, y, 1, B - y + 1, p.dirt)
    fill(g, x, y, 1, 2, p.dirtLight)
  }
  for (let i = 0; i < 6; i++) {
    const x = 92 + i * 26
    fill(g, x, 95, 2, 10, WOOD_DARK)
    if (i < 5) {
      stroke(g, x, 97, x + 26, 97, 1, '#f8fafc')
      stroke(g, x, 104, x - 8, B - 2, 1, '#f8fafc')
    }
  }
  stroke(g, 84, 110, 226, 110, 1, '#f8fafc')
  // Cráneo colosal en el fondo de la fosa (1,2 m) o su hueco con yeso y caja.
  if (!explored) {
    ooval(g, 40, 96, 24, 14, BONE, B - 8)
    oval(g, 34, 91, 14, 6, '#fffaf0')
    ooval(g, 62, 103, 16, 7, BONE, B - 8)
    ooval(g, 36, 95, 5, 5, '#2a1d12')
    ooval(g, 55, 98, 3, 2, '#2a1d12')
    for (let i = 0; i < 8; i++) tri(g, 48 + i * 4, 108, 50 + i * 4, 113, 51 + i * 4, 108, '#fffaf0')
    stroke(g, 30, 109, 76, 109, 1, BONE_SHADE)
  } else {
    ooval(g, 44, 106, 27, 6, p.dark)
    crate(g, 18, 48, 34)
    fill(g, 26, B - 28, 32, 10, AMBER)
    for (let k = 0; k < 4; k++) fill(g, 30 + k * 7, B - 26, 4, 6, '#fef3c7')
  }
  // Trípode con polea que iza una vértebra.
  const top = 6
  ostroke(g, 154, top, 128, 99, 2, WOOD)
  ostroke(g, 154, top, 182, 99, 2, WOOD)
  ostroke(g, 154, top, 158, 97, 2, WOOD_DARK)
  ooval(g, 154, top + 5, 3, 3, STEEL_LIGHT)
  fill(g, 154, top + 9, 1, 62, ROPE)
  ooval(g, 154, 80, 8, 6, BONE)
  oval(g, 152, 78, 4, 2, '#fffaf0')
  otri(g, 146, 78, 140, 74, 146, 83, BONE)
  otri(g, 162, 78, 168, 74, 162, 83, BONE)
  stroke(g, 146, 76, 154, 70, 1, ROPE)
  stroke(g, 162, 76, 154, 70, 1, ROPE)
  // Escalera de la terraza al fondo, herramientas y cajas.
  fill(g, 206, 52, 2, 52, '#a67c4a')
  fill(g, 217, 52, 2, 52, '#a67c4a')
  for (let y = 56; y < 102; y += 6) fill(g, 206, y, 13, 2, '#c89a60')
  crate(g, 262, 26, 20)
  crate(g, 268, 18, 15, B - 21)
  stroke(g, 232, B - 1, 240, B - 26, 2, WOOD)
  stroke(g, 233, B - 28, 247, B - 24, 2, STEEL_LIGHT)
  // Toldo de sombra sobre la terraza alta.
  fill(g, 268, 4, 2, 24, STEEL)
  fill(g, 294, 8, 2, 20, STEEL)
  otri(g, 260, 9, 280, 1, 299, 11, '#e7d9b0')
  fill(g, 262, 8, 36, 2, '#c9b583')
  for (let i = 0; i < 3; i++) frond(g, 6 + i * 5, B - 1, 15 + i * 3, Math.PI * (1.4 + i * 0.14), p)
  if (explored) flag(g, 96, 68)
}

// ------------------------------------------------------------------ Torre de Radio en Ruinas

/** Tramo de celosía entre dos largueros. */
function lattice(g: Ctx, ax: number, ay: number, bx: number, by: number, wa: number, wb: number, n: number, c: string): void {
  const len = Math.hypot(bx - ax, by - ay)
  const nx = -(by - ay) / len
  const ny = (bx - ax) / len
  const at = (t: number, s: number): readonly [number, number] => {
    const w = (wa + (wb - wa) * t) * s
    return [ax + (bx - ax) * t + nx * w, ay + (by - ay) * t + ny * w]
  }
  for (let i = 0; i < n; i++) {
    const [x0, y0] = at(i / n, -0.5)
    const [x1, y1] = at((i + 1) / n, 0.5)
    const [x2, y2] = at(i / n, 0.5)
    const [x3, y3] = at((i + 1) / n, -0.5)
    stroke(g, x0, y0, x1, y1, 1, '#6b7280')
    stroke(g, x2, y2, x3, y3, 1, '#4b5563')
    stroke(g, x1, y1, x3, y3, 1, STEEL_LIGHT)
  }
  for (const s of [-0.5, 0.5] as const) {
    const [x0, y0] = at(0, s)
    const [x1, y1] = at(1, s)
    ostroke(g, x0, y0, x1, y1, 2, c)
  }
}

export function tower(g: Ctx, p: BiomePalette, explored: boolean): void {
  const r = seeded(67)
  boulder(g, 14, B + 4, 26, 26, p)
  boulder(g, 284, B + 5, 30, 34, p)
  // Torre: base de 2,4 m de ancho; el fuste sale por arriba de la franja, con pintura roja y blanca gastada.
  lattice(g, 84, B - 4, 84, -6, 86, 40, 5, '#b45048')
  for (const s of [-1, 1] as const) for (let k = 0; k < 5; k++) {
    const t = k / 5
    const x = 84 + s * (43 - 23 * t)
    stroke(g, x, B - 4 - t * 112, x - s * 2.3, B - 15 - t * 112, 2, '#e7e5e4')
  }
  orect(g, 34, B - 8, 18, 8, CONCRETE)
  orect(g, 116, B - 8, 18, 8, CONCRETE)
  // Plataforma intermedia con barandilla rota y foco colgando.
  orect(g, 52, 46, 64, 3, STEEL_LIGHT)
  for (const x of [54, 68, 98, 113]) fill(g, x, 34, 1, 12, STEEL)
  fill(g, 54, 34, 20, 1, STEEL)
  stroke(g, 98, 34, 113, 40, 1, STEEL)
  stroke(g, 108, 49, 110, 62, 1, '#1f2937')
  ooval(g, 110, 65, 4, 3, explored ? '#fde047' : '#71717a')
  // Escalerilla de la torre.
  fill(g, 81, 0, 1, B - 6, STEEL_LIGHT)
  fill(g, 88, 0, 1, B - 6, STEEL_LIGHT)
  for (let y = 3; y < B - 6; y += 5) fill(g, 81, y, 8, 1, '#9ca3af')
  // Cables sueltos.
  for (const [x, e, len] of [[62, 40, 60], [104, 128, 74]] as const) {
    for (let i = 0; i < len; i++) px(g, x + ((e - x) * i) / len + Math.sin(i * 0.13) * 2, 12 + i, '#1f2937')
  }
  // Tramo superior caído en diagonal, con la parabólica clavada en el suelo.
  lattice(g, 292, 64, 160, B - 6, 22, 16, 9, '#b45048')
  ostroke(g, 160, B - 6, 142, B - 1, 1, '#d1d5db')
  ooval(g, 268, 44, 14, 20, CONCRETE_LIGHT)
  oval(g, 271, 45, 10, 16, CONCRETE_DARK)
  oval(g, 272, 46, 6, 11, '#57534e')
  ostroke(g, 272, 46, 286, 40, 1, STEEL)
  ooval(g, 287, 39, 2, 2, AMBER)
  stroke(g, 258, 32, 264, 40, 1, '#57534e')
  // Caseta de transmisión: puerta de 74 px, ventana con luz si ya se exploró.
  orect(g, 164, 32, 72, B - 31, CONCRETE)
  fill(g, 165, 33, 70, 3, CONCRETE_LIGHT)
  for (let x = 182; x < 236; x += 18) fill(g, x, 37, 1, B - 38, CONCRETE_DARK)
  speckle(g, r, 220, 165, 34, 235, B, [CONCRETE_DARK, CONCRETE_LIGHT, '#8f8a84'])
  orect(g, 160, 26, 80, 7, '#57534e')
  fill(g, 161, 27, 78, 2, '#78716c')
  orect(g, 172, B - 74, 26, 74, '#7f3b35')
  fill(g, 175, B - 70, 20, 28, '#94463f')
  fill(g, 175, B - 36, 20, 32, '#94463f')
  fill(g, 193, B - 40, 2, 5, CONCRETE_LIGHT)
  if (explored) fill(g, 173, B - 73, 5, 73, '#fcd34d')
  window2(g, 206, 48, 22, 18, explored ? 'lit' : 'broken')
  // Letrero de ondas de radio sobre la puerta (sin texto) y cuadro eléctrico.
  orect(g, 176, 33, 18, 9, AMBER)
  ooval(g, 185, 38, 1, 1, '#1c1917')
  for (const s of [-1, 1] as const) {
    stroke(g, 185 + s * 4, 36, 185 + s * 4, 40, 1, '#1c1917')
    stroke(g, 185 + s * 7, 35, 185 + s * 7, 41, 1, '#1c1917')
  }
  orect(g, 208, 78, 18, 24, '#64748b')
  otri(g, 217, 82, 212, 92, 222, 92, '#facc15')
  fill(g, 217, 85, 1, 4, '#1c1917')
  // Maleza y enredaderas.
  for (let i = 0; i < 6; i++) {
    const vx = 166 + i * 13
    const len = 10 + Math.floor(r() * 26)
    oval(g, vx, 28, 6, 3, p.leaf)
    for (let k = 0; k < len; k += 2) px(g, vx + Math.round(Math.sin(k * 0.4 + i) * 2), 30 + k, k % 4 ? p.leaf : p.leafLight)
  }
  for (let y = 40; y < B; y += 3) oval(g, 43 + (y % 5) + (B - y) * 0.08, y, 2, 1, y % 2 ? p.leaf : p.leafLight)
  for (let i = 0; i < 5; i++) frond(g, 60 + i * 11, B - 1, 13 + (i % 3) * 3, Math.PI * (1.2 + i * 0.14), p)
  if (explored) flag(g, 146, B - 35)
}

// ------------------------------------------------------------------ Geoda de Ámbar Gigante

const GOLD = ['#7c3a06', '#b45309', '#f59e0b', '#fcd34d', '#fff7d6'] as const

/** Prisma de ámbar tallado: cara en sombra, cara media, arista de luz y punta. */
function shard(g: Ctx, x: number, y: number, len: number, w: number, a: number): void {
  const dx = Math.cos(a)
  const dy = Math.sin(a)
  const nx = -dy
  const ny = dx
  const body = len * 0.76
  for (let i = -1; i <= w; i++) {
    const s = i - w / 2
    const c = i < 0 || i === w ? '#4a2206' : i < w * 0.3 ? GOLD[3] : i < w * 0.62 ? GOLD[2] : GOLD[1]
    const tip = body + (len - body) * (1 - Math.abs(s) / (w / 2 + 1))
    stroke(g, x + nx * s, y + ny * s, x + nx * s + dx * tip, y + ny * s + dy * tip, 2, c)
  }
  stroke(g, x + nx * (-w * 0.28) + dx * 3, y + ny * (-w * 0.28) + dy * 3, x + nx * (-w * 0.28) + dx * body * 0.8, y + ny * (-w * 0.28) + dy * body * 0.8, 1, GOLD[4])
}

export function geode(g: Ctx, p: BiomePalette, explored: boolean): void {
  const r = seeded(83)
  boulder(g, 262, B + 6, 44, 58, p)
  boulder(g, 28, B + 5, 36, 42, p)
  // Mitad trasera de la geoda y corteza en capas.
  boulder(g, 150, 70, 98, 66, p)
  speckle(g, r, 700, 40, 4, 262, B, [p.light, p.dark, p.rock])
  for (let i = 0; i < 9; i++) stroke(g, 58 + i * 4, 44 + i * 6, 66 + i * 3, 38 + i * 6, 1, p.dark)
  ooval(g, 150, 70, 78, 53, '#e7e0d0', B)
  oval(g, 150, 71, 74, 50, '#a8a29e', B)
  oval(g, 150, 72, 70, 47, GOLD[0], B)
  oval(g, 150, 74, 58, 38, '#4a2206', B)
  // Cristales radiales: los de atrás primero, hacia el hueco.
  const n = 30
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + k * 0.1
    const x = 150 + Math.cos(a) * 69
    const y = 72 + Math.sin(a) * 46
    if (y > B - 4) continue
    shard(g, x, y, (k ? 18 : 30) + r() * 9, 5 + Math.round(r() * 3), a + Math.PI + (r() - 0.5) * 0.4)
  }
  // Resplandor interior.
  for (let k = 4; k >= 1; k--) {
    g.globalAlpha = explored ? 0.12 : 0.2
    oval(g, 150, 74, 12 + k * 8, 7 + k * 5, GOLD[k] ?? GOLD[2])
  }
  g.globalAlpha = 1
  // Bloque central pulido con la gran inclusión.
  ooval(g, 150, 80, 27, 23, GOLD[1])
  oval(g, 149, 79, 25, 21, GOLD[2])
  oval(g, 146, 75, 18, 13, '#fbbf24')
  if (!explored) {
    // Cría emplumada de unos 60 cm, acurrucada como se durmió hace 100 millones de años.
    const ink = '#5a2406'
    ooval(g, 150, 81, 8, 5, ink, undefined, ink)
    oval(g, 149, 79, 6, 3, '#7c3a0c')
    for (let i = 0; i <= 22; i++) {
      const a = 0.35 + (i / 22) * 2.5
      stroke(g, 150 + Math.cos(a) * 15, 80 + Math.sin(a) * 10, 150 + Math.cos(a) * (15 - (i % 2) * 3), 80 + Math.sin(a) * (10 - (i % 2) * 2), 2, ink)
    }
    stroke(g, 156, 78, 161, 72, 3, ink)
    ooval(g, 163, 71, 3, 2, ink, undefined, ink)
    stroke(g, 165, 72, 169, 74, 2, ink)
    px(g, 164, 70, GOLD[4])
    for (let i = 0; i < 6; i++) stroke(g, 144 + i * 2, 77, 141 + i * 2, 73, 1, ink)
    stroke(g, 148, 85, 154, 89, 1, ink)
    stroke(g, 154, 89, 159, 88, 1, ink)
  } else {
    // Extraída: hueco limpio con cuñas y farol.
    ooval(g, 150, 82, 17, 13, '#4a2206')
    oval(g, 150, 85, 10, 6, '#78350f')
    fill(g, 147, 80, 6, 8, '#fde047')
  }
  stroke(g, 131, 68, 139, 62, 2, GOLD[4])
  px(g, 142, 60, GOLD[4])
  // Fragmentos en el suelo y agujas exteriores.
  for (const [x, len, a] of [[64, 26, -1.9], [76, 34, -1.5], [88, 22, -1.2], [216, 30, -1.75], [228, 38, -1.45], [240, 24, -1.15]] as const) shard(g, x, B + 2, len, 7, a)
  for (let i = 0; i < 12; i++) {
    const x = 20 + r() * 260
    otri(g, x - 3, B, x, B - 5 - r() * 4, x + 3, B, GOLD[2 + (i % 2)] ?? GOLD[2])
  }
  for (let i = 0; i < 4; i++) frond(g, 268 + i * 6, B - 2, 18 + i * 2, Math.PI * (1.25 + i * 0.13), p)
  if (explored) flag(g, 256, 30)
}

// ------------------------------------------------------------------ Estación Meteorológica

export function station(g: Ctx, p: BiomePalette, explored: boolean): void {
  const r = seeded(97)
  boulder(g, 288, B + 5, 26, 22, p)
  // Mástil de instrumentos con anemómetro de cazoletas y veleta (sale 3,2 m del suelo).
  ostroke(g, 248, B - 1, 248, 4, 2, CONCRETE_LIGHT)
  stroke(g, 248, 40, 226, B - 2, 1, STEEL_LIGHT)
  stroke(g, 248, 40, 272, B - 2, 1, STEEL_LIGHT)
  fill(g, 236, 14, 24, 1, STEEL)
  for (const dx of [-12, 12] as const) {
    fill(g, 248 + dx, 9, 1, 6, STEEL)
    for (const s of [-4, 4] as const) ooval(g, 248 + dx + s, 8, 2, 2, dx < 0 ? '#ef4444' : '#f8fafc')
    fill(g, 248 + dx - 3, 8, 7, 1, STEEL)
  }
  stroke(g, 240, 24, 258, 24, 1, STEEL)
  otri(g, 258, 20, 264, 24, 258, 28, AMBER)
  otri(g, 236, 20, 242, 24, 236, 28, '#f8fafc')
  // Cabina prefabricada sobre pilotes.
  for (const x of [58, 100, 146, 190]) orect(g, x, B - 10, 5, 10, STEEL)
  orect(g, 48, 34, 156, B - 45, '#e2e8f0')
  fill(g, 49, 35, 154, 3, '#ffffff')
  for (let y = 42; y < B - 12; y += 7) fill(g, 49, y, 154, 1, '#b8c4d4')
  fill(g, 49, B - 27, 154, 7, '#0ea5e9')
  fill(g, 49, B - 27, 154, 1, '#7dd3fc')
  speckle(g, r, 260, 49, 36, 203, B - 11, ['#cbd5e1', '#94a3b8', '#b0793f'])
  orect(g, 42, 28, 168, 7, '#475569')
  fill(g, 43, 29, 166, 2, '#64748b')
  // Puerta (74 px) con escalones y rejilla.
  orect(g, 112, B - 84, 28, 74, '#334155')
  fill(g, 114, B - 82, 24, 72, explored ? '#fcd34d' : '#475569')
  if (explored) {
    fill(g, 114, B - 82, 8, 72, '#f59e0b')
    otri(g, 140, B - 84, 151, B - 80, 151, B - 8, '#475569')
  } else {
    orect(g, 118, B - 76, 16, 16, '#1f2937')
    tri(g, 118, B - 76, 128, B - 76, 118, B - 64, '#bfe3f5')
    fill(g, 134, B - 46, 2, 6, CONCRETE_LIGHT)
  }
  orect(g, 108, B - 9, 36, 4, CONCRETE)
  orect(g, 104, B - 4, 44, 4, CONCRETE_LIGHT)
  // Ventanas con pantallas.
  window2(g, 62, 48, 34, 22, explored ? 'lit' : 'blinds')
  window2(g, 156, 48, 34, 22, explored ? 'lit' : 'broken')
  // Azotea: radomo blanco y paneles solares.
  orect(g, 66, 22, 26, 6, STEEL_LIGHT)
  ooval(g, 79, 12, 15, 13, '#f1f5f9', 22)
  oval(g, 74, 7, 7, 5, '#ffffff')
  for (const dx of [-8, 0, 8] as const) stroke(g, 79 + dx, 1 + Math.abs(dx) * 0.6, 79 + dx * 1.3, 21, 1, '#cbd5e1')
  fill(g, 65, 13, 29, 1, '#cbd5e1')
  for (const x of [126, 158] as const) {
    stroke(g, x + 6, 27, x + 12, 14, 1, STEEL)
    for (let i = 0; i < 11; i++) fill(g, x + i * 0.6, 26 - i, 24, 1, i % 4 === 0 ? '#93c5fd' : '#1d4ed8')
    stroke(g, x - 1, 27, x + 6, 15, 1, OUT)
    for (let k = 6; k < 24; k += 6) stroke(g, x + k, 26, x + k + 6, 16, 1, '#93c5fd')
  }
  // Garita meteorológica: caja de lamas blancas a la altura del pecho.
  for (const x of [12, 34]) fill(g, x, B - 26, 2, 26, '#cbd5e1')
  stroke(g, 13, B - 4, 35, B - 22, 1, '#94a3b8')
  orect(g, 9, B - 52, 30, 26, '#f8fafc')
  for (let y = B - 49; y < B - 28; y += 3) fill(g, 11, y, 26, 1, '#94a3b8')
  otri(g, 5, B - 53, 24, B - 61, 43, B - 53, '#e2e8f0')
  // Pluviómetro y globo sonda (amarrado; inflado si la estación ya funciona).
  orect(g, 216, B - 30, 8, 13, '#94a3b8')
  otri(g, 214, B - 34, 220, B - 28, 226, B - 34, '#cbd5e1')
  fill(g, 219, B - 16, 2, 16, STEEL)
  if (explored) {
    ooval(g, 280, 34, 15, 18, '#fef3c7')
    oval(g, 275, 28, 7, 8, '#ffffff')
    otri(g, 277, 54, 280, 51, 283, 54, '#fef3c7')
    stroke(g, 280, 55, 274, 92, 1, ROPE)
    orect(g, 269, 78, 10, 8, '#ef4444')
  } else {
    ooval(g, 276, B - 6, 18, 6, '#e7d9b0', B)
    stroke(g, 262, B - 8, 288, B - 5, 1, '#c9b583')
  }
  orect(g, 268, B - 18, 6, 18, STEEL_LIGHT)
  for (let i = 0; i < 4; i++) frond(g, 150 + i * 12, B - 1, 9 + (i % 2) * 3, Math.PI * (1.3 + i * 0.13), p)
  for (let i = 0; i < 3; i++) frond(g, 50 + i * 6, B - 1, 13 + i * 2, Math.PI * (1.35 + i * 0.14), p)
  if (explored) flag(g, 230, B - 35)
}

// ------------------------------------------------------------------ Muelle Hundido (Laguna de Coral)

/** Coral ramificado con puntas claras. */
function branch(g: Ctx, x: number, y: number, h: number, c: string, tip: string): void {
  ostroke(g, x, y, x - 1, y - h * 0.5, 3, c)
  for (const [dx, k] of [[-0.42, 0.86], [0.02, 1], [0.44, 0.8]] as const) {
    ostroke(g, x - 1, y - h * 0.42, x + dx * h, y - h * k, 2, c)
    fill(g, x + dx * h - 1, y - h * k - 1, 3, 2, tip)
  }
}

export function dock(g: Ctx, explored: boolean): void {
  const r = seeded(109)
  const wood = '#6f7f6a'
  const woodL = '#9bb08c'
  const woodD = '#3f4d42'
  // Banco de arena.
  for (let x = 0; x < W; x++) {
    const y = B - 7 - Math.round(Math.sin(x * 0.028 + 0.6) * 4 + Math.sin(x * 0.1) * 1.2)
    fill(g, x, y, 1, B - y + 1, '#d9bd84')
    fill(g, x, y, 1, 2, '#f3dfae')
  }
  // Pilotes de atrás y tablero del muelle, roto y vencido hacia la izquierda.
  for (const [x, top] of [[120, 24], [172, 12], [224, 8], [276, 8]] as const) ostroke(g, x, B - 4, x, top, 5, woodD)
  const deckY = (x: number): number => (x > 150 ? 30 : 30 + (150 - x) * 0.42)
  for (let x = 84; x < W; x += 9) {
    if (x === 129 || x === 210) continue
    const y = deckY(x)
    orect(g, x, y, 7, 5, (x / 9) % 2 < 1 ? wood : '#7d8f76')
    fill(g, x, y, 7, 1, woodL)
    if (x % 27 === 3) px(g, x + 3, y + 2, woodD)
  }
  stroke(g, 150, 37, W, 37, 3, woodD)
  stroke(g, 88, 62, 150, 37, 3, woodD)
  // Pilotes de delante con percebes, cuerdas y noray.
  for (const [x, top] of [[104, 40], [156, 12], [206, 10], [256, 6]] as const) {
    ostroke(g, x, B - 3, x, top, 7, wood)
    fill(g, x - 2, top, 2, B - top - 6, woodL)
    for (let i = 0; i < 9; i++) {
      const y = B - 8 - r() * 40
      ooval(g, x - 3 + r() * 7, Math.round(y), 1, 1, i % 2 ? '#e7e5e4' : '#cbd5c0')
    }
    ooval(g, x, top - 1, 4, 2, woodL)
    for (let k = 0; k < 3; k++) fill(g, x - 4, top + 8 + k * 3, 9, 2, k % 2 ? ROPE : '#b08d52')
  }
  for (let i = 0; i <= 50; i++) px(g, 156 + i, 21 + Math.sin((i / 50) * Math.PI) * 13, ROPE)
  for (let i = 0; i <= 50; i++) px(g, 206 + i, 19 + Math.sin((i / 50) * Math.PI) * 15, ROPE)
  // Farol del muelle: luce si ya se exploró.
  ostroke(g, 236, 30, 236, 0, 2, STEEL)
  stroke(g, 236, 1, 246, 1, 2, STEEL)
  if (explored) {
    g.globalAlpha = 0.3
    oval(g, 246, 9, 15, 11, '#fde047')
    g.globalAlpha = 1
  }
  orect(g, 243, 4, 7, 9, explored ? '#fde047' : '#475569')
  // Barca de remos hundida (3 m = 106 px), escorada y con el casco roto.
  for (let y = 0; y < 27; y++) {
    const k = y / 26
    const x0 = 12 + k * k * 17
    const x1 = 118 - k * k * 21
    const yy = B - 34 + y
    for (let x = Math.round(x0); x < x1; x++) {
      const tilt = Math.round((x - 60) * 0.09)
      const edge = y < 2 || x - x0 < 2 || x1 - x < 2 || y === 26
      px(g, x, yy + tilt, edge ? OUT : y % 7 === 0 ? '#7c2d12' : y < 7 ? '#f8fafc' : '#c2553a')
    }
  }
  ooval(g, 78, B - 15, 11, 7, VOID)
  for (const [x, y] of [[70, 19], [79, 21], [87, 13]] as const) stroke(g, x, B - y, x + 3, B - y + 7, 1, '#e08a63')
  orect(g, 40, B - 41, 6, 7, '#a67c4a')
  stroke(g, 24, B - 46, 66, B - 28, 2, '#c89a60')
  ooval(g, 21, B - 48, 5, 3, '#c89a60')
  // Ancla de 60 cm con cadena.
  ostroke(g, 142, B - 4, 142, B - 25, 2, STEEL_LIGHT)
  ooval(g, 142, B - 28, 3, 3, STEEL_LIGHT)
  px(g, 142, B - 28, VOID)
  stroke(g, 135, B - 21, 149, B - 21, 2, STEEL_LIGHT)
  ostroke(g, 142, B - 3, 131, B - 10, 2, STEEL_LIGHT)
  ostroke(g, 142, B - 3, 153, B - 10, 2, STEEL_LIGHT)
  for (let i = 0; i < 12; i++) ooval(g, 145 + i * 4, B - 30 + Math.round(Math.sin(i * 0.8) * 2) + i * 2, 1, 1, '#9ca3af')
  // Cofre de muestras del laboratorio y barriles.
  if (!explored) {
    orect(g, 184, B - 24, 30, 20, '#0e7490')
    fill(g, 184, B - 24, 30, 5, '#22d3ee')
    orect(g, 196, B - 21, 6, 6, AMBER)
  } else {
    orect(g, 184, B - 18, 30, 14, '#0e7490')
    otri(g, 184, B - 19, 190, B - 33, 214, B - 19, '#155e75')
    fill(g, 188, B - 19, 22, 3, VOID)
  }
  orect(g, 222, B - 30, 18, 26, '#8b6a3e')
  for (const y of [26, 17, 9]) fill(g, 221, B - y, 20, 2, STEEL)
  ooval(g, 276, B - 9, 12, 8, '#8b6a3e')
  fill(g, 270, B - 16, 2, 14, STEEL)
  fill(g, 281, B - 16, 2, 14, STEEL)
  // Vida que lo coloniza.
  branch(g, 122, B - 4, 24, '#db2777', '#fbcfe8')
  branch(g, 254, B - 2, 28, '#ea580c', '#fed7aa')
  branch(g, 294, B - 4, 34, '#7c3aed', '#ddd6fe')
  for (let i = 0; i < 6; i++) {
    const x = [6, 12, 168, 174, 264, 288][i] ?? 6
    const h = 34 + (i % 3) * 13
    for (let y = 0; y < h; y++) {
      px(g, x + Math.sin(y * 0.17 + i) * 3, B - 4 - y, '#1f8f6a')
      if (y % 5 === 0) fill(g, x + Math.sin(y * 0.17 + i) * 3 + (y % 2 ? 1 : -2), B - 4 - y, 3, 1, '#4ade80')
    }
  }
  for (const [x, y] of [[160, 60], [205, 78], [60, B - 8]] as const) {
    ooval(g, x, y, 2, 2, '#fb7185')
    for (let k = 0; k < 5; k++) px(g, x + Math.cos(k * 1.257 - 1.57) * 4, y + Math.sin(k * 1.257 - 1.57) * 4, '#fb7185')
  }
  speckle(g, r, 120, 0, 90, W, H - 1, ['#f8e6b8', '#a98452'])
  if (explored) flag(g, 166, B - 42)
}

// ------------------------------------------------------------------ Base submarina abandonada (Laguna)

/** Ojo de buey con aro remachado: roto, apagado o con luz. */
function porthole(g: Ctx, x: number, y: number, r: number, lit: boolean): void {
  ooval(g, x, y, r + 2, r + 2, STEEL_LIGHT)
  oval(g, x, y, r, r, lit ? '#fde68a' : '#123047')
  if (lit) oval(g, x - 1, y - 1, r - 3, r - 3, '#fffbeb')
  else {
    stroke(g, x - r + 3, y + 1, x + 1, y - r + 3, 1, '#7dd3fc')
    stroke(g, x, y, x + r - 2, y + r - 3, 1, '#0a1a28')
  }
  for (let k = 0; k < 8; k++) px(g, x + Math.cos(k * 0.785) * (r + 1.5), y + Math.sin(k * 0.785) * (r + 1.5), '#475569')
}

/** Ramillete de coral pegado al casco. */
function polyp(g: Ctx, x: number, y: number, c: string, light: string): void {
  ooval(g, x, y, 4, 3, c)
  ooval(g, x + 5, y + 1, 3, 2, c)
  px(g, x - 1, y - 1, light)
  px(g, x + 5, y, light)
}

/**
 * (L4·27) La Base de investigación en la Laguna: hábitat de presión sobre patas, no un edificio de tierra.
 * Cilindro de 2,6 m de alto, cúpula de observación, esclusa de 74 px, botellas, foco y corales que lo cubren.
 */
export function habitat(g: Ctx, p: BiomePalette, explored: boolean): void {
  const r = seeded(113)
  const hull = '#d9a21b'
  const hullLight = '#f6c945'
  const hullDark = '#9a6b12'
  // Patas con zapatas sobre la arena.
  for (const x of [30, 92, 176, 226]) {
    ostroke(g, x, B - 18, x - 5, B - 2, 3, STEEL)
    orect(g, x - 12, B - 4, 15, 4, STEEL_LIGHT)
  }
  // Tubo de unión y módulo pequeño de laboratorio (derecha).
  orect(g, 196, 56, 40, 26, STEEL)
  for (let x = 200; x < 234; x += 7) fill(g, x, 57, 2, 24, STEEL_LIGHT)
  ooval(g, 256, 70, 34, 34, CONCRETE_LIGHT)
  oval(g, 252, 64, 25, 24, '#e2e8f0')
  oval(g, 260, 82, 24, 18, CONCRETE)
  fill(g, 224, 70, 65, 3, '#0e7490')
  porthole(g, 256, 62, 12, explored)
  ostroke(g, 236, B - 14, 230, B - 2, 3, STEEL)
  ostroke(g, 278, B - 14, 284, B - 2, 3, STEEL)
  // Cilindro principal: sombreado por filas y anillos de refuerzo.
  for (let y = 14; y <= B - 14; y++) {
    const k = (y - (B + 0) / 2) / ((B - 28) / 2)
    const inset = Math.round(16 * (1 - Math.sqrt(Math.max(0, 1 - Math.min(1, k * k)))))
    fill(g, 7 + inset, y, 196 - inset * 2, 1, '#1c1917')
    fill(g, 9 + inset, y, 192 - inset * 2, 1, k < -0.55 ? hullLight : k > 0.5 ? hullDark : hull)
  }
  fill(g, 24, 13, 162, 1, '#1c1917')
  fill(g, 24, B - 13, 162, 1, '#1c1917')
  for (const x of [38, 74, 122, 168]) {
    fill(g, x, 13, 4, B - 26, '#1c1917')
    fill(g, x + 1, 14, 2, B - 28, hullLight)
  }
  fill(g, 22, 25, 160, 3, '#fff7d6')
  speckle(g, r, 260, 16, 16, 194, B - 15, [hullDark, '#8a4b1c', hullLight])
  // Óxido que chorrea y algas.
  for (const x of [30, 62, 116, 150, 182]) for (let k = 0; k < 14 + r() * 14; k++) px(g, x + Math.sin(k * 0.4), 34 + k, '#8a4b1c')
  porthole(g, 56, 52, 13, explored)
  porthole(g, 184, 52, 9, false)
  // Esclusa a escala: 74 px de alto, rueda central y rampa.
  orect(g, 80, B - 76, 40, 74, '#334155')
  if (explored) {
    fill(g, 82, B - 74, 36, 71, '#fcd34d')
    fill(g, 86, B - 68, 28, 62, '#fef3c7')
    orect(g, 119, B - 74, 9, 70, STEEL_LIGHT)
  } else {
    fill(g, 82, B - 74, 36, 71, '#475569')
    fill(g, 82, B - 74, 3, 71, '#64748b')
    ooval(g, 100, B - 42, 10, 10, '#b91c1c')
    oval(g, 100, B - 42, 6, 6, '#475569')
    stroke(g, 91, B - 42, 109, B - 42, 2, '#ef4444')
    stroke(g, 100, B - 51, 100, B - 33, 2, '#ef4444')
    porthole(g, 100, B - 62, 5, false)
  }
  orect(g, 74, B - 4, 58, 4, STEEL)
  // Cúpula de observación y baliza en el techo.
  ooval(g, 146, 14, 19, 14, '#1d4f6b', 14)
  oval(g, 141, 11, 8, 6, '#7dd3fc', 14)
  orect(g, 124, 12, 44, 4, STEEL_LIGHT)
  orect(g, 92, 6, 14, 7, STEEL)
  fill(g, 95, 1, 8, 5, explored ? '#fde047' : '#7f1d1d')
  // Botellas de aire y manguera caída.
  for (let k = 0; k < 3; k++) {
    orect(g, 138 + k * 10, B - 32, 8, 31, k % 2 ? '#0e7490' : '#0891b2')
    fill(g, 140 + k * 10, B - 31, 2, 28, '#67e8f9')
    orect(g, 140 + k * 10, B - 36, 4, 4, STEEL_LIGHT)
  }
  for (let k = 0; k < 46; k++) fill(g, 168 + k, B - 4 - Math.abs(Math.sin(k * 0.17)) * 7, 2, 2, '#1f2937')
  // El arrecife se lo queda: corales, anémonas y algas.
  polyp(g, 28, 18, '#d9608a', '#fbcfe8')
  polyp(g, 66, 13, '#f08a5d', '#fed7aa')
  polyp(g, 176, 18, '#a855f7', '#e9d5ff')
  polyp(g, 240, 40, '#d9608a', '#fbcfe8')
  polyp(g, 18, 74, '#f08a5d', '#fed7aa')
  polyp(g, 268, 100, '#a855f7', '#e9d5ff')
  for (let i = 0; i < 3; i++) frond(g, 8 + i * 6, B - 1, 36 + i * 8, -1.4, p)
  for (let i = 0; i < 3; i++) frond(g, 282 + i * 6, B - 1, 30 + i * 9, -1.7, p)
  if (explored) flag(g, 208, 36)
}
