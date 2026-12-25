import { AMBER, awning, bar, barrel, cable, crate, DARK_STEEL, door, GLASS, LIT, OAK, pane, PINE, poly, post, rail, STEEL, wall, WHITE } from '../art/build'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { gradeLit, gradePhase } from '../backgrounds/biomeKit'
import { LIGHTS } from '../park/parkKit'
import { bayer, clamp, Painter, ramp, rgb, tone } from '../art/Painter'
import { crest } from '../Crest'
import { driverArt, DRIVER_HIP } from '../people/drivers'
import { AXIS } from '../people/Figure'
import { hash } from '../sprites/dino/Raster'

/**
 * (L5·3) Barco de investigación de la Reserva: 16,5 m de eslora a 35 px por metro, la escala del primer plano. A popa,
 * cubierta de trabajo con pórtico y carga; en medio, el puente con el patrón al timón y el emblema; a proa, el molinete.
 */
export const SHIP_W = 604
export const SHIP_H = 146
/** Fila de la línea de flotación y de las cubiertas dentro de la lámina. */
export const WATERLINE = 122
export const DECK_Y = 99
export const BOW_DECK_Y = 94
/** Dónde está cada cual en cubierta (px desde popa): del patrón a proa hacia los que trabajan a popa. */
export const SPOTS = [530, 478, 92, 176, 216, 132] as const
export const PET_SPOT = 500
export const FLAG = { x: 18, y: 34 } as const
export const LAMPS = [[318, 60], [380, 60], [548, 74]] as const

const HULL = ramp('#eef0ea', 0.9, '#5a6a94', '#ffffff')
const TEAL = ramp('#1f7f86', 1, '#0e2348', '#b8fff0')
const BOOT = ramp('#b0402f', 0.9, '#3a1230', '#ffc0a0')
const CABIN = ramp('#f6efe0', 0.8, '#6c6a94', '#ffffff')
const TEAK = ramp('#b98452', 0.9, '#3a2444', '#ffe6b0')
const RUBBER = ramp('#e8703a', 1, '#5a1f3a', '#ffe0b0')
const DARK = rgb('#20283c')

/** Alto de la borda: baja a popa, y sube hacia la roda. */
export const sheer = (k: number): number => DECK_Y - 9 - Math.pow(clamp((k - 250) / 340, 0, 1), 2.1) * 24

export function shipArt(phase: DayPhase): { back: HTMLCanvasElement; front: HTMLCanvasElement } {
  const night = phase === 'night' || phase === 'dusk'
  const p = new Painter(SHIP_W, SHIP_H)
  aft(p)
  bridge(p, night)
  bow(p)
  gradeLit(p, phase, LIGHTS)
  const q = new Painter(SHIP_W, SHIP_H)
  hull(q)
  gradePhase(q, phase)
  return { back: p.canvas(), front: q.canvas() }
}

