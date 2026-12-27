import type { SpecialistId } from '../../game/SpecialistSystem'
import { AMBER, OAK, STEEL, WHITE } from '../art/build'
import { ramp, rgb, tone, type Painter, type Ramp } from '../art/Painter'
import { box, part, type Bones, type Pose, type Pt } from './Figure'
import { BLACK, camera, DARK_LEATHER, LEATHER, tierRamp } from './gear'
import { campBehind, campFront, usesCampTool } from './campTools'
import { DIG_HIT, MOVES, SHOVEL_THROW, type Move } from './moves'
import { amberOf, fitted, PLATE, sealOf, studOf, type Fit } from './seals'

/**
 * Herramientas de la excavación, a escala (35 px = 1 m): pico de 90 cm, pala de un metro, brocha, carpeta de campo,
 * lupa, cantimplora y cajas de muestras de medio metro.
 */
const DIRT = ramp('#a87a4a', 1, '#4a2a2c', '#ffe6b0')
const PAPER = ramp('#f4ecd8', 0.7, '#8a7a90', '#ffffff')
const CRATE = ramp('#c89454', 1, '#5a2f34', '#ffeec0')
const CANTEEN = ramp('#6f8a4e', 1, '#26352e', '#e2f0b0')
const LENS = rgb('#dff8ff')
const SWISH = rgb('#ffffff')

/** Metal de trabajo con el brillo del nivel de equipo. */
const steel = (tier: number): Ramp => (tier >= 5 ? tierRamp(5) : STEEL)

/** Dónde lleva cada herramienta común los detalles de su calibración (la del instrumento propio de quien la usa). */
const FITS = {
  pickaxe: { bands: [1.4, 9, 19.6], gems: [[25.6, 0, 1.4, 1.2], [-2.6, 0, 0.9, 0.9]], vein: (a, b) => Math.abs(b) > 2.4 && Math.abs(b) < 8 && Math.abs(a - 25.6 + (b * b) / 26) < 0.55 && Math.round(b) % 3 !== 0 },
  shovel: { bands: [1, 10, 20.4], gems: [[25.4, 0, 1.3, 1.3], [-4.6, 0, 0.9, 1.6]], vein: (a, b) => a > 27 && a < 32.6 && Math.abs(b) < 0.55 },
} as const satisfies Record<string, Fit>

function pickaxe(p: Painter, at: Pt, ang: number, tier: number): void {
  const m = steel(tier)
  part(p, at[0], at[1], ang, 32, fitted(tier, FITS.pickaxe, (a, b) => {
    // Cabeza curva: punta por un lado y pala estrecha por el otro.
    const bow = 25.6 - (b * b) / 26
    const thick = 1.7 - Math.abs(b) * 0.09 + (b > 6 ? 0.5 : 0)
    if (Math.abs(b) < 9.6 && Math.abs(a - bow) < thick) return tone(m, 0.75 - (a - bow) * 0.28 - (Math.abs(b) > 7.6 ? -0.25 : 0))
    if (box(a, b, 23.4, -1.6, 28, 1.6)) return tone(tier >= 2 ? tierRamp(tier) : DARK_LEATHER, 0.35 - b * 0.2)
    if (box(a, b, -4, -1, 24, 1)) return a < 1 ? tone(DARK_LEATHER, 0.2 - b * 0.2) : tone(OAK, 0.45 - b * 0.3 - (Math.round(a) % 7 === 0 ? 0.25 : 0))
    return null
  }))
}

function shovel(p: Painter, at: Pt, ang: number, tier: number, load: number): void {
  const m = steel(tier)
  part(p, at[0], at[1], ang, 36, fitted(tier, FITS.shovel, (a, b) => {
    if (load > 0 && a > 24 && a < 33 && b < -0.6 && b > -1 - load * (1 - Math.pow((a - 28.5) / 4.6, 2)) * 4) return tone(DIRT, 0.3 + (Math.round(a * 1.7 + b) % 3) * 0.16)
    if (a >= 23 && a < 34.4) {
      const w = a < 30 ? 3.6 : 3.6 - (a - 30) * 0.7
      if (Math.abs(b) < w) return tone(m, 0.6 - b * 0.12 - (a < 24.4 ? 0.4 : 0))
    }
    if (box(a, b, -3, -1, 23.4, 1)) return tone(OAK, 0.4 - b * 0.3)
    // Empuñadura en D.
    if (box(a, b, -6.4, -3, -2.6, 3)) return a < -5 || Math.abs(b) > 1.6 ? tone(tier >= 2 ? tierRamp(tier) : DARK_LEATHER, 0.3) : null
    return null
  }))
}

