import type { PaintId } from '../../game/progression/Livery'
import { AMBER } from '../art/build'
import { clamp, type Painter, ramp, type RGB, type Ramp } from '../art/Painter'
import { CREAM, TEAL } from '../park/parkKit'
import { HULL, OLIVE, SAND } from './kit'

/**
 * (L4·46) Pinturas de los vehículos. Cada una son sus rampas —chapa, casco, lona, franja y filete— y, si lo lleva,
 * un dibujo sobre la chapa: manchas de camuflaje, dunas, esquirlas de hielo, vetas de lava o filigrana.
 */
export interface Livery {
  readonly body: Ramp
  readonly hull: Ramp
  readonly cab: Ramp
  readonly cloth: Ramp
  /** Segunda lona del toldo a rayas. */
  readonly cloth2: Ramp
  readonly stripe: Ramp
  readonly fin: Ramp
  readonly trim: Ramp
  readonly mark: ((p: Painter, x: number, y: number) => Mark | null) | null
}
/** Rampa del dibujo en un punto y cuánto cambia su luz. */
export type Mark = readonly [Ramp, number]

const CANVAS = ramp('#f2e6c8', 0.9, '#7a6478', '#ffffff')
const G1 = ramp('#7f9a4c', 1, '#1f3040', '#f0f8b8')
const G2 = ramp('#4c6e3a', 1, '#16263a', '#c8e88a')
const G3 = ramp('#8a6a42', 1, '#33203a', '#f0d8a0')
const D1 = ramp('#e8a868', 1, '#74343c', '#fff0cc')
const D2 = ramp('#c8743e', 1, '#5a2434', '#ffd8a0')
const D3 = ramp('#f4d49a', 0.9, '#8a5a4a', '#fffbe4')
const I1 = ramp('#e4eef4', 0.85, '#5a7aa8', '#ffffff')
const I2 = ramp('#9cc0dc', 1, '#34508a', '#f4ffff')
const ORANGE = ramp('#f07a34', 1, '#6a1c2c', '#ffe0a8')
const O1 = ramp('#4c4a60', 1, '#100e22', '#c4bce0')
const LAVA = ramp('#ff7a2c', 1, '#8a1c24', '#ffe48a')
const RUBY = ramp('#a82c3c', 1, '#34102c', '#ffb09a')
const GOLD = ramp('#f0b83c', 1.15, '#7a2c1c', '#fffbd8')
const GILT = ramp('#fbe08a', 1, '#a0581c', '#ffffff')
const WINE = ramp('#8a2440', 1, '#280e30', '#ffa8a0')

/** Ruido de dos tamaños, para manchas de bordes sueltos. */
const patch = (p: Painter, x: number, y: number, s: number, k: number): number => p.noise(x, y * 1.35, s, k) * 0.75 + p.noise(x, y, s * 0.4, k + 9) * 0.25

const LIVERIES: Readonly<Record<PaintId, Livery>> = {
  classic: { body: SAND, hull: HULL, cab: ramp('#86a05a', 1, '#26344a', '#f2f8c0'), cloth: OLIVE, cloth2: CANVAS, stripe: TEAL, fin: TEAL, trim: AMBER, mark: null },
  jungle: {
    body: G1, hull: G1, cab: G1, cloth: G2, cloth2: ramp('#c8c890', 0.9, '#4a5a4a', '#fbffe0'), stripe: G3, fin: G2, trim: CREAM,
    mark: (p, x, y) => {
      const a = patch(p, x, y, 13, 31)
      if (a > 0.6) return [G2, 0]
      return patch(p, x + 40, y, 11, 57) > 0.64 ? [G3, -0.05] : null
    },
  },
  gobi: {
    body: D1, hull: D1, cab: D1, cloth: D2, cloth2: D3, stripe: D2, fin: D2, trim: D3,
    mark: (_p, x, y) => {
      // Crestas de duna que corren por el costado.
      const d = (y + Math.sin(x * 0.075) * 3.2 + Math.sin(x * 0.031 + 1) * 3) % 11
      return d >= 0 && d < 1.6 ? [D3, 0.15] : d >= 1.6 && d < 4.4 ? [D2, 0.1] : null
    },
  },
  arctic: {
    body: I1, hull: I1, cab: I1, cloth: I2, cloth2: I1, stripe: ORANGE, fin: ORANGE, trim: I2,
    mark: (_p, x, y) => {
      // Esquirlas de hielo en diagonal.
      const a = Math.floor((x + y * 0.8) / 15)
      const b = Math.floor((x - y * 1.7) / 19)
      return (a * 7 + b * 5) % 4 === 0 ? [I2, 0.15] : null
    },
  },
  obsidian: {
    body: O1, hull: O1, cab: O1, cloth: RUBY, cloth2: ramp('#6a6478', 0.9, '#1c1830', '#dcd4f0'), stripe: LAVA, fin: RUBY, trim: LAVA,
    mark: (p, x, y) => {
      // Vetas de lava: donde se cruzan dos campos de ruido; alrededor, el vidrio brilla.
      const v = Math.abs(p.noise(x, y * 1.2, 12, 71) + p.noise(x, y, 5, 73) * 0.35 - 0.68)
      return v < 0.022 ? [LAVA, 0.5] : v < 0.05 ? [LAVA, -0.75] : (x - y * 1.3 + 400) % 37 < 4 ? [O1, 0.45] : null
    },
  },
  gold: {
    body: GOLD, hull: GOLD, cab: GOLD, cloth: WINE, cloth2: GILT, stripe: WINE, fin: WINE, trim: GILT,
    mark: (_p, x, y) => {
      // Bruñido en bandas y una greca de rombos.
      if ((x + y * 0.7 + 300) % 46 < 7) return [GOLD, 0.35]
      return (Math.abs(((x + 200) % 12) - 6) + Math.abs((y % 24) - 9)) === 4 ? [GILT, 0.3] : null
    },
  },
}

export const liveryOf = (id: PaintId): Livery => LIVERIES[id]

/** Tono de la chapa en un punto: la rampa base o la del dibujo, con la misma luz. */
export function coat(l: Livery, base: Ramp, p: Painter, x: number, y: number, light: number): RGB {
  const m = l.mark?.(p, x, y)
  return m ? pickTone(m[0], light + m[1]) : pickTone(base, light)
}

const pickTone = (r: Ramp, l: number): RGB => r[clamp(Math.round(3 + l * 3), 0, 6)] ?? r[3]

/** Muestra de la pintura para el Guardarropa. */
export const vehicleSwatch = (id: PaintId): readonly [string, string] => {
  const l = LIVERIES[id]
  return [cssOf(l.body[3]), cssOf(id === 'classic' ? l.stripe[3] : (id === 'jungle' ? G2 : id === 'gobi' ? D2 : id === 'arctic' ? I2 : id === 'obsidian' ? LAVA : WINE)[3])]
}
const cssOf = (c: RGB): string => `rgb(${c.map(Math.round).join(',')})`
