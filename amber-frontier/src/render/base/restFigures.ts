import { shownGear, type Cosmetic } from '../../game/progression/Wardrobe'
import { SPECIALIST_IDS, type SpecialistId, type SpecialistState } from '../../game/SpecialistSystem'
import { AMBER, OAK, PINE, STEEL, WHITE } from '../art/build'
import { Painter, ramp, tone, type RGB } from '../art/Painter'
import { CELL_H, CELL_W, part, type Pose, type Pt } from '../people/Figure'
import { BLACK, camera, DARK_LEATHER } from '../people/gear'
import { kindle } from '../people/sheets'
import { drawSpecialist, type GearTiers, type Prop } from '../people/specialists'
import { createCanvas, ctx2d } from '../sprites/pixelArt'

/**
 * El equipo descansando en la base, cada cual a su manera: la Rastreadora duerme en la hamaca, la Bio-Ingeniera en
 * el catre, la Veterinaria toma algo caliente, la Fotógrafa repasa sus fotos, el Paleontólogo lee y el Guardabosques
 * toca la guitarra. Llevan su propia ropa, su equipo y su guardarropa. Láminas a la escala del primer plano (35 px/m).
 */
export const REST_FRAMES = 8
/** Quién duerme tumbado: su lámina está girada, con la cabeza a la izquierda y la cara hacia arriba. */
export const LYING: Readonly<Record<SpecialistId, boolean>> = { tracker: true, engineer: true, vet: false, photographer: false, paleontologist: false, ranger: false }
/** Quién se sienta al otro lado del fuego y mira a la izquierda. */
export const FACES_LEFT: Readonly<Record<SpecialistId, boolean>> = { tracker: false, engineer: false, vet: false, photographer: true, paleontologist: false, ranger: true }

const MUG = ramp('#d8503c', 0.9, '#4a1428', '#ffe0c8')
const TEA = ramp('#7a4424')
const PAGE = ramp('#f6ecd4', 0.8, '#8a7a80', '#ffffff')
const COVER = ramp('#2f7f8a', 1, '#12304e', '#c8fff4')
const VARNISH = ramp('#c8762e', 1, '#4a1a22', '#ffe2a4')
const SCREEN: RGB = [196, 240, 255]

const BREATH = [0, 0, 0.5, 1, 1, 1, 0.5, 0] as const
const at = (l: readonly number[], i: number): number => l[i] ?? 0

/** Sentado en una silla de campaña (asiento a 45 cm) con los pies por delante. */
const SEATED: Pose = { hip: [-4, 9], lean: 0.4, sink: 0, head: [0, 0], footN: [9, 0, 0], footF: [13, 0, 0], handN: [9, 9], handF: [6, 9], face: 'calm', beat: 0 }
/** Tumbado boca arriba con las manos sobre el vientre (se pinta de pie y se gira). */
const ASLEEP: Pose = { hip: [0, 0], lean: 0, sink: 0, head: [0, 0], footN: [-2, 0, 0], footF: [3.4, 0, 0], handN: [8.4, 12], handF: [1.4, 12.6], face: 'blink', beat: 0 }

function poseOf(id: SpecialistId, i: number): Pose {
  const s = at(BREATH, i)
  switch (id) {
    case 'tracker':
      return { ...ASLEEP, sink: s, handN: [8.4, 12 + s * 0.4], beat: i }
    case 'engineer':
      return { ...ASLEEP, sink: s, footN: [-1, 0, 0], footF: [2.6, 0, 0], handN: [7.4, 13], handF: [-3, 18.6], beat: i }
    case 'vet': {
      // Sorbo largo de vez en cuando; el resto del tiempo se calienta las manos con la taza.
      const up = at([0, 0, 0, 0, 0.6, 1, 1, 0.5], i)
      return { ...SEATED, sink: s * 0.6, head: [up * 0.6, up * -0.4], handN: [13 - up * 1.4, 6 - up * 10.4], handF: [6.6 - up * 1.2, 6.4 - up * 10.2], face: up >= 1 ? 'blink' : i === 2 ? 'happy' : 'calm', beat: i }
    }
    case 'photographer':
      return { ...SEATED, lean: 1.4, sink: s * 0.5, head: [1, 1.2], handN: [12.4, 7.4], handF: [7, 7.6], face: i > 4 ? 'happy' : i === 2 ? 'blink' : 'focus', beat: i }
    case 'paleontologist': {
      // Lee; en el sexto fotograma pasa la página.
      const turn = i === 5 ? 1 : i === 6 ? 0.5 : 0
      return { ...SEATED, sink: s * 0.6, head: [0.6, 0.8], footN: [12, 0, 0], footF: [16, 0, -0.2], handN: [12 - turn * 4, 8.4 - turn * 4.6], handF: [8.6, 7.4], face: i === 3 ? 'blink' : 'focus', beat: i }
    }
    case 'ranger': {
      const strum = i % 2 === 0 ? 0 : 2.6
      return { ...SEATED, hip: [-4, 11], lean: 0.8, sink: s * 0.5, head: [i > 3 ? 0.8 : -0.2, at([0, 0.6, 0, 0.6, 0, 0.6, 0, 0.6], i)], footN: [8, 0, i % 4 === 1 ? -0.3 : 0], footF: [14, 0, 0], handN: [7.6, 9 + strum], handF: [16.4, 1.6 + (i > 3 ? 0.8 : 0)], face: i % 4 === 2 ? 'talk' : i > 5 ? 'blink' : 'happy', beat: i }
    }
  }
}

