import { FIELD_PROPS, GROUND_Y, VEHICLE_GAP } from '../game/config'
import { droneSprite, fieldJeepSprite, fieldSubSprite } from './sprites/FieldVehicleArt'
import { fill, otri } from './sprites/hdDraw'
import { createCanvas, ctx2d } from './sprites/pixelArt'
import { OUTLINE } from './sprites/sheet'

/**
 * (F5·42–43) Todoterreno de campo, dron de reconocimiento y burbujas de diálogo del equipo.
 * Todo se hornea una vez (2 frames por vehículo; una burbuja por texto, en caché): por frame solo
 * se copian lienzos.
 */
const { w: JEEP_W, h: JEEP_H } = FIELD_PROPS.jeep
const { w: SUB_W, h: SUB_H } = FIELD_PROPS.sub
const { w: DRONE_W, h: DRONE_H } = FIELD_PROPS.drone
/** Distancia del centro del último especialista a la rueda trasera (para las rodadas en la nieve). */
export const JEEP_REAR_WHEEL = VEHICLE_GAP + JEEP_W - 35
const BUBBLE_FONT = '9px "Courier New", monospace'
const CONE = 'rgba(125, 211, 252, 0.28)'
const HEADLIGHT = 'rgba(254, 240, 138, 0.4)'

export class FieldVehicles {
  private readonly jeep: HTMLCanvasElement[] = []
  private readonly drone: HTMLCanvasElement[] = []
  private readonly sub: HTMLCanvasElement[] = []
  private readonly bubbles = new Map<string, HTMLCanvasElement>()

  /** Todoterreno detrás del grupo (`x`: centro del último especialista); las ruedas giran solo al avanzar. */
  drawJeep(ctx: CanvasRenderingContext2D, x: number, time: number, moving: boolean): void {
    const f = moving ? Math.floor(time * 10) % 2 : 0
    const bob = moving && Math.floor(time * 6) % 2 === 0 ? 1 : 0
    ctx.drawImage(this.jeepArt(f), Math.round(x - VEHICLE_GAP - JEEP_W), GROUND_Y - JEEP_H + 2 - bob)
  }

  /** (L2·26) Faros del todoterreno de noche: cono cálido hacia delante. */
  drawJeepLights(ctx: CanvasRenderingContext2D, x: number): void {
    const hx = Math.round(x - VEHICLE_GAP - 9)
    const hy = GROUND_Y - JEEP_H + 49
    ctx.fillStyle = HEADLIGHT
    ctx.beginPath()
    ctx.moveTo(hx, hy - 2)
    ctx.lineTo(hx + 70, hy - 12)
    ctx.lineTo(hx + 70, GROUND_Y)
    ctx.lineTo(hx, hy + 3)
    ctx.closePath()
    ctx.fill()
    fill(ctx, hx - 1, hy - 1, 3, 3, '#fef9c3')
  }

  /** (L2·26) Minisubmarino detrás del grupo en la Laguna de Coral (hélice animada al avanzar). */
  drawSub(ctx: CanvasRenderingContext2D, x: number, time: number, moving: boolean): void {
    const f = moving ? Math.floor(time * 10) % 2 : 0
    const bob = Math.round(Math.sin(time * 1.6) * 2)
    ctx.drawImage(this.subArt(f), Math.round(x - VEHICLE_GAP - SUB_W + 2), GROUND_Y - SUB_H - 5 + bob)
  }

  private subArt(f: number): HTMLCanvasElement {
    return (this.sub[f] ??= fieldSubSprite(f))
  }

  /** Dron sobre el equipo; `sweep` (s desde el último barrido) muestra el cono del escáner. */
  drawDrone(ctx: CanvasRenderingContext2D, x: number, time: number, sweep: number): void {
    const y = Math.round(GROUND_Y - 85 + Math.sin(time * 2.2) * 2)
    const xx = Math.round(x + Math.sin(time * 0.7) * 6)
    if (sweep < 1) {
      ctx.fillStyle = CONE
      ctx.beginPath()
      ctx.moveTo(xx, y + DRONE_H - 2)
      ctx.lineTo(xx + 60, GROUND_Y - 2)
      ctx.lineTo(xx - 10, GROUND_Y - 2)
      ctx.closePath()
      ctx.fill()
    }
    ctx.drawImage(this.droneArt(Math.floor(time * 16) % 2), xx - DRONE_W / 2, y)
  }

  /** Burbuja de diálogo centrada en `x` con la base en `y`. */
  drawBubble(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, color: string): void {
    const b = this.bubbleArt(text, color)
    ctx.drawImage(b, Math.round(x - b.width / 2), Math.round(y - b.height))
  }

  private bubbleArt(text: string, color: string): HTMLCanvasElement {
    const key = `${color}|${text}`
    const hit = this.bubbles.get(key)
    if (hit) return hit
    const probe = ctx2d(createCanvas(4, 4))
    probe.font = BUBBLE_FONT
    const w = Math.min(220, Math.ceil(probe.measureText(text).width) + 10)
    const h = 18
    const c = createCanvas(w, h)
    const g = ctx2d(c)
    fill(g, 1, 0, w - 2, h - 5, OUTLINE)
    fill(g, 0, 1, w, h - 7, OUTLINE)
    fill(g, 2, 1, w - 4, h - 7, '#f8fafc')
    fill(g, 1, 2, w - 2, h - 9, '#f8fafc')
    fill(g, 1, h - 6, w - 2, 1, color)
    otri(g, Math.floor(w / 2) - 3, h - 6, Math.floor(w / 2), h - 1, Math.floor(w / 2) + 3, h - 6, '#f8fafc')
    g.font = BUBBLE_FONT
    g.fillStyle = '#1f2937'
    g.textBaseline = 'middle'
    g.fillText(text, 5, (h - 5) / 2 + 0.5, w - 10)
    if (this.bubbles.size > 64) this.bubbles.clear()
    this.bubbles.set(key, c)
    return c
  }

  private jeepArt(f: number): HTMLCanvasElement {
    return (this.jeep[f] ??= fieldJeepSprite(f))
  }

  private droneArt(f: number): HTMLCanvasElement {
    return (this.drone[f] ??= droneSprite(f, false))
  }
}
