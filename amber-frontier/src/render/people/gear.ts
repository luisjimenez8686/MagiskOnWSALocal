import { AMBER, DARK_STEEL, GLASS, LIT, OAK, STEEL, WHITE } from '../art/build'
import { ramp, rgb, tone, type Painter, type Ramp, type RGB } from '../art/Painter'
import { box, part, tube, type Bones, type Pt } from './Figure'
import { amberOf, EMBER, fitted, PLATE, sealOf, studOf, type Fit } from './seals'

/** Herramientas, armas de sedación, mochilas y aparatos del equipo de campo, a escala (35 px = 1 m) y con nivel de equipo. */
const TIERS: readonly Ramp[] = ['#8f9aa6', '#c6d0da', '#4f97ee', '#9a76ee', '#f09a24', '#ffd24e'].map((c) => ramp(c, 1, '#2a2348', '#fffbe6'))
/** Metal del nivel: gris, plata, azul, violeta, ámbar y oro. */
export const tierRamp = (t: number): Ramp => TIERS[Math.max(0, Math.min(5, t))] ?? STEEL

/** Metal de trabajo: acero con detalles del nivel; la herramienta de nivel 5 es de oro. */
const body = (t: number): Ramp => (t >= 5 ? tierRamp(5) : t <= 1 ? tierRamp(t) : STEEL)

/** Dónde lleva cada instrumento los detalles de su calibración. */
const FITS = {
  rifle: { bands: [9.4, 14, 18.4], gems: [[0.4, -1.8, 1.5, 1.2], [-8.4, -0.8, 1.5, 1]], vein: (a, b) => a > 9 && a < 20 && b >= -4 && b < -3.2 && Math.round(a) % 3 !== 0 },
  glasses: { bands: [-1.4], gems: [] },
  bag: { bands: [], gems: [[0, 3, 1.5, 1.2], [-4.6, 7.4, 1, 1], [4.6, 7.4, 1, 1]] },
  injector: { bands: [5.2], gems: [[-0.8, -2.2, 1, 1]] },
  camera: { bands: [4.4], gems: [[-1.2, 0.4, 1.2, 1.2]] },
  hammer: { bands: [3, 6], gems: [[9.8, 1, 1.1, 1.2], [-2.2, 0, 0.8, 0.8]] },
  resonator: { bands: [8.4], gems: [[3.4, -1.6, 1.6, 1.4], [-6.8, -1.4, 0.8, 1.2]], vein: (a, b) => a > 10 && a < 11.6 && Math.round(b) % 2 === 0 },
  radio: { bands: [], gems: [[0.6, 1.6, 1.1, 1]], vein: (a, b) => a >= 1 && a < 2 && b < -9 },
  flare: { bands: [6], gems: [[1.6, -3, 1.2, 1], [-0.9, 2.2, 0.8, 0.8]], vein: (a, b) => a >= 9.2 && b < -1.6 && b > -4.4 },
  wrench: { bands: [0.4, 3.4], gems: [[6.6, 0, 1, 1], [-2.2, 0, 0.8, 0.8]] },
  dna: { bands: [], gems: [[0, 3, 1.4, 1.1], [-5.8, 9, 0.8, 0.8], [5.8, 9, 0.8, 0.8]] },
} as const satisfies Record<string, Fit>

export const LEATHER = ramp('#9a5f36', 1, '#3a1a22', '#ffdca6')
export const DARK_LEATHER = ramp('#6a4230', 1, '#26121c', '#e8b48a')
export const BLACK = ramp('#3a3d4c', 1, '#11121e', '#aab4cc')
const CYAN = ramp('#38c8dc', 1, '#12506e', '#efffff')
const GREEN = ramp('#38d08a', 1, '#0e5a4a', '#eafff0')
const ORANGE = ramp('#f0762c', 1, '#7a1f24', '#fff0c0')
const CLOTH = ramp('#cdb98a', 1, '#5a3c4a', '#fff6d6')
const RED = ramp('#d8463c', 1, '#5a1330', '#ffe0b8')
export const SPARK = rgb('#fff6c8')