/** Antorcha de medio metro: mango, trapo con brea y la llama. */
const FLAME = [rgb('#ff8a2a'), rgb('#ffc23c'), rgb('#fff4b8')] as const
function torch(p: Painter, x: number, y: number, ang: number, beat: number): void {
  part(p, x, y, ang, 15, (a, b) => {
    if (box(a, b, -4, -1, 9, 1)) return tone(OAK, 0.35 - b * 0.3)
    return box(a, b, 9, -2, 13.4, 2) ? tone(DARK_LEATHER, 0.3 - b * 0.18) : null
  }, { ink: 0.55, shadow: 0.2 })
  const tx = x + Math.cos(ang) * 13
  const ty = y + Math.sin(ang) * 13
  for (let k = 0; k < 3; k++) {
    const c = FLAME[k] ?? FLAME[0]
    const h = 11 - k * 3.4 + (beat % 2) * 1.2
    for (let q = 0; q < h; q++) {
      const w = (3.4 - k * 1) * Math.sin(Math.min(1, (q + 1.4) / 4) * Math.PI * 0.5) * (1 - q / (h + 0.6))
      const sway = Math.sin(beat * 1.7 + q * 0.5) * q * 0.1
      for (let d = -Math.ceil(w); d <= w; d++) if (Math.abs(d) <= w) p.put(Math.round(tx + d + sway), Math.round(ty - q), c)
    }
  }
}

/** Polvo y esquirlas: puntos que salen de (x, y) y caen. `u` = 0–1 desde el golpe. */
function chips(p: Painter, x: number, y: number, u: number, r: Ramp, n: number, wide: number): void {
  for (let i = 0; i < n; i++) {
    const a = -2.7 + (i / (n - 1)) * 2.2
    const v = 0.6 + ((i * 37) % 10) / 14
    const dx = Math.cos(a) * u * wide * v
    const dy = Math.sin(a) * u * wide * v + u * u * wide * 0.9
    p.rect(Math.round(x + dx), Math.round(y + dy), i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, tone(r, 0.8 - u * 0.7), 1 - u * 0.5)
  }
}

function crate(p: Painter, cx: number, cy: number): void {
  p.begin()
  for (let y = 0; y < 13; y++) for (let x = 0; x < 19; x++) {
    const plank = y % 4 === 3
    const post = x < 2 || x > 16
    const l = post ? 0.45 : plank ? -0.55 : 0.18 - (y % 4) * 0.06
    p.put(Math.round(cx) - 9 + x, Math.round(cy) - 6 + y, tone(CRATE, l - (x > 12 ? 0.14 : 0)))
  }
  p.end({ ink: 0.62, shadow: 0.25 })
  // Etiqueta de la Reserva: una gota de ámbar.
  p.rect(Math.round(cx) - 2, Math.round(cy) - 3, 5, 6, tone(WHITE, 0.4))
  p.rect(Math.round(cx) - 1, Math.round(cy) - 1, 3, 3, tone(AMBER, 0.5))
  p.put(Math.round(cx), Math.round(cy) - 2, tone(AMBER, 0.8))
}

function clipboard(p: Painter, x: number, y: number, tier: number): void {
  part(p, x, y, -0.28, 9, (a, b) => {
    if (Math.abs(a) > 4.6 || Math.abs(b) > 6) return null
    if (b < -4.4 && Math.abs(a) < 2) return sealOf(tier) >= 2 && Math.abs(a) < 1 ? amberOf(sealOf(tier), 0.5 - a) : tone(sealOf(tier) >= 1 ? PLATE : STEEL, 0.6)
    if (Math.abs(a) > 3.8 || Math.abs(b) > 5.2) return sealOf(tier) >= 1 && Math.abs(a) > 3.2 && Math.abs(b) > 4.4 ? tone(PLATE, 0.5) : tone(LEATHER, 0.1)
    return Math.round(b) % 2 === 0 && a > -2.6 && a < 2.6 - ((Math.round(b) * 7) % 3) ? tone(PAPER, -0.35) : tone(PAPER, 0.6)
  }, { ink: 0.55, shadow: 0.2 })
}