/** Taza esmaltada, humeante, con el asa hacia fuera. */
function mug(p: Painter, x: number, y: number, tilt: number): void {
  part(p, x, y, -tilt, 9, (a, b) => {
    if (a >= -3 && a < 3 && b >= -4.4 && b < 3.6) return b < -3.4 ? (Math.abs(a) < 2 ? tone(TEA, 0.2) : tone(WHITE, 0.8)) : b < -2.4 ? tone(WHITE, 0.55) : tone(MUG, 0.5 - a * 0.14 - (b > 2.6 ? 0.35 : 0))
    const d = Math.hypot(a - 3.6, b + 0.2)
    return a >= 3 && d > 1 && d < 2.7 ? tone(MUG, 0.1) : null
  }, { ink: 0.55, shadow: 0.2 })
}

/** Libro abierto; `turn` (0–1) levanta la hoja que se está pasando. */
function book(p: Painter, x: number, y: number, turn: number): void {
  part(p, x, y, -0.32, 12, (a, b) => {
    const side = Math.abs(a)
    if (side > 7.6) return null
    const top = -3.4 + side * 0.16
    if (b < top || b > top + 6.6) return null
    if (b > top + 5.4 || side > 6.8) return tone(COVER, 0.3 - a * 0.05)
    if (side < 0.7) return tone(PAGE, -0.55)
    return Math.round(b - top) % 2 === 1 && side > 1.4 && side < 5.8 ? tone(PAGE, -0.1) : tone(PAGE, 0.6 - (a > 0 ? 0.18 : 0))
  }, { ink: 0.6, shadow: 0.25 })
  if (turn > 0) part(p, x, y - 3, -0.32 - turn * 0.9, 8, (a, b) => (a >= 0 && a < 6.4 && Math.abs(b) < 0.9 ? tone(PAGE, 0.8) : null), { ink: 0.45, shadow: 0.1 })
}

/** Guitarra de viaje (90 cm) apoyada en el muslo, con el mástil hacia delante. */
function guitar(p: Painter, x: number, y: number, ang: number): void {
  part(p, x, y, ang, 30, (a, b) => {
    const big = Math.hypot((a + 2.6) / 6.6, b / 6.4)
    const small = Math.hypot((a - 5) / 5, b / 4.8)
    if (big < 1 || small < 1) {
      const hole = Math.hypot(a - 2.6, b)
      if (Math.abs(b) < 1 && a > -5) return a < -3.6 ? tone(DARK_LEATHER, 0.4) : Math.round(b * 2) % 2 ? tone(STEEL, 0.7) : hole < 2.2 ? tone(BLACK, -0.4) : tone(VARNISH, 0.3)
      if (hole < 2.2) return tone(BLACK, -0.3)
      if (hole < 3) return tone(PINE, 0.8)
      const rim = Math.min(big, small)
      return tone(rim > 0.84 ? OAK : VARNISH, 0.42 - b * 0.09 - a * 0.02)
    }
    if (a >= 9 && a < 21.6 && Math.abs(b) < 1.3) return Math.round(a) % 3 === 0 ? tone(STEEL, 0.6) : tone(OAK, b < 0 ? 0.2 : -0.35)
    if (a >= 21.6 && a < 26 && Math.abs(b) < 2.1) return Math.abs(b) > 1.2 && Math.round(a) % 2 === 0 ? tone(STEEL, 0.9) : tone(VARNISH, 0)
    return null
  }, { ink: 0.62, shadow: 0.3 })
}

