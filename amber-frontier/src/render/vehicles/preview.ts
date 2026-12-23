import type { PaintId } from '../../game/progression/Livery'
import { createCanvas, ctx2d } from '../sprites/pixelArt'
import { jeepBack, jeepFront, JEEP_AXLES, JEEP_AXLE_Y, JEEP_WHEEL_R } from './JeepArt'
import { wheel } from './kit'
import { liveryOf } from './livery'
import { PROP, subArt, subProp, subShroud } from './SubArt'

const W = 326
const H = 84

/** (L4·46) Lámina del Guardarropa: el todoterreno en su camino y el submarino en su agua, con la pintura elegida. */
export function vehiclePreview(id: PaintId, level: number): HTMLCanvasElement {
  const l = liveryOf(id)
  const c = createCanvas(W, H)
  const g = ctx2d(c)
  g.imageSmoothingEnabled = false
  const box = (x: number, y: number, w: number, h: number, color: string): void => {
    g.fillStyle = color
    g.fillRect(x, y, w, h)
  }
  box(0, 0, 163, H, '#bfe0d8')
  box(0, 46, 163, 30, '#9cc488')
  for (let x = 0; x < 163; x++) box(x, 44 + Math.round(Math.sin(x * 0.07) * 3 + Math.sin(x * 0.19)), 1, 32, '#9cc488')
  box(0, 74, 163, 10, '#c9a26a')
  box(0, 74, 163, 1, '#e6c890')
  box(163, 0, W - 163, H, '#3f9fb8')
  box(163, 0, W - 163, 18, '#5cb8cc')
  for (let i = 0; i < 16; i++) box(170 + ((i * 47) % 150), (i * 29) % 78, 1, 1, '#c8f0f6')
  box(163, 78, W - 163, 6, '#c8b888')
  box(162, 0, 2, H, '#1a2421')
  const top = H - 6 - 80
  const jeep = (a: HTMLCanvasElement): void => g.drawImage(a, -1, top + 2)
  jeep(jeepBack(0, level, l))
  jeep(jeepFront(level, false, l))
  const w = wheel(JEEP_WHEEL_R, 0)
  for (const a of JEEP_AXLES) g.drawImage(w, a - 1 - (w.width >> 1), top + 2 + JEEP_AXLE_Y - (w.height >> 1))
  g.save()
  g.beginPath()
  g.rect(164, 0, W - 164, H)
  g.clip()
  g.drawImage(subProp(0), 161 + PROP.x - 4, 1 + PROP.y - 15)
  g.drawImage(subShroud(), 161 + PROP.x - 6, 1 + PROP.y - 17)
  g.drawImage(subArt(0, level, l), 161, 1)
  g.restore()
  return c
}
