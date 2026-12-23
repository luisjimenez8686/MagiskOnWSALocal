import { Painter, ramp, tone, type Ramp } from '../art/Painter'
import { AMBER, ball } from '../art/build'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { arm, AXIS, bones, CELL_H, CELL_W, hairCap, head, skinRamp, SOLE, trunk, type Face, type Pose } from './Figure'

/** Dra. Mar Arce, jefa científica: melena recogida con un mechón de plata, gafas, bata y prendedor de ámbar. */
const SKIN = skinRamp('#c98a5c')
const HAIR = ramp('#3a2834', 1, '#120a1c', '#a8849c')
const SILVER = ramp('#c8ccd8', 1, '#5a5c78', '#ffffff')
const IRIS = ramp('#8a5a24')
const COAT: Ramp = ramp('#eef1f4', 0.9, '#6474a4', '#ffffff')
const BLOUSE: Ramp = ramp('#1f8fa0', 1, '#0f2a4a', '#a8f0e8')

function doctor(p: Painter, face: Face): void {
  const pose: Pose = { hip: [0, 0], lean: 0.8, sink: 0, head: [0, 0], footN: [0, 0, 0], footF: [4, 0, 0], handN: [4, 19], handF: [6, 18], face, beat: 0 }
  const b = bones(pose)
  const x = Math.round(b.head[0])
  const y = Math.round(b.head[1])
  // Moño bajo, detrás de la nuca, sujeto con un pasador de ámbar.
  ball(p, x - 9, y + 3, 4.6, 4.8, HAIR, { end: { ink: 0.6, shadow: 0.2 } })
  p.line(x - 14, y, x - 6, y + 7, 1, tone(AMBER, 0.5))
  p.put(x - 14, y, tone(AMBER, 1))
  const sleeve = { sleeve: COAT, len: 15, skin: SKIN, cuff: BLOUSE, glove: null }
  arm(p, b.shF, b.elF, b.haF, { ...sleeve, l: -0.3 })
  trunk(p, b, (u, d, l) => {
    const off = Math.abs(u - 0.32)
    if (d < 3 && off < 0.16 - d * 0.03) return tone(SKIN, -0.1)
    if (off < 0.3 - d * 0.012) return tone(BLOUSE, l + (off < 0.05 ? -0.35 : 0.15))
    // Solapas de la bata.
    if (off < 0.46 - d * 0.014 && d < 14) return tone(COAT, l + (off > 0.42 - d * 0.014 ? -0.7 : 0.3))
    if (u < -0.1 && u > -0.62 && d >= 9 && d < 10) return tone(COAT, l - 0.8)
    return tone(COAT, l)
  })
  // Prendedor de ámbar en la solapa y bolígrafos en el bolsillo.
  const [cx, cy] = [Math.round(b.chest[0]), Math.round(b.chest[1])]
  p.rect(cx - 2, cy + 6, 2, 2, tone(AMBER, 0.6))
  p.put(cx - 2, cy + 6, tone(AMBER, 1))
  p.rect(cx - 6, cy + 8, 1, 3, tone(BLOUSE, 0.4))
  p.rect(cx - 4, cy + 8, 1, 3, tone(AMBER, 0.2))
  head(p, b, { skin: SKIN, hair: HAIR, iris: IRIS, face })
  // Raya al lado: flequillo hacia la sien y mechón de plata.
  hairCap(p, b, HAIR, (dx) => (dx < -4 ? 5 : dx < -2 ? 0 : dx < 1 ? -3 : dx < 4 ? -5 : -4), { grow: 1.5, seed: 11 })
  for (const [dx, dy, l] of [[4, -7, 0.5], [3, -7, 0.7], [2, -7, 0.4], [1, -6, 0.6], [0, -6, 0.3], [-1, -5, 0.5], [-2, -4, 0.3], [-2, -3, 0.1], [-3, -2, 0.2], [-4, -1, 0], [-4, 0, -0.2]] as const) p.put(x + dx, y + dy, tone(SILVER, l))
  // Gafas de media montura: solo el aro de abajo, el puente y la patilla, para que se le vean los ojos.
  const rim = tone(BLOUSE, 0.45)
  p.rect(x, y + 2, 3, 1, rim)
  p.rect(x + 5, y + 2, 2, 1, rim)
  p.rect(x - 1, y, 1, 2, rim)
  p.rect(x + 3, y, 1, 2, rim)
  p.put(x + 4, y, rim)
  p.rect(x - 3, y, 2, 1, tone(BLOUSE, 0))
  // Pendiente.
  p.put(x - 3, y + 4, tone(AMBER, 0.8))
  arm(p, b.shN, b.elN, b.haN, sleeve)
}

/** Retrato de 40×40, como los del equipo. */
export function doctorPortrait(face: Face = 'calm'): HTMLCanvasElement {
  const p = new Painter(CELL_W, CELL_H)
  doctor(p, face)
  const c = createCanvas(40, 40)
  ctx2d(c).drawImage(p.canvas(), AXIS - 20, SOLE - 74, 40, 40, 0, 0, 40, 40)
  return c
}