function propOf(id: SpecialistId, t: GearTiers, pose: Pose): Prop {
  const i = pose.beat
  return (p, b) => {
    const mid: Pt = [(b.haN[0] + b.haF[0]) / 2, (b.haN[1] + b.haF[1]) / 2]
    switch (id) {
      case 'vet': {
        const up = at([0, 0, 0, 0, 0.6, 1, 1, 0.5], i)
        mug(p, mid[0] + 2.6, mid[1] - 2.4, up * 0.5)
        return
      }
      case 'photographer':
        // La pantalla trasera de la cámara enseña la foto y le alumbra las manos.
        camera(p, mid[0] + 1, mid[1] - 1, t.gear, false, 0.3)
        p.rect(mid[0] - 3, mid[1] - 2, 3, 3, i % 4 === 3 ? tone(AMBER, 0.7) : SCREEN)
        return
      case 'paleontologist':
        book(p, mid[0] + 2.4, mid[1] - 2.4, i === 5 ? 1 : i === 6 ? 0.45 : 0)
        return
      case 'ranger':
        guitar(p, b.hip[0] + 5.6, b.hip[1] - 5.4, -0.36)
        return
      default:
        return
    }
  }
}

function cell(id: SpecialistId, t: GearTiers, i: number): HTMLCanvasElement {
  const p = new Painter(CELL_W, CELL_H)
  const pose = poseOf(id, i)
  // Para dormir se quita el sombrero.
  if (LYING[id]) drawSpecialist(p, id, { ...t, hideHat: true }, null, pose, 'ride')
  else drawSpecialist(p, id, t, null, pose, 'ride', propOf(id, t, pose))
  return p.canvas()
}

/** Ancho y alto de una celda de la lámina de descanso (los tumbados, girados). */
export const cellW = (id: SpecialistId): number => (LYING[id] ? CELL_H : CELL_W)
export const cellH = (id: SpecialistId): number => (LYING[id] ? CELL_W : CELL_H)

/** Lámina de descanso: ocho fotogramas en fila, ya girados o volteados para su sitio. */
export function restSheet(id: SpecialistId, t: GearTiers): HTMLCanvasElement {
  const w = cellW(id)
  const c = createCanvas(w * REST_FRAMES, cellH(id))
  const g = ctx2d(c)
  g.imageSmoothingEnabled = false
  for (let i = 0; i < REST_FRAMES; i++) {
    const src = cell(id, t, i)
    if (LYING[id]) g.setTransform(0, -1, 1, 0, i * w, CELL_W)
    else if (FACES_LEFT[id]) g.setTransform(-1, 0, 0, 1, (i + 1) * w, 0)
    else g.setTransform(1, 0, 0, 1, i * w, 0)
    g.drawImage(src, 0, 0)
  }
  kindle(c, t)
  return c
}

interface Slot {
  gear: number
  outfit: number
  gadget: number
  palette: number
  hat: boolean
  sheet: HTMLCanvasElement | null
}

/** Láminas de descanso de los seis: solo se rehace la de quien haya cambiado de ropa o de equipo. */
export class RestSheets {
  private readonly slots: Record<SpecialistId, Slot>

  constructor() {
    const s = {} as Record<SpecialistId, Slot>
    for (const id of SPECIALIST_IDS) s[id] = { gear: -1, outfit: -1, gadget: -1, palette: -1, hat: false, sheet: null }
    this.slots = s
  }

  sheetFor(id: SpecialistId, m: SpecialistState, c: Cosmetic): HTMLCanvasElement {
    const slot = this.slots[id]
    const g = shownGear(m, c)
    if (slot.sheet && slot.gear === g.gear && slot.outfit === g.outfit && slot.gadget === g.gadget && slot.palette === c.palette && slot.hat === c.hideHat) return slot.sheet
    slot.gear = g.gear
    slot.outfit = g.outfit
    slot.gadget = g.gadget
    slot.palette = c.palette
    slot.hat = c.hideHat
    slot.sheet = restSheet(id, { gear: g.gear, outfit: g.outfit, gadget: g.gadget, palette: c.palette, hideHat: c.hideHat })
    return slot.sheet
  }
}
