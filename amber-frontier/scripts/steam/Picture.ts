import { iconCanvas, type IconId } from '../../src/render/IconArt'
import { bayer, clamp, mix, Painter, ramp, rgb, tone, type Ramp, type RGB } from '../../src/render/art/Painter'
import type { Kit } from '../../src/render/people/kits'
import type { Move } from '../../src/render/people/moves'
import { moveStrip, specialistPortrait } from '../../src/render/people/sheets'
import type { Face } from '../../src/render/people/Figure'
import type { SpecialistId } from '../../src/game/SpecialistSystem'
import type { SpeciesId } from '../../src/game/speciesCatalog'
import { createCanvas, ctx2d } from '../../src/render/sprites/pixelArt'
import { dinoDrawing } from '../../src/render/sprites/HdDinosaurs'
import { pixelsOf, type SoftImage } from './SoftCanvas'
import { embossed, shrinkTo, thinned, twice } from './enlarge'

/** (L5·91) Una imagen cuadrada de logro: se pinta a 128 px y se publica al doble. */
export const SIDE = 128
/** Fila donde pisa lo que hay de pie. */
export const FOOT = 111
const NIGHT: RGB = [12, 10, 26]

/** Lo difícil que es conseguirlo: el metal del marco. */
export type Tier = 'bronze' | 'silver' | 'gold' | 'amber'
const METAL: Readonly<Record<Tier, Ramp>> = {
  bronze: ramp('#b0683a', 1, '#2a1220', '#ffd9b0'),
  silver: ramp('#93a2b6', 1, '#1c2038', '#ffffff'),
  gold: ramp('#dda02c', 1, '#4a1f1a', '#fff6c8'),
  amber: ramp('#ef8a1e', 1, '#5a1c18', '#fff0b0'),
}

const GLYPHS: Readonly<Record<string, readonly string[]>> = {
  0: ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
  1: ['..#..', '.##..', '#.#..', '..#..', '..#..', '..#..', '#####'],
  2: ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
  3: ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
  4: ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
  5: ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
  6: ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
  7: ['#####', '....#', '...#.', '..#..', '..#..', '.#...', '.#...'],
  8: ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
  9: ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
  '−': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
  '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
}

/** Vuelca una imagen suelta en un lienzo del juego. */
export function toCanvas(img: SoftImage): HTMLCanvasElement {
  const c = createCanvas(img.width, img.height)
  ctx2d(c).putImageData(img as unknown as ImageData, 0, 0)
  return c
}

/** Icono del juego redibujado a `k`×16 px (k = 2, 3, 4, 5 o 6), con volumen. */
export function bigIcon(id: IconId, k: number): HTMLCanvasElement {
  const four = twice(twice(pixelsOf(iconCanvas(id))))
  if (k === 4) return toCanvas(thinned(embossed(four, 5), 2))
  if (k < 4) return toCanvas(shrinkTo(thinned(embossed(four, 5), 3), k * 16, k * 16))
  return toCanvas(thinned(embossed(shrinkTo(twice(four), k * 16, k * 16), 7), 2))
}

const FIT = { gear: 0, outfit: 0, gadget: 0, palette: 0, hideHat: false }
/** Alguien del equipo de cuerpo entero (96 × 90, con los pies en la fila 87 y el cuerpo en la columna 48). */
export function person(id: SpecialistId, move: Move, frame: number, tier = 0, kit: Kit | null = null): HTMLCanvasElement {
  const c = createCanvas(96, 90)
  ctx2d(c).drawImage(moveStrip(id, { ...FIT, gear: tier, outfit: tier, gadget: tier }, kit, move).canvas, -frame * 96, 0)
  return c
}
/** Retrato de busto de 80 px. */
export function bust(id: SpecialistId, tier = 0, kit: Kit | null = null, face: Face = 'happy'): HTMLCanvasElement {
  return toCanvas(twice(pixelsOf(specialistPortrait(id, { ...FIT, gear: tier, outfit: tier, gadget: tier }, kit, face))))
}

export interface PutO {
  readonly flip?: boolean
  /** Cerco: sombra (por defecto) o un color que brilla. */
  readonly halo?: string | null
  /** Sombra en el suelo, bajo la fila en la que apoya. */
  readonly ground?: boolean
  readonly alpha?: number
}

export class Picture {
  readonly p = new Painter(SIDE, SIDE)

  /** Fondo: un trozo de paisaje del juego (de 140 px de alto), apagado lo justo para que mande lo de delante. */
  scene(c: HTMLCanvasElement, veil = 0.18, to: RGB = NIGHT): this {
    this.p.paste(c, 0, SIDE - c.height)
    this.p.grade([0.92, 1, 1, 1, 0, 0, 0], to, veil)
    return this
  }