/** Rifle de dardos sedantes de un metro: culata de madera, cámara del dardo y punta naranja. (En el agua, arpón de burbuja.) */
export function rifle(p: Painter, x: number, y: number, ang: number, tier: number, wet = false): void {
  const m = tierRamp(tier)
  const steel = tier >= 5 ? m : DARK_STEEL
  part(p, x, y, ang, 28, fitted(tier, FITS.rifle, (a, b) => {
    if (box(a, b, -13, -4, -2, 4)) {
      const top = -3.4 + (a + 2) * -0.06
      const bot = -0.4 - (a + 2) * 0.3
      if (b < top || b > bot) return null
      return a < -11.4 ? tone(BLACK, 0.1) : tone(wet ? DARK_STEEL : LEATHER, 0.5 - (b - top) * 0.22)
    }
    if (tier >= 3 && box(a, b, -1, -8, 9, -5)) return a > 7 ? tone(CYAN, 0.7) : tone(BLACK, 0.5 - (b + 8) * 0.25)
    if (tier >= 3 && (box(a, b, 1, -5, 2, -4) || box(a, b, 6, -5, 7, -4))) return tone(BLACK, 0)
    if (tier < 3 && box(a, b, 19, -6, 20, -4)) return tone(BLACK, 0.2)
    if (box(a, b, -2.6, -4, 8, 0)) return b < -3 ? tone(m, 0.75) : tone(steel, a > 1 && a < 5 ? 0.35 : -0.1 - b * 0.05)
    if (box(a, b, -2, 0, 0.6, 4)) return tone(DARK_LEATHER, 0.2 - b * 0.1)
    if (box(a, b, 1, 0, 3, 1.4)) return tone(BLACK, 0)
    if (box(a, b, 3.4, 0, 8, 2.8)) return sealOf(tier) >= 2 ? amberOf(sealOf(tier), 0.6 - b * 0.5) : tone(CYAN, 0.6 - b * 0.35)
    if (box(a, b, 8, -3, 16, 0)) return tone(wet ? BLACK : LEATHER, 0.35 - (b + 3) * 0.3 - (Math.round(a) % 3 === 0 ? 0.35 : 0))
    if (box(a, b, 8, -4, 23, -2.4) && !(a < 16 && b >= -3)) return a >= 20.6 ? tone(ORANGE, 0.5) : a >= 16 && a < 17.6 ? tone(m, 0.7) : tone(STEEL, b < -3.4 ? 0.7 : 0)
    if (wet && a >= 23 && a < 27 && Math.abs(b + 3.2) < 0.9 + (a < 25 ? 0.8 : 0)) return tone(STEEL, 0.8)
    return null
  }), { ink: 0.64, shadow: 0.24 })
}

/** Prismáticos: `up` = a la altura de los ojos (de lado); si no, colgados sobre el pecho. */
export function binoculars(p: Painter, x: number, y: number, tier: number, up: boolean, glint = false): void {
  const m = tierRamp(tier)
  const seal = sealOf(tier)
  const lens = (l: number): RGB => (seal >= 2 ? amberOf(seal, l) : tone(CYAN, l))
  if (up) {
    part(p, x, y, 0, 10, fitted(tier, FITS.glasses, (a, b) => {
      if (a < -3 || a > 6) return null
      const h = a < -1.4 ? 1.4 : a < 3 ? 2.4 : 3
      if (Math.abs(b) > h) return null
      if (a > 5) return glint ? SPARK : lens(0.45 - b * 0.2)
      if (a >= 2.6 && a < 3.6) return tone(m, 0.6 - b * 0.2)
      return tone(BLACK, 0.4 - b * 0.28)
    }))
    return
  }
  part(p, x, y, 0, 6, (a, b) => {
    if (a < -4 || a >= 4 || b < -2 || b >= 4) return null
    if (Math.abs(a) < 1) return b < 1 ? tone(m, 0.4) : null
    if (seal >= 1 && b >= 1.6 && b < 2.6) return tone(PLATE, 0.6 - (a > 0 ? 0.3 : 0))
    return b >= 2.6 ? lens(a > 0 ? 0 : 0.5) : tone(BLACK, (b < -1 ? 0.5 : 0.05) - (a > 0 ? 0.15 : -0.1))
  }, { ink: 0.55, shadow: 0.25 })
}