function brushTool(p: Painter, x: number, y: number, ang: number, tier: number): void {
  part(p, x, y, ang, 11, (a, b) => {
    if (box(a, b, -2, -0.9, 4, 0.9)) return a < -0.4 ? studOf(tier, tone(OAK, 0.4), 0.5) : tone(OAK, 0.4)
    if (box(a, b, 4, -1.6, 5.4, 1.6)) return tone(sealOf(tier) >= 1 ? PLATE : STEEL, sealOf(tier) >= 1 ? 0.8 : 0.5)
    if (a >= 5.4 && a < 9 && Math.abs(b) < 2 + (a - 5.4) * 0.2) return tone(PAPER, 0.1 - (Math.round(b) % 2) * 0.35)
    return null
  }, { ink: 0.5, shadow: 0.15 })
}

function magnifier(p: Painter, x: number, y: number, tier: number): void {
  part(p, x, y, 0.6, 11, (a, b) => {
    const d = Math.hypot(a - 6, b)
    if (d < 2.6) return LENS
    if (d < 3.8) return tone(sealOf(tier) >= 1 ? PLATE : BLACK, 0.4 - b * 0.1)
    return box(a, b, -2, -0.9, 2.6, 0.9) ? (a < -0.4 || a > 1.4 ? studOf(tier, tone(OAK, 0.2)) : tone(OAK, 0.2)) : null
  }, { ink: 0.5, shadow: 0.15 })
}

function canteen(p: Painter, x: number, y: number, ang: number, tier: number): void {
  part(p, x, y, ang, 9, (a, b) => {
    if (a >= 3.4 && a < 6 && Math.abs(b) < 1.3) return sealOf(tier) >= 1 ? tone(PLATE, 0.6) : tone(BLACK, 0.4)
    const d = Math.hypot(a + 0.4, b)
    if (sealOf(tier) >= 2 && d < 1.5) return amberOf(sealOf(tier), 0.4 - (a + b) * 0.4)
    return d < 4 ? tone(d > 2.8 ? LEATHER : CANTEEN, 0.35 - (a + b) * 0.08) : null
  }, { ink: 0.55, shadow: 0.2 })
}

/** Animaciones en las que las manos llevan una herramienta común y no el instrumento propio. */
export const usesTool = (move: Move): boolean =>
  move === 'dig' || move === 'hew' || move === 'push' || move === 'light' || move === 'shovel' || move === 'brush' || move === 'carry' || move === 'haul' || move === 'note' || move === 'point' || move === 'inspect' || move === 'drink' || move === 'brace' || move === 'lift' || move === 'stow' || move === 'glide' || move === 'hang' || usesCampTool(move)

/** Con el pico en alto el mango pasa por detrás de la cabeza. */
export function toolBehind(p: Painter, b: Bones, move: Move, pose: Pose, tier: number): void {
  campBehind(p, b, move, pose, tier)
  if (move === 'dig' && (pose.tool ?? 0) < -0.9) pickaxe(p, b.haN, pose.tool ?? 0, tier)
}

