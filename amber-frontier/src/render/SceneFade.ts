import { GAME_HEIGHT, SCENE_FADE } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import { viewWidth } from './screen'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (L4·49) Fundido entre escenas: al pasar de Expedición a Parque, cambiar de bioma, entrar en el Safari o irse a la base, el
 * último fotograma de la escena anterior se queda encima y se apaga en 300 ms. Solo es dibujo: los clics ya
 * van a la escena nueva desde el primer instante. El lienzo de la copia se reserva una vez.
 */
export class SceneFade {
  private snap: HTMLCanvasElement | null = null
  private scene = ''
  private left = 0
  private jumps = 0
  private leaps = 0

  /** Antes de borrar el lienzo: si la escena cambió, se queda con lo que aún se ve. */
  before(ctx: CanvasRenderingContext2D, w: GameWorld, dt: number, base = false): void {
    if (this.left > 0) this.left = Math.max(0, this.left - dt)
    // La base de descanso, el bioma o, en el Parque, la vista: sus nombres no se repiten.
    const s: string = base ? 'base' : w.mode === 'expedition' ? w.expedition.biome : w.settings.parkView
    // (L4·70) Saltar de isla en el Safari también funde.
    // Y también ir a mirar un sitio lejano de la isla en Expedición.
    const cut = (s === 'safari' && w.safari.jumps !== this.jumps) || (w.mode === 'expedition' && w.view.jumps !== this.leaps)
    this.jumps = w.safari.jumps
    this.leaps = w.view.jumps
    if (s === this.scene && !cut) return
    const first = this.scene === ''
    this.scene = s
    if (first) return
    const { width, height } = ctx.canvas
    if (!this.snap || this.snap.width !== width || this.snap.height !== height) this.snap = createCanvas(width, height)
    const g = ctx2d(this.snap)
    g.clearRect(0, 0, width, height)
    g.drawImage(ctx.canvas, 0, 0)
    this.left = SCENE_FADE
  }

  /** Después de la escena nueva y antes de los avisos. */
  after(ctx: CanvasRenderingContext2D): void {
    if (this.left <= 0 || !this.snap) return
    const t = this.left / SCENE_FADE
    ctx.globalAlpha = t * t * (3 - 2 * t)
    ctx.drawImage(this.snap, 0, 0, viewWidth(ctx), GAME_HEIGHT)
    ctx.globalAlpha = 1
  }
}