/** Popa: pórtico de arriado con su cabrestante, cajas de muestras, la incubadora de viaje y la lancha neumática. */
function aft(p: Painter): void {
  deck(p, 8, 262, DECK_Y)
  post(p, FLAG.x, FLAG.y - 4, DECK_Y, 2.4, WHITE)
  // Pórtico en A, con el gancho colgado.
  for (const d of [0, 14]) {
    bar(p, 34 + d, DECK_Y, 28 + d, 30, 4, AMBER)
  }
  bar(p, 24, 31, 66, 31, 5, AMBER)
  cable(p, 50, 33, 50, 58, 0, tone(STEEL, 0.2))
  p.begin()
  p.rect(48, 57, 5, 5, tone(STEEL, 0.4))
  p.rect(50, 62, 2, 3, tone(DARK_STEEL, 0.2))
  p.end({ ink: 0.55, shadow: 0 })
  // Cabrestante.
  barrel(p, 58, DECK_Y, 20, 17, STEEL, { hoops: DARK_STEEL })
  // Lancha neumática sobre sus calzos, detrás de la carga.
  p.begin()
  p.area(108, DECK_Y - 47, 246, DECK_Y - 22, (x, y) => {
    const u = (x - 108) / 138
    const cy = DECK_Y - 33 - Math.pow(Math.max(0, u - 0.62) / 0.38, 2) * 9
    const d = (y - cy) / 6.5
    if (Math.abs(d) > 1 || u < 0.02) return null
    const seam = Math.round(x) % 27 === 0
    return tone(RUBBER, 0.75 - (d + 1) * 0.75 + (seam ? -0.5 : 0) + (bayer(x, y) - 0.5) * 0.12)
  })
  p.end({ ink: 0.58, shadow: 0.2 })
  for (const x of [128, 206]) post(p, x, DECK_Y - 27, DECK_Y, 3, DARK_STEEL)
  p.begin()
  p.rect(112, DECK_Y - 50, 11, 18, tone(DARK_STEEL, 0.1))
  p.rect(112, DECK_Y - 50, 11, 4, tone(STEEL, 0.6))
  p.end({ ink: 0.55, shadow: 0 })
  crate(p, 150, DECK_Y, 26, 20, PINE, 3)
  crate(p, 234, DECK_Y, 22, 24, OAK, 5)
  // Incubadora de viaje: dos huevos al calor, visibles tras el cristal.
  p.begin()
  p.rect(192, DECK_Y - 22, 30, 22, tone(WHITE, 0.2))
  p.rect(192, DECK_Y - 22, 30, 3, tone(WHITE, 0.8))
  p.rect(195, DECK_Y - 17, 24, 12, tone(LIT, 0.1))
  p.end({ ink: 0.55, shadow: 0.2 })
  for (const [x, c] of [[202, '#f2e6cc'], [212, '#b8d8c0']] as const) p.area(x - 4, DECK_Y - 16, x + 5, DECK_Y - 5, (px, y) => {
    const d = Math.hypot((px - x) / 3.8, (y - DECK_Y + 10.4) / 5)
    return d > 1 ? null : tone(ramp(c, 0.8), 0.6 - d * 0.6 + (hash(px, y, 3) < 0.12 ? -0.5 : 0))
  })
}