/** Maletín veterinario colgado de la mano. */
export function medBag(p: Painter, ha: Pt, tier: number, body: Ramp): void {
  const m = tierRamp(tier)
  part(p, ha[0] + 0.5, ha[1] + 2, 0, 14, fitted(tier, FITS.bag, (a, b) => {
    if (b < 2) return Math.abs(a) < 3.6 && (b < 0.6 || Math.abs(a) > 2.4) && b >= 0 ? tone(DARK_LEATHER, 0.3) : null
    if (Math.abs(a) > 6.8 || b >= 11.4 || (b > 10 && Math.abs(a) > 6)) return null
    if (b < 3.2) return tone(m, 0.7)
    // Cantoneras.
    if (sealOf(tier) >= 1 && b > 8.6 && Math.abs(a) > 4.6 + (11.4 - b) * 0.5) return tone(PLATE, a > 0 ? 0.2 : 0.65)
    if ((Math.abs(a) < 1.1 && b > 4.6 && b < 9.6) || (Math.abs(b - 7) < 1.1 && Math.abs(a) < 2.7)) return tone(WHITE, 0.8)
    return tone(body, 0.42 - (b - 3) * 0.09 - a * 0.035 - (tier >= 3 && (a < -5.6 || a > 5.4) ? 0.5 : 0))
  }))
}

/** Pistola inyectora de calmante: cuerpo blanco, vial celeste y aguja fina. */
export function injector(p: Painter, x: number, y: number, ang: number, tier: number): void {
  const m = tierRamp(tier)
  part(p, x, y, ang, 16, fitted(tier, FITS.injector, (a, b) => {
    if (box(a, b, -2.4, -4, 7, -0.6)) return a > 0.4 && a < 5 && b < -1.6 ? (sealOf(tier) >= 2 ? amberOf(sealOf(tier), 0.75 - (b + 4) * 0.4) : tone(CYAN, 0.75 - (b + 4) * 0.3)) : tone(WHITE, 0.7 - (b + 4) * 0.25)
    if (box(a, b, 7, -3.4, 8.6, -1)) return tone(m, 0.6)
    if (box(a, b, 8.6, -2.6, 12.6, -1.6)) return tone(STEEL, 0.85)
    if (box(a, b, -2, -0.6, 0.8, 3.6)) return tone(tier >= 3 ? m : DARK_STEEL, 0.1)
    if (box(a, b, -4, -3.2, -2.4, -1.4)) return tone(m, 0.3)
    return null
  }))
}

/** Campana del fonendoscopio en la mano. */
export function stethoscopeBell(p: Painter, x: number, y: number): void {
  part(p, x, y, 0, 4, (a, b) => (Math.hypot(a, b) < 2.3 ? tone(STEEL, 0.6 - (a + b) * 0.2) : null))
}

export function tablet(p: Painter, x: number, y: number, ang: number, beat: number, tier: number, c: Ramp = CYAN): void {
  const seal = sealOf(tier)
  part(p, x, y, ang, 9, (a, b) => {
    if (Math.abs(a) > 6 || Math.abs(b) > 4.4) return null
    if (Math.abs(a) > 5 || Math.abs(b) > 3.4) return seal >= 1 && Math.abs(a) > 4 && Math.abs(b) > 2.4 ? tone(PLATE, 0.6) : tone(BLACK, 0.35)
    const wave = Math.sin(a * 1.7 + beat * 1.2) * (Math.round(a + beat) % 5 === 0 ? 2.4 : 0.7)
    return Math.abs(b - wave) < 0.8 ? (seal >= 2 ? amberOf(seal, 0.7) : rgb('#f2fffa')) : tone(c, -0.35 - b * 0.08)
  })
}

/** Cámara réflex: a los ojos o colgada; el objetivo crece con el nivel. */
export function camera(p: Painter, x: number, y: number, tier: number, flash: boolean, ang = 0): void {
  const m = tierRamp(tier)
  const lens = tier >= 3 ? 12 : tier >= 1 ? 8.6 : 7
  part(p, x, y, ang, 18, fitted(tier, FITS.camera, (a, b) => {
    if (box(a, b, -4, -3, 4, 4)) return b < -2 ? tone(m, 0.5) : a < -2.4 ? tone(BLACK, -0.2) : tone(BLACK, 0.35 - b * 0.12)
    if (box(a, b, -2, -5.4, 2, -3)) return tone(BLACK, 0.4)
    if (tier >= 2 && box(a, b, -1.4, -9, 3.6, -5.4)) return a > 2 ? (flash ? SPARK : tone(LIT, 0.4)) : tone(BLACK, 0.2)
    if (box(a, b, 4, -2.4, lens, 3.4)) {
      if (a >= lens - 1.2) return sealOf(tier) >= 2 ? amberOf(sealOf(tier), 0.5 - b * 0.3) : tone(CYAN, 0.6 - b * 0.18)
      if (sealOf(tier) >= 1 && a >= lens - 2.4) return tone(PLATE, 0.7 - b * 0.2)
      if (Math.abs(a - lens + 3) < 0.7) return tone(tier >= 4 ? m : RED, 0.4)
      return tone(a > lens - 2.6 ? BLACK : tier >= 3 ? WHITE : DARK_STEEL, 0.35 - b * 0.22 - (Math.round(a) % 2 ? 0.15 : 0))
    }
    return null
  }))
  if (!flash) return
  for (let r = 1; r <= 9; r++) for (const [dx, dy] of [[1, 0], [0.8, -0.62], [0.8, 0.62], [0.2, -1]] as const) p.put(x + 6 + dx * r, y - 7 + dy * r, r < 5 ? SPARK : tone(LIT, 0.6), r < 5 ? 1 : 0.6)
}