/** La herramienta, entre el cuerpo y el brazo cercano. */
export function toolFront(p: Painter, id: SpecialistId, b: Bones, move: Move, pose: Pose, tier: number): void {
  const ang = pose.tool ?? 0
  const i = pose.beat
  // La cámara de fotos sigue colgada al cuello mientras se echa una mano.
  if (id === 'photographer') camera(p, b.chest[0] + 1.5, b.chest[1] + 9, tier, false, 0.62)
  switch (move) {
    case 'dig': {
      if (ang >= -0.9) pickaxe(p, b.haN, ang, tier)
      // Estela del golpe: el arco que acaba de trazar la cabeza del pico.
      if (i === DIG_HIT) for (let k = 0; k < 16; k++) {
        const a = -1.45 + (k / 15) * (ang + 1.2)
        for (let w = 0; w < 3; w++) p.put(Math.round(b.haN[0] + Math.cos(a) * (25 - w)), Math.round(b.haN[1] - 5 + (k / 15) * 5 + Math.sin(a) * (25 - w)), SWISH, (k / 15) * 0.62 - w * 0.1)
      }
      const u = (i - DIG_HIT + 0.7) / 5.4
      if (u >= 0.1 && u < 1) chips(p, b.haN[0] + Math.cos(ang) * 28, b.haN[1] + Math.sin(ang) * 28, u, DIRT, 13, 13)
      return
    }
    case 'hew': {
      pickaxe(p, b.haN, ang, tier)
      if (i === DIG_HIT) for (let k = 0; k < 14; k++) {
        const a = -0.1 - (k / 13) * 0.8
        for (let w = 0; w < 3; w++) p.put(Math.round(b.haN[0] + Math.cos(a) * (25 - w)), Math.round(b.haN[1] + 7 - (k / 13) * 7 + Math.sin(a) * (25 - w)), SWISH, (k / 13) * 0.55 - w * 0.1)
      }
      const u = (i - DIG_HIT + 0.7) / 5.4
      if (u >= 0.1 && u < 1) chips(p, b.haN[0] + Math.cos(ang) * 28, b.haN[1] + Math.sin(ang) * 28 + 2, u, DIRT, 12, 12)
      return
    }
    case 'push':
      return
    case 'hang': {
      // La eslinga, del arnés del pecho a la polea, con su mosquetón; y el manillar en el que van las manos.
      const x = (b.haN[0] + b.haF[0]) / 2
      const y = Math.min(b.haN[1], b.haF[1])
      p.begin()
      p.line(b.chest[0] + 5, b.chest[1] + 9, x, y - 5, 2, tone(AMBER, 0.2))
      p.rect(Math.round(b.chest[0]) + 4, Math.round(b.chest[1]) + 7, 3, 4, tone(STEEL, 0.6))
      p.rect(Math.round(x) - 6, Math.round(y) - 1, 13, 2, tone(sealOf(tier) >= 1 ? PLATE : STEEL, 0.1))
      p.rect(Math.round(x), Math.round(y) - 6, 2, 6, tone(STEEL, 0.3))
      p.end({ ink: 0.55, shadow: 0 })
      return
    }
    case 'light':
      if (i < 7) torch(p, b.haF[0], b.haF[1], -1.35, i)
      return
    case 'shovel': {
      const load = i >= 5 && i < SHOVEL_THROW ? 1 : 0
      shovel(p, b.haN, ang, tier, load)
      const u = (i - SHOVEL_THROW + 0.5) / 5
      if (u >= 0.1 && u < 1) chips(p, b.haN[0] + 26 + u * 7, b.haN[1] - 14, u, DIRT, 14, 13)
      return
    }
    case 'brush':
      brushTool(p, b.haN[0] + 1, b.haN[1] + 2, 0.9, tier)
      if (i % 6 < 4) chips(p, b.haN[0] + 7, b.haN[1] + 8, (i % 6) / 4.4, DIRT, 5, 6)
      return
    case 'note':
      clipboard(p, b.haF[0] + 3, b.haF[1] - 2, tier)
      p.line(b.haN[0] + 1, b.haN[1], b.haN[0] + 4, b.haN[1] - 5, 1, tone(AMBER, 0.6))
      return
    case 'inspect':
      magnifier(p, b.haN[0] + 1, b.haN[1] + 1, tier)
      return
    case 'drink': {
      const up = b.haN[1] < b.chest[1] + 2
      canteen(p, b.haN[0] + (up ? 0 : 1), b.haN[1] + (up ? -1 : 3), up ? 2.7 : -1.4, tier)
      return
    }
    case 'carry': case 'haul': case 'lift':
      if (move !== 'lift' || i >= 2) crate(p, (b.haN[0] + b.haF[0]) / 2 + 1, (b.haN[1] + b.haF[1]) / 2 - 2)
      return
    case 'stow':
      if (i < 5) crate(p, b.haN[0] + 3 + (i === 4 ? 3 : 0), b.haN[1] - 4)
      return
    default:
      campFront(p, b, move, MOVES[move].n, pose, tier)
  }
}
