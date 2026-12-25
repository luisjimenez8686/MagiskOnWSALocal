import { type Crest, crestField, type CrestIcon, crestMark, newLivery, type ShieldId } from '../game/progression/Livery'
import { mix, Painter, ramp, rgb, tone, type Ramp } from './art/Painter'

/**
 * (L4·48) Emblema de la Reserva. Lo eligen quienes juegan (forma, figura y dos colores) y sale en el arte
 * horneado —puertas, letreros, vehículos— y en las banderas. `setCrest` cambia `crestRev`, con el que cada
 * caché sabe que debe volver a hornearse.
 */
let now: Crest = { ...newLivery().crest }
export let crestRev = 1

/** Adopta el emblema de la partida; devuelve si cambió. */
export function setCrest(c: Readonly<Crest>): boolean {
  if (c.shield === now.shield && c.icon === now.icon && c.field === now.field && c.mark === now.mark && c.art === now.art) return false
  now = { ...c }
  crestRev++
  return true
}

/** (L5·8) Mientras se hornea la Reserva visitada, sus carteles llevan su emblema. Devuelve el que había, para reponerlo. */
export function lendCrest(c: Readonly<Crest>): Readonly<Crest> {
  const before = now
  now = c as Crest
  return before
}

/** Figuras a cuatro tamaños, dibujadas a mano: `#` cuerpo, `+` luz, `-` sombra. */
const FIGURES: Readonly<Record<CrestIcon, readonly (readonly string[])[]>> = {
  amber: [
    ['.#.', '+##', '.#.'],
    ['..#..', '.+#..', '+###.', '+###-', '.##-.'],
    ['...#...', '..+#...', '..+##..', '.++###.', '.+####-', '.#####-', '..##--.'],
    ['.....#.....', '....+#.....', '....+##....', '...++##....', '...+####...', '..++#####..', '.++######-.', '.+#######-.', '.########-.', '..######-..', '....---....'],
  ],
  leaf: [
    ['.##', '+#.', '+..'],
    ['..###', '.#+##', '.+##.', '+##..', '+....'],
    ['....##.', '..###+#', '.###+##', '.##+###', '.#+###.', '.+##...', '+......'],
    ['.......###.', '....#####+#', '..######+##', '..#####+###', '.#####+####', '.####+####.', '.###+####-.', '.##+####-..', '.#+###--...', '.+.........', '+..........'],
  ],
  tooth: [
    ['###', '+#-', '.#.'],
    ['+###.', '+##-.', '.+#-.', '.+#..', '..-..'],
    ['.+####.', '.+###-.', '.+###-.', '..+##-.', '..+#-..', '...+-..', '....-..'],
    ['..++####...', '.++######-.', '.+#######-.', '.+######-..', '..+#####-..', '..+####-...', '...+###-...', '...+##-....', '....+#-....', '....+-.....', '.....-.....'],
  ],
  ammonite: [
    ['+##', '#-#', '##.'],
    ['.+##.', '+---#', '#-#-#', '#-###', '.##..'],
    ['..+##..', '.+---#.', '+-##-##', '#-#-#-#', '#-##.-#', '.#---#.', '..###..'],
    ['...+++##...', '..+#-#-##..', '.+#-----##.', '+#--+##--##', '+--+#-##--#', '##-#---#-##', '#--#-###--#', '##-##---###', '.#--#####-.', '..##-#-##..', '...#####...'],
  ],
  claw: [
    ['.##', '#..', '#..'],
    ['..##.', '.+###', '+#..#', '+#...', '.#...'],
    ['...##..', '.+####.', '+##-.##', '+#-...#', '+#.....', '.#.....', '.......'],
    ['....+###...', '..++#####-.', '.++###--##-', '.+##-....#-', '+##-......#', '+##........', '+##........', '.##........', '.+#........', '..#........', '...........'],
  ],
  track: [
    ['#.#', '###', '.#.'],
    ['#.+.#', '#.#.#', '.###.', '.+#..', '..#..'],
    ['...#...', '.#+#.#.', '.#+#.#.', '.##+##.', '..+##..', '..+#...', '..+#...'],
    ['.....#.....', '....+#.....', '.#..+##..#.', '.##.+##.##.', '.+#.+##.##.', '..#+###+#..', '..+######..', '...+###-...', '....+##....', '....+##....', '.....#.....'],
  ],
}

/** Mitad del ancho del escudo a la altura `v` (−1 arriba … 1 abajo), en radios; <0 = fuera. */
function widthOf(s: ShieldId, v: number): number {
  switch (s) {
    case 'round': return Math.sqrt(Math.max(0, 1 - v * v)) || -1
    case 'heater': return v < 0.05 ? 0.9 : 0.9 * Math.pow(Math.max(0, 1 - Math.pow((v - 0.05) / 0.98, 1.9)), 0.72)
    case 'hex': return Math.min(0.92, (1.02 - Math.abs(v)) * 1.9)
    case 'banner': return 0.8
  }
}