  /** Rayos de luz que salen de detrás de lo que se celebra. */
  rays(cx: number, cy: number, c: string, k = 0.3, n = 12): this {
    const col = rgb(c)
    this.p.area(0, 0, SIDE, SIDE, (x, y) => {
      const d = Math.hypot(x - cx, y - cy)
      const a = Math.sin(Math.atan2(y - cy, x - cx) * n)
      const v = (a > 0.05 ? 1 : 0.35) * clamp(1 - d / 84, 0, 1)
      const t = (Math.floor(v * 4 + bayer(x, y)) / 4) * k
      const at = this.p.get(x, y)
      return at && t > 0 ? mix(at, col, t) : null
    })
    return this
  }

  glow(cx: number, cy: number, r: number, c: string, a = 0.5): this {
    this.p.glow(cx, cy, r, r, rgb(c), a, true)
    return this
  }

  /** Coloca un dibujo con su cerco, para que se despegue del fondo. `x`, `y` = su esquina. */
  put(c: HTMLCanvasElement, x: number, y: number, o: PutO = {}): this {
    const src = pixelsOf(c)
    const { width: w, height: h } = src
    x = Math.round(x)
    y = Math.round(y)
    const at = (i: number, j: number): number => (i < 0 || j < 0 || i >= w || j >= h ? 0 : (src.data[(j * w + (o.flip ? w - 1 - i : i)) * 4 + 3] ?? 0))
    if (o.ground) {
      let x0 = w
      let x1 = 0
      let foot = 0
      for (let j = h - 1; j >= 0 && foot === 0; j--) for (let i = 0; i < w; i++) if (at(i, j) > 120) foot = j
      for (let j = Math.max(0, foot - 6); j <= foot; j++) for (let i = 0; i < w; i++) if (at(i, j) > 120) { x0 = Math.min(x0, i); x1 = Math.max(x1, i) }
      const cx = x + (x0 + x1) / 2
      const rx = (x1 - x0) / 2 + 7
      this.p.area(cx - rx, y + foot - 4, cx + rx, y + foot + 6, (i, j) => {
        const d = Math.hypot((i - cx) / rx, (j - y - foot - 1) / 4.6)
        const under = this.p.get(i, j)
        return d < 1 && under ? mix(under, NIGHT, d < 0.72 ? 0.5 : 0.3) : null
      })
    }
    if (o.halo !== null) {
      const c0 = o.halo ? rgb(o.halo) : NIGHT
      const reach = o.halo ? 3 : 2
      for (let j = -reach; j < h + reach; j++) for (let i = -reach; i < w + reach; i++) {
        if (at(i, j) > 120) continue
        let near = 9
        for (let b = -reach; b <= reach; b++) for (let a = -reach; a <= reach; a++) if (at(i + a, j + b) > 120) near = Math.min(near, Math.hypot(a, b))
        if (near <= reach + 0.2) this.p.put(x + i, y + j, c0, o.halo ? 0.85 - near * 0.2 : 0.55 - near * 0.13)
      }
    }
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const a = at(i, j) / 255
      const k = (j * w + (o.flip ? w - 1 - i : i)) * 4
      if (a > 0) this.p.put(x + i, y + j, [src.data[k] ?? 0, src.data[k + 1] ?? 0, src.data[k + 2] ?? 0], a * (o.alpha ?? 1))
    }
    return this
  }

  /** Dibujo centrado en `cx` que pisa la fila `foot`. */
  stand(c: HTMLCanvasElement, cx: number, foot = FOOT, o: PutO = {}): this {
    return this.put(c, cx - c.width / 2, foot - c.height + 1, { ground: true, ...o })
  }

  dino(id: SpeciesId, cx: number, foot: number, w: number, h: number, o: PutO & { rare?: boolean } = {}): this {
    return this.stand(dinoDrawing(id, w, h, o.rare), cx, foot, o)
  }

  who(id: SpecialistId, move: Move, frame: number, cx: number, o: PutO & { tier?: number; kit?: Kit | null } = {}): this {
    return this.put(person(id, move, frame, o.tier, o.kit ?? null), cx - 48, FOOT - 86, { ground: true, ...o })
  }

  icon(id: IconId, cx: number, cy: number, k = 5, o: PutO = {}): this {
    return this.put(bigIcon(id, k), cx - k * 8, cy - k * 8, o)
  }

  /** Destellos de cuatro puntas. */
  sparks(list: readonly (readonly [number, number, number])[], c = '#fff6d0'): this {
    const col = rgb(c)
    for (const [x, y, r] of list) for (let d = -r; d <= r; d++) {
      const a = 1 - Math.abs(d) / (r + 1)
      this.p.put(x + d, y, col, a)
      this.p.put(x, y + d, col, a)
      if (Math.abs(d) < r / 2.4) for (const s of [-1, 1] as const) this.p.put(x + d, y + s, col, a * 0.8)
    }
    return this
  }

  /** Marco del metal que toca y, si el logro cuenta algo, su placa con la cifra. */
  frame(tier: Tier, count = ''): this {
    const { p } = this
    const r = METAL[tier]
    const E = SIDE - 1
    // Viñeta: las esquinas se oscurecen un poco.
    p.area(0, 0, SIDE, SIDE, (x, y) => {
      const v = clamp(Math.hypot(x - 64, y - 60) / 84 - 0.62, 0, 0.38) * 1.5
      const at = p.get(x, y)
      return at && v > 0 ? mix(at, NIGHT, Math.floor(v * 8 + bayer(x, y)) / 8) : null
    })
    p.area(0, 0, SIDE, SIDE, (x, y) => {
      const d = Math.min(x, y, E - x, E - y)
      if (d > 5) return null
      if (d === 0 || d === 5) return tone(r, -1.6)
      // Arriba y a la izquierda da la luz; el canto de dentro, al revés.
      const lit = (x === d || y === d) && x + y < E ? 1 : -1
      const l = d === 1 ? 0.75 * lit : d === 4 ? -0.6 * lit : 0.1 + 0.12 * lit
      return tone(r, l + ((x + y) % 24 === 0 && d > 1 && d < 4 ? -0.4 : 0))
    })
    for (const [cx, cy] of [[6, 6], [E - 6, 6], [6, E - 6], [E - 6, E - 6]] as const) {
      const gem = tier === 'amber' || tier === 'gold'
      p.area(cx - 7, cy - 7, cx + 8, cy + 8, (x, y) => {
        const d = Math.abs(x - cx) + Math.abs(y - cy)
        if (d > 8 || x < 0 || y < 0) return null
        if (d === 8) return tone(r, -1.6)
        const l = -((x - cx) + (y - cy)) * 0.13
        if (gem && d < 5) return d === 4 ? tone(r, -1.4) : tone(METAL.amber, l * 1.5 + 0.35)
        return tone(r, l + (d === 7 ? 0.3 : 0) - (d < 3 ? 0.45 : 0))
      })
    }
    if (tier === 'amber') {
      // El más alto lleva además luz propia por dentro.
      p.area(6, 6, SIDE - 6, SIDE - 6, (x, y) => {
        const d = Math.min(x, y, E - x, E - y) - 6
        const at = p.get(x, y)
        return d < 5 && at ? mix(at, rgb('#ffb43c'), (1 - d / 5) * 0.55 * (0.6 + bayer(x, y) * 0.5)) : null
      })
    }
    if (count) this.plate(count, r)
    return this
  }

  private plate(text: string, r: Ramp): void {
    const n = [...text].length
    const w = n * 12 + 9
    const h = 22
    const x0 = SIDE - 9 - w
    const y0 = SIDE - 9 - h
    const { p } = this
    p.area(x0 - 2, y0 - 2, x0 + w + 2, y0 + h + 2, (x, y) => {
      const d = Math.min(x - x0, y - y0, x0 + w - 1 - x, y0 + h - 1 - y)
      const corner = Math.min(x - x0, x0 + w - 1 - x) + Math.min(y - y0, y0 + h - 1 - y)
      if (corner < 2 || d < -2) return null
      if (d < 0) return d === -1 || corner > 3 ? NIGHT : null
      if (d < 2) return tone(r, d === 0 ? (x - x0 < y0 + h - y ? 0.8 : -0.5) : 0)
      return mix([34, 24, 44], [18, 14, 30], (y - y0) / h)
    })
    ;[...text].forEach((ch, i) => {
      const g = GLYPHS[ch]
      if (!g) throw new Error(`Falta la cifra ${ch}`)
      for (let j = 0; j < 14; j++) for (let k = 0; k < 10; k++) {
        const on = (a: number, b: number): boolean => g[b]?.[a] === '#'
        const [a, b] = [k >> 1, j >> 1]
        // Las esquinas se redondean mirando a los vecinos, como al ampliar los iconos.
        const [sx, sy] = [k & 1 ? 1 : -1, j & 1 ? 1 : -1]
        const fill = on(a, b) ? on(a + sx, b) || on(a, b + sy) || on(a - sx, b) !== on(a, b - sy) || !(on(a - sx, b) && on(a, b - sy)) : on(a + sx, b) && on(a, b + sy) && !on(a - sx, b) && !on(a, b - sy)
        if (!fill) continue
        const [x, y] = [x0 + 6 + i * 12 + k, y0 + 4 + j]
        p.put(x, y + 1, NIGHT)
        p.put(x, y, tone(r, 1.15 - j * 0.07))
      }
    })
  }
}