/** Puente: caseta con el patrón al timón, puerta, emblema, balsa salvavidas y, sobre el techo, radar y antena. */
function bridge(p: Painter, night: boolean): void {
  const a = 262
  const b = 446
  const top = 22
  // Costado y frente inclinado del puente.
  wall(p, a, top + 4, b - 26, DECK_Y, 'panel', CABIN, { size: 26, seed: 9 })
  poly(p, [[b - 27, top + 4], [b - 14, top + 4], [b, DECK_Y - 34], [b, DECK_Y], [b - 27, DECK_Y]], (x, y) => tone(CABIN, 0.35 - (y - top) * 0.008 + (bayer(x, y) - 0.5) * 0.08))
  p.rect(a, DECK_Y - 12, b - a, 4, tone(TEAL, 0.15))
  p.rect(a, DECK_Y - 13, b - a, 1, tone(TEAL, 0.8))
  // Ventanas corridas; en la de proa se ve al patrón.
  const open = { x: 370, y: 37, w: 48, h: 30 }
  p.begin()
  p.rect(open.x - 2, open.y - 2, open.w + 4, open.h + 4, tone(DARK_STEEL, 0.3))
  p.end({ ink: 0.4, shadow: 0 })
  p.area(open.x, open.y, open.x + open.w, open.y + open.h, (x, y) => tone(night ? LIT : GLASS, night ? 0.3 - (y - open.y) * 0.03 : -0.75 + (x - open.x) * 0.008 - (y - open.y) * 0.02))
  const helm = new Painter(SHIP_W, SHIP_H)
  helm.paste(driverArt('sub', 0), open.x + 17 - AXIS, open.y + 35 - DRIVER_HIP.y)
  p.area(open.x, open.y, open.x + open.w, open.y + open.h, (x, y) => helm.get(x, y))
  p.begin()
  p.area(open.x + 30, open.y + 14, open.x + 40, open.y + open.h, (x, y) => {
    const d = Math.hypot((x - open.x - 35) / 4.4, (y - open.y - 24) / 8.6)
    return d > 0.72 && d < 1.05 ? tone(OAK, 0.3) : null
  })
  p.end({ ink: 0.45, shadow: 0 })
  for (let j = 0; j < open.h; j++) p.put(open.x + 6 + ((open.h - j) >> 1), open.y + j, rgb('#ffffff'), 0.3)
  for (let j = 0; j < open.h; j++) p.put(open.x + 9 + ((open.h - j) >> 1), open.y + j, rgb('#ffffff'), 0.18)
  poly(p, [[b - 23, 37], [b - 12, 37], [b - 3, DECK_Y - 34], [b - 23, DECK_Y - 34]], (x, y) => tone(night ? LIT : GLASS, night ? 0.2 : 0.35 - (y - 37) * 0.02 + ((x + y) % 19 < 4 ? 0.5 : 0)))
  for (const x of [276, 306]) pane(p, x, 40, 20, 18, { frame: DARK_STEEL, lit: night })
  door(p, 348, DECK_Y, 25, 62, TEAL, { frame: WHITE, glass: 0.35, lit: night })
  // Emblema de la Reserva y aro salvavidas.
  crest(p, 302, 74, 12)
  p.begin()
  p.area(318, 66, 336, 84, (x, y) => {
    const d = Math.hypot(x - 327, y - 75)
    return d > 8 || d < 4 ? null : tone(Math.floor((Math.atan2(y - 75, x - 327) / Math.PI + 1.12) * 4) % 2 ? RUBBER : WHITE, 0.55 - (y - 66) * 0.06)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  // Techo con su visera, bote de balsa, radar y antenas.
  p.begin()
  p.area(a - 6, top - 1, b - 2, top + 6, (x, y) => (x > b - 12 - (top + 6 - y) * 0.6 ? null : tone(TEAL, y < top + 1 ? 0.9 : 0.25 - (y - top) * 0.12)))
  p.end({ ink: 0.55, shadow: 0.45 })
  barrel(p, 284, top - 1, 30, 11, WHITE, { hoops: AMBER })
  post(p, 352, 2, top, 3, WHITE)
  bar(p, 340, 7, 366, 7, 3, WHITE)
  post(p, 400, 8, top, 2, WHITE)
  p.begin()
  p.area(394, 4, 407, 11, (x, y) => (Math.hypot((x - 400) / 6, (y - 9) / 4.5) > 1 || y > 10 ? null : tone(WHITE, 0.7 - (y - 4) * 0.1)))
  p.end({ ink: 0.5, shadow: 0 })
  awning(p, a - 62, a + 2, 28, 6, TEAL, WHITE, { stripe: 9, flare: 0 })
  for (const x of [a - 60, a - 30]) post(p, x, 33, DECK_Y, 1.8, WHITE)
}

/** Proa: cubierta algo más alta, molinete con el ancla, cabos adujados y farol. */
function bow(p: Painter): void {
  deck(p, 446, 566, BOW_DECK_Y)
  p.begin()
  p.rect(446, BOW_DECK_Y, 3, DECK_Y - BOW_DECK_Y, tone(CABIN, -0.2))
  p.end({ ink: 0.4, shadow: 0 })
  barrel(p, 556, BOW_DECK_Y, 15, 11, DARK_STEEL, { hoops: STEEL })
  post(p, 550, 70, BOW_DECK_Y, 2, WHITE)
  p.begin()
  p.rect(547, 68, 7, 6, tone(LIT, 0.6))
  p.end({ ink: 0.5, shadow: 0 })
  p.begin()
  p.area(456, BOW_DECK_Y - 8, 474, BOW_DECK_Y + 1, (x, y) => {
    const d = Math.hypot((x - 465) / 8.5, (y - BOW_DECK_Y + 3.4) / 4.2)
    return d > 1 ? null : tone(PINE, 0.5 - d * 0.4 + (Math.round(d * 9) % 2 ? -0.5 : 0))
  })
  p.end({ ink: 0.55, shadow: 0.2 })
}

function deck(p: Painter, x0: number, x1: number, y: number): void {
  p.begin()
  p.area(x0, y - 1, x1, y + 8, (x, yy) => tone(TEAK, (yy < y + 1 ? 0.6 : 0.05) + (Math.round(x) % 21 === 0 ? -0.6 : 0) - (yy - y) * 0.05))
  p.end({ ink: 0.35, shadow: 0 })
}

/** Costado del casco (por delante de la tripulación) con su barandilla de tubo, ojos de buey y defensas. */
function hull(p: Painter): void {
  rail(p, 10, 258, sheer(0) - 1, 21, WHITE, 26, { ink: 0.45, shadow: 0 }, 2)
  for (let k = 448; k < 584; k += 22) {
    const y = sheer(k)
    const next = sheer(Math.min(584, k + 22))
    post(p, k, y - 20, y + 2, 1.8, WHITE)
    for (const d of [20, 10]) bar(p, k, y - d, Math.min(584, k + 22), next - d, 1.6, WHITE, { ink: 0.4, shadow: 0 }, false)
  }
  p.begin()
  p.area(0, 60, SHIP_W, SHIP_H, (x, y) => {
    const top = sheer(x)
    if (y < top) return null
    const v = (y - top) / (SHIP_H - top)
    // Roda lanzada a proa y espejo casi recto a popa.
    if (x > 598 - Math.pow(v, 0.8) * 62 || x < 4 + v * 7) return null
    const l = 0.5 - v * 0.55 + (x > 588 - Math.pow(v, 0.8) * 62 ? 0.3 : 0) + (p.noise(x * 0.3, y, 9, 4) - 0.5) * 0.12
    if (y < top + 3) return tone(OAK, 0.6 - (y - top) * 0.3)
    if (y > WATERLINE - 3) return tone(BOOT, l)
    if (y > top + 7 && y < top + 13) return tone(TEAL, l + 0.05)
    if (y >= top + 13 && y < top + 14) return tone(AMBER, 0.6)
    // Chorreones muy leves bajo los imbornales.
    if (Math.round(x) % 71 === 9 && y < top + 24) return tone(HULL, l - 0.35)
    return tone(HULL, l)
  })
  p.end({ ink: 0.62, shadow: 0 })
  for (const x of [60, 118, 292, 336, 380]) {
    p.area(x - 5, 107, x + 6, 118, (px, y) => {
      const d = Math.hypot(px - x, y - 112)
      return d > 4.6 ? null : d > 3.2 ? tone(STEEL, 0.5 - (y - 112) * 0.12) : px - x + y - 112 < -1 ? rgb('#8fc0d0') : DARK
    })
  }
  // Defensas de goma colgadas de la borda.
  for (const x of [32, 164, 238]) {
    p.begin()
    p.area(x - 3, sheer(x) + 6, x + 4, sheer(x) + 24, (px, y) => (Math.abs(px - x) > 3 || Math.hypot((px - x) / 3.4, (y - sheer(x) - 15) / 9.5) > 1 ? null : tone(DARK_STEEL, 0.4 - (px - x) * 0.2)))
    p.end({ ink: 0.5, shadow: 0.2 })
  }
  // Ancla en su escobén.
  p.begin()
  p.rect(531, 96, 3, 11, tone(DARK_STEEL, 0.5))
  p.rect(526, 105, 13, 3, tone(DARK_STEEL, 0.2))
  p.rect(525, 102, 2, 4, tone(DARK_STEEL, 0.4))
  p.rect(538, 102, 2, 4, tone(DARK_STEEL, 0.1))
  p.end({ ink: 0.5, shadow: 0.2 })
}
