import { FIELD_PROPS, GROUND_Y, VEHICLE_GAP } from '../game/config'
import type { DroneMode } from '../game/crew/FieldCrew'
import { droneSprite, fieldJeepSprite, fieldSubSprite, turretSprite } from './sprites/FieldVehicleArt'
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
/** (L4·16) Color del LED y del cono de cada módulo del dron. */
const LED: Readonly<Record<DroneMode, string>> = { scan: '#38bdf8', photo: '#fde047', medic: '#34d399' }
const CONE: Readonly<Record<DroneMode, string>> = { scan: 'rgba(125, 211, 252, 0.28)', photo: 'rgba(254, 249, 195, 0.36)', medic: 'rgba(110, 231, 183, 0.3)' }
const { w: TURRET_W, h: TURRET_H } = FIELD_PROPS.turret
const HEADLIGHT = 'rgba(254, 240, 138, 0.4)'

export class FieldVehicles {
  private readonly jeep: HTMLCanvasElement[] = []
  private readonly drone: Readonly<Record<DroneMode, HTMLCanvasElement[]>> = { scan: [], photo: [], medic: [] }
  private readonly turret: HTMLCanvasElement[] = []
  private readonly sub: HTMLCanvasElement[] = []
  private readonly bubbles = new Map<string, HTMLCanvasElement>()

  /** Todoterreno detrás del grupo (`x`: su punto de referencia, `GameWorld.vehicleX`); las ruedas giran solo al avanzar. */
  drawJeep(ctx: CanvasRenderingContext2D, x: number, time: number, moving: boolean, level: number): void {
    const f = moving ? Math.floor(time * 10) % 2 : 0
    const bob = moving && Math.floor(time * 6) % 2 === 0 ? 1 : 0
    ctx.drawImage(this.jeepArt(f, level), Math.round(x - VEHICLE_GAP - JEEP_W), GROUND_Y - JEEP_H + 2 - bob)
  }

  /** (L2·26) Faros del todoterreno de noche: cono cálido hacia delante. */
  drawJeepLights(ctx: CanvasRenderingContext2D, x: number, level: number): void {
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
    if (level < 1) return
    // (L4·17) Los faros auxiliares alcanzan más lejos.
    ctx.beginPath()
    ctx.moveTo(hx - 3, hy - 13)
    ctx.lineTo(hx + 104, hy - 26)
    ctx.lineTo(hx + 104, hy + 6)
    ctx.lineTo(hx - 3, hy - 9)
    ctx.closePath()
    ctx.fill()
  }

  /** (L2·26) Minisubmarino detrás del grupo en la Laguna de Coral (hélice animada al avanzar). */
  drawSub(ctx: CanvasRenderingContext2D, x: number, time: number, moving: boolean, level: number): void {
    const f = moving ? Math.floor(time * 10) % 2 : 0
    const bob = Math.round(Math.sin(time * 1.6) * 2)
    ctx.drawImage(this.subArt(f, level), Math.round(x - VEHICLE_GAP - SUB_W + 2), GROUND_Y - SUB_H - 5 + bob)
  }

  private subArt(f: number, level: number): HTMLCanvasElement {
    return (this.sub[level * 2 + f] ??= fieldSubSprite(f, level))
  }

  /** (L4·12) Torreta Bio-Sónica: `rise` 0–1 la despliega o la pliega; `firing` = bocina en marcha. */
  drawTurret(ctx: CanvasRenderingContext2D, x: number, rise: number, firing: boolean): void {
    const f = firing ? 1 : 0
    const img = (this.turret[f] ??= turretSprite(f))
    const h = Math.max(6, Math.round(TURRET_H * rise))
    ctx.drawImage(img, Math.round(x - TURRET_W / 2), GROUND_Y + 2 - h, TURRET_W, h)
  }

  /** Dron sobre el equipo; `sweep` (s desde el último barrido) muestra el cono del escáner. */
  drawDrone(ctx: CanvasRenderingContext2D, x: number, time: number, sweep: number, mode: DroneMode): void {
    const y = Math.round(GROUND_Y - 85 + Math.sin(time * 2.2) * 2)
    const xx = Math.round(x + Math.sin(time * 0.7) * 6)
    if (sweep < 1) {
      ctx.fillStyle = CONE[mode]
      ctx.beginPath()
      ctx.moveTo(xx, y + DRONE_H - 2)
      ctx.lineTo(xx + 60, GROUND_Y - 2)
      ctx.lineTo(xx - 10, GROUND_Y - 2)
      ctx.closePath()
      ctx.fill()
    }
    ctx.drawImage(this.droneArt(Math.floor(time * 16) % 2, mode), xx - DRONE_W / 2, y)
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

  private jeepArt(f: number, level: number): HTMLCanvasElement {
    return (this.jeep[level * 2 + f] ??= fieldJeepSprite(f, level))
  }

  private droneArt(f: number, mode: DroneMode): HTMLCanvasElement {
    return (this.drone[mode][f] ??= droneSprite(f, false, LED[mode]))
  }
}