/** Piqueta de geología: mango de madera y cabeza de acero del nivel. */
export function hammer(p: Painter, ha: Pt, ang: number, tier: number): void {
  const m = body(tier)
  part(p, ha[0], ha[1], ang, 15, fitted(tier, FITS.hammer, (a, b) => {
    if (box(a, b, -3, -1, 8.4, 1)) return a < 2 ? tone(tier >= 2 ? BLACK : LEATHER, 0.1 - b * 0.2) : a > 6.4 && tier >= 2 ? tone(tierRamp(tier), 0.5) : tone(OAK, 0.4 - b * 0.3)
    if (a >= 8 && a < 11.4) {
      if (b >= -1.6 && b < 4) return tone(m, 0.7 - (a - 8) * 0.24)
      if (b < -1.6 && b > -7) return Math.abs(a - 9.6 + (b + 1.6) * 0.18) < 1.7 + (b + 1.6) * 0.27 ? tone(m, 0.6 - (a - 8) * 0.2) : null
    }
    return null
  }))
}

/** Resonador sísmico: caja con asa y plato de anillos que lanza la onda. */
export function resonator(p: Painter, x: number, y: number, tier: number, fire: boolean): void {
  const m = tierRamp(tier)
  part(p, x, y, 0, 22, fitted(tier, FITS.resonator, (a, b) => {
    if (box(a, b, -8, -5, 7, 2)) {
      if (b < -4) return tone(m, 0.8)
      if (box(a, b, -5.4, -3, 0, 0.4)) return Math.round(a) % 2 ? tone(GREEN, fire ? 0.9 : 0.35) : tone(BLACK, -0.3)
      if (tier >= 3 && box(a, b, 2, -3, 5, 0)) return tone(AMBER, 0.6)
      return tone(ramp('#d9a84a'), 0.35 - (b + 5) * 0.14)
    }
    if (box(a, b, -5, -8, 3, -6.6) || (box(a, b, -5, -6.6, -3.8, -5) || box(a, b, 1.8, -6.6, 3, -5))) return tone(BLACK, 0.4)
    if (box(a, b, -1, 2, 1.6, 5.4)) return tone(BLACK, 0.1)
    if (a >= 7 && a < 13) {
      const h = 2.4 + (a - 7) * 1.05
      if (Math.abs(b + 1.5) > h) return null
      if (a >= 11.6) return Math.round(b) % 3 === 0 ? tone(fire ? LIT : GLASS, 0.9) : tone(m, 0.35 - b * 0.08)
      return tone(DARK_STEEL, 0.4 - (b + 1.5) * 0.16)
    }
    return null
  }))
  if (tier >= 5) p.rect(x - 7, y - 4, 2, 1, tone(LIT, 1))
}

/** Radio de campo con antena y testigo. */
export function radio(p: Painter, x: number, y: number, tier: number, on: boolean): void {
  part(p, x, y, 0, 13, fitted(tier, FITS.radio, (a, b) => {
    if (box(a, b, 1, -11, 2, -5)) return tone(BLACK, 0.5)
    if (!box(a, b, -2, -5, 3, 4)) return null
    if (b < -4) return tone(tierRamp(tier), 0.6)
    if (sealOf(tier) >= 1 && (b < -3 || b >= 3)) return tone(PLATE, 0.6 - a * 0.15)
    if (box(a, b, -1, -3, 2, -1)) return tone(on ? GREEN : CYAN, on ? 0.8 : 0.1)
    return tone(BLACK, (Math.round(b) % 2 && b > 0 ? -0.3 : 0.3) - a * 0.1)
  }))
}

