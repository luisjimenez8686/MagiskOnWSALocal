/**
 * Materiales y rampas de color de los animales. Cada material tiene siete tonos: 0 sombra profunda,
 * 1 sombra, 2 base, 3 luz, 4 brillo, 5 contorno exterior y 6 línea interior. Las sombras giran hacia el azul y
 * las luces hacia el amarillo, como en el resto del pixel art del juego.
 */
export const M = {
  none: 0, body: 1, belly: 2, pat: 3, accent: 4, horn: 5, beak: 6, mouth: 7, tongue: 8, tooth: 9, white: 10, iris: 11, pupil: 12,
  far: 13, skin: 14, accent2: 15, farAccent: 16, leaf: 17, meat: 18, fish: 19, farHorn: 20, farSkin: 21,
} as const
export type Mat = (typeof M)[keyof typeof M]
export const MAT_COUNT = 22
export const TONE_COUNT = 7

/** Colores de una especie: cuerpo, vientre, patrón, acento, iris y (opcional) piel desnuda, cuerno y pico. */
export interface Skin {
  readonly body: string
  readonly belly: string
  readonly pat: string
  readonly accent: string
  readonly iris?: string
  readonly skin?: string
  readonly horn?: string
  readonly beak?: string
  readonly accent2?: string
}

export function hexRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const mx = Math.max(r, g, b)
  const mn = Math.min(r, g, b)
  const l = (mx + mn) / 2
  if (mx === mn) return [0, 0, l]
  const d = mx - mn
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn)
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}

function hslRgb(h: number, s: number, l: number): [number, number, number] {
  s = Math.max(0, Math.min(1, s))
  l = Math.max(0, Math.min(1, l))
  h = ((h % 1) + 1) % 1
  const f = (n: number): number => {
    const k = (n + h * 12) % 12
    const a = s * Math.min(l, 1 - l)
    return Math.round((l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))) * 255)
  }
  return [f(0), f(8), f(4)]
}

/** Acerca el matiz `h` al objetivo por el camino corto. */
function lean(h: number, target: number, k: number): number {
  let d = target - h
  if (d > 0.5) d -= 1
  if (d < -0.5) d += 1
  return h + d * k
}

const BLUE = 0.68
const GOLD = 0.13

/** Escribe la rampa de un color en `out` (RGB por tono). `dim` oscurece todo (extremidades lejanas). */
function ramp(out: Uint8Array, mat: Mat, hex: string, dim = 0): void {
  const [h, s0, l0] = rgbHsl(...hexRgb(hex))
  const l = Math.max(0.06, l0 - dim)
  const s = s0
  // Los colores muy claros necesitan sombras más marcadas para no perder volumen; los muy oscuros, más luz.
  const down = 0.1 + l * 0.08
  const up = 0.05 + (1 - l) * 0.09
  const set = (tone: number, c: readonly [number, number, number]): void => {
    const i = (mat * TONE_COUNT + tone) * 3
    out[i] = c[0]; out[i + 1] = c[1]; out[i + 2] = c[2]
  }
  const cold = s < 0.06 ? 0 : 1
  set(0, hslRgb(lean(h, BLUE, 0.16 * cold), s * 0.95 + 0.04, l - down * 2))
  set(1, hslRgb(lean(h, BLUE, 0.07 * cold), s * 1.02 + 0.02, l - down))
  set(2, hslRgb(h, s, l))
  set(3, hslRgb(lean(h, GOLD, 0.1 * cold), s * 1.02, l + up))
  set(4, hslRgb(lean(h, GOLD, 0.2 * cold), s * 0.98, l + up * 2.1))
  set(5, hslRgb(lean(h, BLUE, 0.22 * cold), Math.min(0.5, s * 0.7 + 0.08), 0.1 + l * 0.04))
  set(6, hslRgb(lean(h, BLUE, 0.18 * cold), Math.min(0.62, s * 0.85 + 0.05), Math.max(0.12, l - down * 2.9)))
}

/**
 * La misma piel vista de tres cuartos o de frente: lo lejano (patas, brazos y alas del otro lado, más oscuros de perfil)
 * se iguala con lo cercano conforme el animal da la cara. `k` = 0 de perfil, 1 de frente.
 */
export function turnTable(table: Uint8Array, k: number): Uint8Array {
  const out = table.slice()
  const stride = TONE_COUNT * 3
  for (const [far, near] of [[M.far, M.body], [M.farAccent, M.accent], [M.farSkin, M.skin], [M.farHorn, M.horn]] as const) {
    for (let i = 0; i < stride; i++) {
      const a = table[far * stride + i] ?? 0
      out[far * stride + i] = Math.round(a + ((table[near * stride + i] ?? 0) - a) * k)
    }
  }
  return out
}

/** Tabla de color `[material][tono]` de una piel (se calcula una vez por especie y variante). */
export function colorTable(k: Skin): Uint8Array {
  const out = new Uint8Array(MAT_COUNT * TONE_COUNT * 3)
  const horn = k.horn ?? '#e2d6b4'
  ramp(out, M.body, k.body)
  ramp(out, M.belly, k.belly)
  ramp(out, M.pat, k.pat)
  ramp(out, M.accent, k.accent)
  ramp(out, M.accent2, k.accent2 ?? k.pat)
  ramp(out, M.horn, horn)
  ramp(out, M.beak, k.beak ?? '#d9a24a')
  ramp(out, M.skin, k.skin ?? k.accent)
  ramp(out, M.far, k.body, 0.1)
  ramp(out, M.farAccent, k.accent, 0.12)
  ramp(out, M.farSkin, k.skin ?? k.accent, 0.11)
  ramp(out, M.farHorn, horn, 0.18)
  ramp(out, M.mouth, '#8a2540')
  ramp(out, M.tongue, '#ea6b84')
  ramp(out, M.tooth, '#f3f0e2')
  ramp(out, M.white, '#fbfaf2')
  ramp(out, M.iris, k.iris ?? '#f2a93b')
  ramp(out, M.pupil, '#16131f')
  ramp(out, M.leaf, '#5fae3c')
  ramp(out, M.meat, '#b83a34')
  ramp(out, M.fish, '#8fb6cc')
  return out
}