/** Escudo de radio `r` centrado en (`cx`, `cy`). Con `r` ≥ 5 lleva filete y luz; por debajo, campo y figura. */
export function crest(p: Painter, cx: number, cy: number, r: number, c: Crest = now): void {
  const field = ramp(crestField(c), 0.85)
  const mark = ramp(crestMark(c), 1)
  const x0 = Math.round(cx)
  const y0 = Math.round(cy)
  const n = Math.round(r)
  const rim = r >= 5 ? Math.max(1, r / 9) : 0
  p.begin()
  p.area(x0 - n - 1, y0 - n - 1, x0 + n + 2, y0 + n + 2, (x, y) => {
    const u = Math.abs(x - x0) / (n + 0.35)
    const v = (y - y0) / (n + 0.35)
    if (v < -1 || v > 1) return null
    const w = widthOf(c.shield, v)
    if (u > w || (c.shield === 'banner' && v > 0.62 + u * 0.48)) return null
    const k = (n + 0.35 - rim) / (n + 0.35)
    const edge = rim > 0 && (Math.abs(v) > k || u > w - (1 - k) * 1.15 || u / k > widthOf(c.shield, v / k) || (c.shield === 'banner' && v > 0.62 + u * 0.48 - (1 - k) * 1.3))
    return edge ? tone(mark, 0.15 - v * 0.5 - ((x - x0) / n) * 0.2) : tone(field, 0.45 - v * 0.4 - ((x - x0) / n) * 0.25)
  })
  p.end({ ink: 0.55, shadow: r >= 5 ? 0.15 : 0 })
  figure(p, c, x0, y0 + (c.shield === 'heater' || c.shield === 'banner' ? -Math.round(n * 0.12) : 0), (r - rim) * 1.36, mark, field)
}

/** La figura más detallada que cabe en `size` px; la mayor se amplía a múltiplos enteros si sobra sitio. */
function figure(p: Painter, c: Readonly<Crest>, cx: number, cy: number, size: number, r: Ramp, field: Ramp): void {
  // (L5·10) El dibujo propio de un paquete solo existe a la talla mayor: en pequeño vale la figura que indique.
  const l = c.art?.figure ? [...FIGURES[c.icon].slice(0, -1), c.art.figure] : FIGURES[c.icon]
  let best = l[0]
  for (const m of l) if (m.length <= size + 0.6) best = m
  if (!best) return
  const k = best === l[l.length - 1] ? Math.max(1, Math.floor((size + 0.6) / best.length)) : 1
  const n = best.length * k
  const x = cx - (n >> 1)
  const y = cy - (n >> 1)
  // Sobre un campo parecido, un reborde oscuro separa la figura.
  const near = Math.hypot(r[3][0] - field[3][0], r[3][1] - field[3][1], r[3][2] - field[3][2]) < 90
  best.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      const ch = row[i]
      if (ch === '.' || ch === undefined) continue
      const c = ch === '+' ? r[5] : ch === '-' ? (near ? mix(r[1], [20, 16, 40], 0.3) : r[1]) : near ? r[2] : r[3]
      p.rect(x + i * k, y + j * k, k, k, c)
    }
  })
}

/** Emblema en un sitio pequeño (letreros, frontones): `r` es la talla de la antigua gota. */
export function emblem(p: Painter, cx: number, cy: number, r: number): void {
  crest(p, cx, cy - r * 0.2, Math.max(3, r * 1.4))
}

/** Emblema suelto para la Tableta, la postal y las fotografías. */
export function crestArt(r: number, c: Crest = now): HTMLCanvasElement {
  const p = new Painter(r * 2 + 5, r * 2 + 5)
  crest(p, r + 2, r + 2, r, c)
  return p.canvas()
}

const cloths = new Map<number, HTMLCanvasElement>()
let clothRev = 0
/** Paño de bandera de `h` px de alto (3:2) con la figura en el centro y dos franjas del segundo color. */
function cloth(h: number): HTMLCanvasElement {
  if (clothRev !== crestRev) {
    cloths.clear()
    clothRev = crestRev
  }
  let c = cloths.get(h)
  if (!c) {
    const w = Math.round(h * 1.6)
    const p = new Painter(w, h)
    const field = ramp(crestField(now), 0.8)
    const mark = ramp(crestMark(now), 1)
    const band = h >= 12 ? 2 : 1
    p.area(0, 0, w, h, (_x, y) => (y < band || y >= h - band ? tone(mark, y < band ? 0.2 : -0.25) : tone(field, 0.35 - (y / h) * 0.35)))
    figure(p, now, w >> 1, h >> 1, h - band * 2 - 1, mark, field)
    cloths.set(h, (c = p.canvas()))
  }
  return c
}

const SHADE = rgb('#1a1636')
const FOLD = `rgba(${SHADE.join(',')},0.22)`
/** Bandera que ondea desde el mástil (`dir` 1: hacia la derecha): columnas del paño a distinta altura, con pliegues. */
export function drawCrestFlag(ctx: CanvasRenderingContext2D, x: number, y: number, h: number, dir: 1 | -1, time: number, s: number): void {
  const c = cloth(h)
  const n = c.width
  ctx.fillStyle = FOLD
  for (let i = 0; i < n; i++) {
    const a = time * 5 - i * 0.42 + s
    const o = Math.round(Math.sin(a) * (0.2 + (i / n) * h * 0.13))
    const at = dir > 0 ? x + i : x - 1 - i
    // Al otro lado del mástil se ve igual de derecho: la figura no se invierte.
    ctx.drawImage(c, dir > 0 ? i : n - 1 - i, 0, 1, h, at, y + o, 1, h)
    if (Math.sin(a + 1.1) < -0.25) ctx.fillRect(at, y + o, 1, h)
  }
}