/** Lanzabengalas naranja de cañón ancho. */
export function flareGun(p: Painter, x: number, y: number, ang: number, tier: number): void {
  const m = tierRamp(tier)
  part(p, x, y, ang, 14, fitted(tier, FITS.flare, (a, b) => {
    if (box(a, b, -2.6, -5, 10, -0.8)) return a >= 8.4 ? tone(BLACK, 0.2) : a < 0 ? tone(m, 0.4 - b * 0.05) : tone(ORANGE, 0.65 - (b + 5) * 0.24)
    if (box(a, b, -2.4, -0.8, 0.8, 4)) return tone(BLACK, 0.25 - b * 0.08)
    if (box(a, b, 0.8, -0.8, 3, 0.8)) return tone(BLACK, 0)
    return null
  }))
}

/** Ámbar vivo como material: siempre uno de sus tres tonos exactos. */
const EMBERS: Ramp = [EMBER[2], EMBER[2], EMBER[2], EMBER[1], EMBER[1], EMBER[0], EMBER[0]]

/** Exobrazalete: placas articuladas sobre el antebrazo, testigos verdes y emisor en la palma. */
export function bracer(p: Painter, el: Pt, ha: Pt, tier: number, ring: boolean): void {
  const m = body(tier)
  const c = tierRamp(tier)
  const seal = sealOf(tier)
  const cuff = seal >= 1 ? PLATE : c
  const strip = seal >= 3 ? EMBERS : seal === 2 ? AMBER : GREEN
  const mid: Pt = [el[0] + (ha[0] - el[0]) * 0.22, el[1] + (ha[1] - el[1]) * 0.22]
  tube(p, [[mid[0], mid[1], 3.2], [ha[0], ha[1], 3]], (s, q) => (Math.round(s) % 4 === 3 ? BLACK : Math.round(s) === 0 || Math.round(s) === 1 ? cuff : q > -0.2 && q < 0.35 && Math.round(s) % 4 === 1 ? strip : m), { l: 0.05 })
  part(p, ha[0], ha[1] + 0.6, Math.atan2(ha[1] - el[1], ha[0] - el[0]), 8, (a, b) => {
    if (box(a, b, -1.6, -2.4, 3, 2.6)) return a > 1.6 ? (seal >= 2 ? amberOf(seal, ring ? 0.8 : 0.2 - b * 0.2) : tone(GREEN, ring ? 1 : 0.5)) : tone(BLACK, 0.3 - b * 0.12)
    return tier >= 3 && box(a, b, 3, -3.4, 4.4, 3.6) ? tone(c, 0.5) : null
  })
}

/** Llave inglesa. */
export function wrench(p: Painter, ha: Pt, ang: number, tier: number): void {
  const m = body(tier)
  part(p, ha[0], ha[1], ang, 12, fitted(tier, FITS.wrench, (a, b) => {
    if (box(a, b, -3, -1, 7, 1)) return tone(m, 0.45 - b * 0.25)
    const d = Math.hypot(a - 8.6, b)
    return d < 3 && !(a > 8.4 && Math.abs(b) < 1.1) ? tone(m, 0.5 - b * 0.15) : null
  }))
}

/** Chispas y polvo del trabajo. */
export function sparks(p: Painter, x: number, y: number, beat: number, c: Ramp): void {
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + beat * 1.3
    const r = 2 + ((i * 7 + beat * 3) % 7)
    p.put(x + Math.cos(a) * r, y - Math.abs(Math.sin(a)) * r, i % 3 === 0 ? SPARK : tone(c, 0.6 - r * 0.08), 1)
  }
}

/** Maletín de ADN: carcasa de acero con visor y vial brillante. */
export function dnaCase(p: Painter, ha: Pt, tier: number): void {
  const m = tierRamp(tier)
  part(p, ha[0] + 0.5, ha[1] + 2, 0, 14, fitted(tier, FITS.dna, (a, b) => {
    if (b < 2) return Math.abs(a) < 3.4 && (b < 0.6 || Math.abs(a) > 2.2) && b >= 0 ? tone(BLACK, 0.3) : null
    if (Math.abs(a) > 7 || b >= 11) return null
    if (b < 3 || Math.abs(b - 6.8) < 0.5) return tone(m, b < 3 ? 0.8 : -0.4)
    if (tier >= 3 && box(a, b, -4, 4, 4, 6.4)) return Math.round(a) % 3 === 0 ? (sealOf(tier) >= 2 ? amberOf(sealOf(tier), 0.5 - (b - 5) * 0.5) : tone(GREEN, 0.9)) : tone(BLACK, -0.2)
    if (Math.abs(a) > 5.6) return sealOf(tier) >= 1 ? tone(PLATE, a > 0 ? 0.1 : 0.55) : tone(BLACK, 0.2)
    return tone(DARK_STEEL, 0.5 - (b - 3) * 0.09)
  }))
}

