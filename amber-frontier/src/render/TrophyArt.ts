import type { InspectRank } from '../game/park/Inspection'
import { ball, bar, OAK, STEEL } from './art/build'
import { bayer, Painter, ramp, rgb, tone, type Ramp } from './art/Painter'

/** Trofeos de los Inspectores: 44x52, con la copa más alta y rica cuanto mejor es el rango. */
export const TROPHY_W = 44
export const TROPHY_H = 52
const METAL: Readonly<Record<InspectRank, Ramp>> = {
  C: ramp('#b06a3c', 1, '#4a2430', '#ffd0a0'),
  B: ramp('#a8b6c8', 0.95, '#3a4460', '#ffffff'),
  A: ramp('#f0b030', 1, '#6a3418', '#fff6c0'),
  S: ramp('#ff9a1f', 1, '#7a2a10', '#fff0b0'),
}
const EMPTY = ramp('#5a6272', 0.8, '#2c3142', '#8a93a6')
const JADE = ramp('#3fae8c', 1, '#144a44', '#d0ffe8')
const STONE = ramp('#4a4258', 0.9, '#201c30', '#8a80a0')
const GLYPH: Readonly<Record<InspectRank, readonly string[]>> = {
  C: ['.###', '#...', '#...', '#...', '.###'],
  B: ['###.', '#..#', '###.', '#..#', '###.'],
  A: ['.##.', '#..#', '####', '#..#', '#..#'],
  S: ['.###', '#...', '.##.', '...#', '###.'],
}
/** Alto del cuenco y media anchura de la boca por rango. */
const CUP: Readonly<Record<InspectRank, readonly [number, number]>> = { C: [14, 9], B: [17, 10], A: [20, 11], S: [22, 12] }

/** Copa de la visita de Inspectores con la letra del rango; sin ganar, solo su hueco en la vitrina. */
export function trophyArt(rank: InspectRank, won: boolean): HTMLCanvasElement {
  const p = new Painter(TROPHY_W, TROPHY_H)
  const cx = TROPHY_W / 2
  const r = won ? METAL[rank] : EMPTY
  const [h, hw] = CUP[rank]
  const base = TROPHY_H - 2
  const lip = base - 15 - h
  if (won && rank === 'S') p.glow(cx, lip + 8, 22, 24, rgb('#ffc860'), 0.5, true)
  // Peana de madera (de piedra oscura en los rangos altos) con su placa.
  p.begin()
  p.rect(cx - 12, base - 9, 24, 10, tone(won ? (rank === 'C' || rank === 'B' ? OAK : STONE) : EMPTY, 0))
  p.rect(cx - 12, base - 9, 24, 1, tone(won ? (rank === 'C' || rank === 'B' ? OAK : STONE) : EMPTY, 0.7))
  p.rect(cx - 14, base - 1, 28, 2, tone(won ? (rank === 'C' || rank === 'B' ? OAK : STONE) : EMPTY, -0.4))
  p.end({ ink: 0.6, shadow: 0.25 })
  p.rect(cx - 5, base - 8, 10, 7, tone(r, 0.85))
  GLYPH[rank].forEach((row, y) => [...row].forEach((c, x) => {
    if (c === '#') p.put(cx - 2 + x, base - 7 + y, tone(r, -1))
  }))
  // Asas (cuellos curvos de saurópodo en la A y la S).
  for (const d of [-1, 1]) {
    p.begin()
    p.area(0, lip - 4, TROPHY_W, lip + h, (x, y) => {
      const u = (x + 0.5 - cx - d * (hw - 1)) / 7
      const v = (y - lip - 6) / (h * 0.42)
      const q = u * u + v * v
      return q < 1 && q > 0.42 && u * d > -0.1 ? tone(r, 0.35 - u * 0.4 - v * 0.3) : null
    })
    p.end({ ink: 0.55, shadow: 0 })
    if (won && (rank === 'A' || rank === 'S')) ball(p, cx + d * (hw + 5), lip + 2, 2.4, 1.8, r, { end: { ink: 0.55, shadow: 0 } })
  }
  // Pie torneado y cuenco.
  bar(p, cx, lip + h - 2, cx, base - 10, 4, r)
  p.begin()
  p.rect(cx - 7, base - 12, 14, 3, tone(r, 0.3))
  p.end({ ink: 0.55, shadow: 0.1 })
  p.begin()
  p.area(cx - hw - 1, lip, cx + hw + 2, lip + h, (x, y) => {
    const k = (y - lip) / h
    const w = hw * Math.sqrt(Math.max(0, 1 - Math.pow(k, 2.6))) + (y === lip ? 1 : 0)
    const u = (x + 0.5 - cx) / Math.max(1, w)
    if (Math.abs(u) > 1) return null
    const band = k > 0.3 && k < 0.42
    return tone(won && band && rank !== 'C' ? JADE : r, 0.5 - u * 0.75 - k * 0.35 + (Math.abs(u + 0.45) < 0.12 ? 0.6 : 0) + (y === lip ? 0.4 : 0) + (bayer(x, y) - 0.5) * 0.12)
  })
  p.end({ ink: 0.6, shadow: 0.2 })
  if (!won) return p.canvas()
  // Relieve: huella de tres dedos; en la S, una gota de ámbar la corona.
  for (const [dx, dy] of [[0, 0], [0, 1], [0, 2], [-1, 1], [1, 1], [-3, -2], [-2, -1], [3, -2], [2, -1], [0, -2], [0, -3]] as const) p.put(cx + dx, lip + h * 0.62 + dy, tone(r, -0.75))
  if (rank === 'S') {
    ball(p, cx, lip - 5, 5, 6, METAL.A, { gloss: 0.9, end: { ink: 0.6, shadow: 0.1 } })
    p.put(cx - 2, lip - 8, rgb('#ffffff'))
    p.put(cx - 1, lip - 9, rgb('#fff6d0'))
  } else if (rank === 'A') for (const d of [-1, 0, 1]) ball(p, cx + d * 5, lip - 2 - (d === 0 ? 1 : 0), 2, 2, METAL.S, { end: { ink: 0.5, shadow: 0 } })
  p.rect(cx - 12, base + 1, 24, 1, tone(STEEL, -0.5))
  return p.canvas()
}
