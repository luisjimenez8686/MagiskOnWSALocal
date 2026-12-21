import { GROUND_Y } from '../game/config'
import { fill, ooval, orect, ostroke, otri, oval, stroke } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'
import { toonPass } from './backgrounds/toonPass'
import { submarineSprite } from './sprites/VehicleArt'
import { OUTLINE } from './sprites/sheet'

/**
 * (F5·42–43) Todoterreno de campo, dron de reconocimiento y burbujas de diálogo del equipo.
 * Todo se hornea una vez (2 frames por vehículo; una burbuja por texto, en caché): por frame solo
 * se copian lienzos.
 */
const JEEP_W = 132
const JEEP_H = 64
const DRONE_W = 22
const DRONE_H = 12
const BUBBLE_FONT = '9px "Courier New", monospace'
const CONE = 'rgba(125, 211, 252, 0.28)'
const HEADLIGHT = 'rgba(254, 240, 138, 0.4)'
/** (L2·26) Minisubmarino de la Laguna: el submarino del safari a escala 0,55. */
const SUB_W = 65
const SUB_H = 28

export class FieldVehicles {
  private readonly jeep: HTMLCanvasElement[] = []
  private readonly drone: HTMLCanvasElement[] = []
  private readonly sub: HTMLCanvasElement[] = []
  private readonly bubbles = new Map<string, HTMLCanvasElement>()

  /** Todoterreno detrás del grupo; las ruedas giran solo al avanzar. */
  drawJeep(ctx: CanvasRenderingContext2D, x: number, time: number, moving: boolean): void {
    const f = moving ? Math.floor(time * 10) % 2 : 0
    const bob = moving && Math.floor(time * 6) % 2 === 0 ? 1 : 0
    ctx.drawImage(this.jeepArt(f), Math.round(x - JEEP_W / 2), GROUND_Y - JEEP_H + 2 - bob)
  }

  /** (L2·26) Faros del todoterreno de noche: cono cálido hacia delante. */
  drawJeepLights(ctx: CanvasRenderingContext2D, x: number): void {
    const hx = Math.round(x + JEEP_W / 2 - 4)
    const hy = GROUND_Y - 30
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
    ctx.drawImage(this.subArt(f), Math.round(x - SUB_W / 2), GROUND_Y - 58 + bob)
  }

  private subArt(f: number): HTMLCanvasElement {
    const hit = this.sub[f]
    if (hit) return hit
    const src = submarineSprite(f)
    const c = createCanvas(SUB_W, SUB_H)
    const g = ctx2d(c)
    g.imageSmoothingEnabled = false
    g.drawImage(src, 0, 0, src.width, src.height, 0, 0, SUB_W, SUB_H)
    this.sub[f] = c
    return c
  }

  /** Dron sobre el líder; `sweep` (s desde el último barrido) muestra el cono del escáner. */
  drawDrone(ctx: CanvasRenderingContext2D, x: number, time: number, sweep: number): void {
    const y = Math.round(GROUND_Y - 104 + Math.sin(time * 2.2) * 3)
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
    const hit = this.jeep[f]
    if (hit) return hit
    const c = createCanvas(JEEP_W, JEEP_H)
    const g = ctx2d(c)
    // (L3·ajuste) Todoterreno de safari a escala del equipo: tan alto como un especialista y el doble de largo.
    // Rueda de repuesto y bidón atrás, techo de lona, barra antivuelco, esnórquel, rejilla y franja ámbar.
    ooval(g, 8, 37, 7, 10, '#1c1917')
    oval(g, 8, 37, 3, 5, '#57534e')
    orect(g, 12, 19, 8, 10, '#4d5b1a')
    fill(g, 13, 22, 6, 1, '#65762a')
    orect(g, 28, 8, 58, 5, '#6b7a3a')
    fill(g, 29, 9, 56, 1, '#8a9a52')
    fill(g, 30, 12, 2, 17, '#3f3f46')
    fill(g, 56, 12, 2, 17, '#3f3f46')
    stroke(g, 34, 8, 31, 0, 1, '#3f3f46')
    orect(g, 42, 19, 8, 10, '#57534e')
    orect(g, 63, 19, 8, 10, '#57534e')
    orect(g, 80, 11, 5, 18, '#bfe3f5')
    fill(g, 81, 12, 1, 15, '#e0f2fe')
    orect(g, 88, 13, 3, 17, '#27272a')
    orect(g, 10, 28, 112, 20, '#c8b07a')
    fill(g, 11, 29, 110, 2, '#e3cf9f')
    fill(g, 11, 36, 110, 3, '#f59e0b')
    fill(g, 11, 42, 110, 5, '#a8915c')
    fill(g, 58, 30, 1, 12, '#8a744a')
    fill(g, 84, 30, 1, 12, '#8a744a')
    fill(g, 70, 32, 5, 1, '#3f3f46')
    fill(g, 87, 24, 4, 2, '#3f3f46')
    orect(g, 121, 29, 6, 17, '#3f3f46')
    for (let j = 0; j < 6; j++) fill(g, 122, 31 + j * 2, 4, 1, '#71717a')
    ooval(g, 124, 32, 2, 2, '#fef08a')
    orect(g, 118, 46, 12, 4, '#52525b')
    orect(g, 5, 44, 10, 4, '#52525b')
    for (const wx of [30, 104]) {
      oval(g, wx, 50, 15, 13, '#2a2a2e', 49)
      ooval(g, wx, 51, 11, 11, '#1c1917')
      oval(g, wx, 51, 6, 6, '#a8a29e')
      oval(g, wx, 51, 2, 2, '#57534e')
      if (f === 0) {
        fill(g, wx - 1, 45, 2, 12, '#57534e')
        fill(g, wx - 6, 50, 12, 2, '#78716c')
      } else {
        stroke(g, wx - 4, 47, wx + 4, 55, 2, '#57534e')
        stroke(g, wx - 4, 55, wx + 4, 47, 2, '#78716c')
      }
    }
    toonPass(c, 'mid')
    this.jeep[f] = c
    return c
  }

  private droneArt(f: number): HTMLCanvasElement {
    const hit = this.drone[f]
    if (hit) return hit
    const c = createCanvas(DRONE_W, DRONE_H)
    const g = ctx2d(c)
    orect(g, 7, 4, 8, 4, '#334155')
    fill(g, 8, 5, 6, 1, '#64748b')
    ooval(g, 11, 9, 2, 2, '#0f172a')
    px(g, 11, 9, '#38bdf8')
    ostroke(g, 3, 4, 7, 5, 1, '#1f2937')
    ostroke(g, 15, 5, 19, 4, 1, '#1f2937')
    const blade = f === 0 ? '#e5e7eb' : '#94a3b8'
    fill(g, 0, 2, 6, 1, blade)
    fill(g, 16, 2, 6, 1, f === 0 ? '#94a3b8' : '#e5e7eb')
    px(g, 7, 4, '#f87171')
    px(g, 14, 4, '#4ade80')
    this.drone[f] = c
    return c
  }
}