/** Bolsa de cinturón con solapa y botón del nivel. */
export function pouch(p: Painter, x: number, y: number, w: number, h: number, r: Ramp, tier: number): void {
  p.begin()
  p.area(x, y, x + w, y + h, (i, j) => tone(r, j - y < 2 ? 0.55 : 0.1 - (i - x) * 0.09 - (j - y) * 0.04))
  p.end({ ink: 0.55, shadow: 0.24 })
  p.rect(x, y + 2, w, 1, tone(r, -0.6))
  p.put(x + (w >> 1), y + 2, studOf(tier, tone(tierRamp(tier), 0.9)))
  if (sealOf(tier) >= 2) p.put(x + (w >> 1), y + 3, amberOf(sealOf(tier), -0.4))
}

/** Rollo de cuerda a la cadera. */
export function ropeCoil(p: Painter, x: number, y: number, tier: number): void {
  p.begin()
  p.area(x - 5, y - 6, x + 6, y + 7, (i, j) => {
    const d = Math.hypot((i - x) / 4.4, (j - y) / 5.8)
    return d > 1 || d < 0.42 ? null : tone(CLOTH, 0.4 - (j - y) * 0.05 + (Math.round(Math.atan2(j - y, i - x) * 5 + d * 8) % 2 ? 0.2 : -0.35))
  })
  p.end({ ink: 0.55, shadow: 0.24 })
  p.rect(x - 1, y - 6, 3, 3, tone(tierRamp(tier), 0.5))
  // Mosquetón pulido y, engastada en él, la gema.
  if (sealOf(tier) >= 1) p.rect(x - 2, y - 7, 1, 5, tone(PLATE, 0.7))
  if (sealOf(tier) >= 2) gem(p, x, y - 5, tier)
}

/** Gema suelta de 2×2 con su reflejo, para lo que no se pinta por piezas. */
function gem(p: Painter, x: number, y: number, tier: number): void {
  const s = sealOf(tier)
  p.put(x, y, amberOf(s, 0.8))
  p.put(x + 1, y, amberOf(s, 0.1))
  p.put(x, y + 1, amberOf(s, 0.1))
  p.put(x + 1, y + 1, amberOf(s, -0.6))
}

// ---------------------------------------------------------------- a la espalda

/** Rifle cruzado a la espalda (asoma por encima del hombro y junto a la cadera). */
export function slungRifle(p: Painter, b: Bones, tier: number, wet: boolean): void {
  rifle(p, b.chest[0] - 15, b.chest[1] + 11, -1.72, tier, wet)
}

export interface PackO {
  readonly cloth: Ramp
  readonly tier: number
  /** Saco de dormir enrollado encima. */
  readonly roll?: Ramp | null
  readonly small?: boolean
}

/** Mochila de marcha con solapa, bolsillo, correas y (nivel alto) saco de dormir. */
export function backpack(p: Painter, b: Bones, o: PackO): void {
  const x = Math.round(b.chest[0] - 11)
  const y = Math.round(b.chest[1] - 1)
  const h = o.small ? 13 : 18
  const m = tierRamp(o.tier)
  if (o.roll) tube(p, [[x - 5, y - 2, 3.4], [x + 5, y - 2, 3.4]], (s) => (Math.abs(s - 2.6) < 0.8 || Math.abs(s - 7.4) < 0.8 ? DARK_LEATHER : (o.roll as Ramp)))
  p.begin()
  p.area(x - 6, y, x + 7, y + h, (i, j) => {
    const u = (i + 0.5 - x) / 6.4
    const v = (j - y) / h
    if (Math.pow(Math.abs(u), 3) + Math.pow(Math.abs(v * 2 - 1), 7) > 1) return null
    if (j - y < h * 0.42) return tone(o.cloth, 0.55 - u * 0.4 - (j - y) * 0.05 + (Math.floor(h * 0.42) === j - y ? -0.7 : 0))
    return tone(o.cloth, 0.12 - u * 0.45 - (v - 0.42) * 0.4 + (p.noise(i, j, 3, 6) - 0.5) * 0.35)
  })
  p.end({ ink: 0.62, shadow: 0.24 })
  const py = y + Math.round(h * 0.52)
  p.begin()
  p.area(x - 5, py, x + 3, py + 6, (i, j) => tone(o.cloth, j === py ? 0.75 : 0.25 - (i - x) * 0.07))
  p.end({ ink: 0.5, shadow: 0.2 })
  for (const dx of [-3, 1]) {
    p.rect(x + dx, y + 2, 1, py - y - 1, tone(DARK_LEATHER, 0.1))
    p.put(x + dx, py - 2, studOf(o.tier, tone(m, 0.9)))
    if (sealOf(o.tier) >= 1) p.put(x + dx, py - 1, tone(PLATE, 0.3))
  }
  if (sealOf(o.tier) < 1) return
  // Cantonera de la solapa y, con ámbar, la gota de la Reserva en el bolsillo.
  p.rect(x - 5, y + Math.floor(h * 0.42) - 1, 1, 2, tone(PLATE, 0.8))
  if (sealOf(o.tier) >= 2) gem(p, x - 2, py + 2, o.tier)
}

/** Correas de la mochila sobre el pecho. */
export function straps(p: Painter, b: Bones, r: Ramp, tier: number): void {
  const x = Math.round(b.chest[0])
  const y = Math.round(b.chest[1])
  for (let i = 0; i < 9; i++) {
    const dx = i < 3 ? 0 : -1
    p.rect(x - 4 + dx, y + i, 2, 1, tone(r, 0.3 - i * 0.05))
    if (i < 8) p.rect(x + 5 + (i > 4 ? 1 : 0), y + i, 1, 1, tone(r, 0))
  }
  p.rect(x - 4, y + 5, 2, 1, sealOf(tier) >= 1 ? tone(PLATE, 0.8) : tone(tierRamp(tier), 0.8))
  if (sealOf(tier) >= 2) p.put(x - 4, y + 6, amberOf(sealOf(tier), 0.6))
}

/** Mochila de radio con antena larga y testigo. */
export function radioPack(p: Painter, b: Bones, tier: number, beat: number): void {
  const x = Math.round(b.chest[0] - 11)
  const y = Math.round(b.chest[1])
  const m = tierRamp(tier)
  p.begin()
  p.line(x - 3, y, x - 5, y - 22, 1, tone(BLACK, 0.5))
  p.rect(x - 6, y - 24, 2, 2, tone(RED, beat % 4 < 2 ? 0.9 : 0.1))
  p.end({ ink: 0.4, shadow: 0 })
  p.begin()
  p.area(x - 6, y - 1, x + 6, y + 16, (i, j) => (j < y + 1 ? tone(m, 0.6) : tone(DARK_STEEL, 0.35 - (i - x) * 0.06 - (j - y) * 0.03 - ((j - y) % 5 === 0 ? 0.5 : 0))))
  p.end({ ink: 0.62, shadow: 0.24 })
  p.rect(x - 4, y + 2, 5, 3, tone(GREEN, 0.3))
  p.rect(x - 4, y + 3, 3, 1, rgb('#eafff0'))
  for (let i = 0; i < 3; i++) p.put(x - 4 + i * 2, y + 7, tone(i === beat % 3 ? LIT : BLACK, 0.7))
  if (sealOf(tier) >= 1) for (const [dx, dy] of [[-6, 1], [-6, 14], [4, 14]] as const) p.rect(x + dx, y + dy, 2, 2, tone(PLATE, 0.6))
  if (sealOf(tier) >= 2) gem(p, x - 2, y + 10, tier)
}

/** Torreta plegada: trípode recogido, cabezal y bocina. */
export function foldedTurret(p: Painter, b: Bones, tier: number): void {
  const x = Math.round(b.chest[0] - 11)
  const y = Math.round(b.chest[1])
  const m = tierRamp(tier)
  for (const [dx, l] of [[-4, 0.1], [0, 0.5], [3, -0.2]] as const) tube(p, [[x + dx, y + 2, 1.5], [x + dx * 0.6, y + 26, 1.1]], STEEL, { l })
  p.rect(x - 5, y + 14, 10, 2, tone(BLACK, 0.3))
  if (tier < 1) return
  p.begin()
  p.area(x - 6, y - 7, x + 5, y + 5, (i, j) => (j < y - 5 ? tone(m, 0.7) : tone(ramp('#1f9a6a', 1, '#0b3a3c', '#d8ffe0'), 0.45 - (i - x) * 0.05 - (j - y + 7) * 0.05)))
  p.end({ ink: 0.62, shadow: 0.24 })
  p.rect(x - 3, y - 2, 3, 3, tone(BLACK, -0.2))
  p.put(x - 2, y - 1, sealOf(tier) >= 2 ? amberOf(sealOf(tier), 0.6) : tone(GREEN, 0.9))
  if (sealOf(tier) >= 1) {
    p.rect(x - 6, y + 3, 11, 1, tone(PLATE, 0.6))
    p.rect(x - 5, y + 14, 10, 1, tone(PLATE, 0.4))
  }
  if (sealOf(tier) >= 2) gem(p, x + 1, y - 2, tier)
  if (tier >= 3) {
    p.begin()
    p.area(x - 12, y - 8, x - 6, y + 5, (i, j) => (Math.abs(j - y + 2) > 6 - (i - x + 12) * 0.7 ? null : tone(STEEL, 0.5 - (j - y + 2) * 0.09 - (i === x - 12 ? 0.8 : 0))))
    p.end({ ink: 0.55, shadow: 0 })
  }
  if (tier >= 5) {
    p.line(x + 2, y - 7, x + 2, y - 14, 1, tone(STEEL, 0.5))
    p.rect(x + 1, y - 16, 3, 3, tone(LIT, 0.8))
  }
}

/** Dron plegado sujeto a la mochila: brazos recogidos y lente. */
export function foldedDrone(p: Painter, b: Bones, tier: number): void {
  const x = Math.round(b.chest[0] - 12)
  const y = Math.round(b.chest[1] - 5)
  p.begin()
  p.area(x - 6, y - 1, x + 7, y + 4, (i, j) => (Math.abs(i - x) > 5 && j > y + 2 ? null : tone(DARK_STEEL, 0.5 - (j - y) * 0.2)))
  p.rect(x - 7, y - 3, 7, 1, tone(STEEL, 0.7))
  p.rect(x + 1, y - 3, 7, 1, tone(STEEL, 0.3))
  p.rect(x - 4, y - 2, 1, 1, tone(BLACK, 0))
  p.rect(x + 4, y - 2, 1, 1, tone(BLACK, 0))
  p.end({ ink: 0.55, shadow: 0.24 })
  p.rect(x - 1, y + 1, 2, 2, tone(CYAN, 0.8))
  if (sealOf(tier) >= 2) gem(p, x - 1, y + 1, tier)
  p.put(x + 4, y + 1, tone(tier >= 3 ? RED : GREEN, 0.8))
  p.rect(x - 4, y, 3, 1, tone(tierRamp(tier), 0.8))
  if (sealOf(tier) >= 1) for (const dx of [-7, 7]) p.put(x + dx, y - 3, tone(PLATE, 1))
}

/** Red enrollada en lo alto de la mochila. */
export function netRoll(p: Painter, b: Bones, tier: number): void {
  const x = b.chest[0] - 11
  const y = b.chest[1] + 18
  tube(p, [[x - 6, y, 3.2], [x + 5, y, 3.2]], (s, q) => (Math.round(s + q * 3) % 3 === 0 || Math.round(s - q * 3) % 3 === 0 ? CLOTH : DARK_LEATHER), { l: 0.1 })
  p.rect(Math.round(x) - 1, Math.round(y) - 3, 1, 6, tone(tierRamp(tier), 0.6))
  if (sealOf(tier) >= 1) for (const dx of [-5, 4]) p.rect(Math.round(x) + dx, Math.round(y) - 2, 1, 5, tone(PLATE, 0.6))
  if (sealOf(tier) >= 2) gem(p, Math.round(x) - 1, Math.round(y) - 1, tier)
}

/** Botellas de aire con su manómetro. */
export function airTanks(p: Painter, b: Bones, r: Ramp): void {
  const x = b.chest[0] - 10.5
  const y = b.chest[1]
  for (const [dx, l] of [[-3.4, 0.1], [1.8, -0.1]] as const) {
    tube(p, [[x + dx, y + 2, 3.4], [x + dx, y + 18, 3.4]], (s) => (Math.abs(s - 4) < 1 ? WHITE : r), { l })
    p.rect(Math.round(x + dx) - 1, Math.round(y) - 3, 3, 2, tone(STEEL, 0.6))
  }
  p.rect(Math.round(x) - 6, Math.round(y) + 11, 11, 2, tone(BLACK, 0.2))
}

