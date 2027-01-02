import { GAME_HEIGHT, LIGHT_FADE, SCENE_FADE } from '../game/config'
import type { GameWorld } from '../game/GameWorld'
import type { DayPhase } from '../game/world/DayNightSystem'
import { viewWidth } from './screen'
import { createCanvas, ctx2d } from './sprites/pixelArt'

/**
 * (L4·49) Fundido entre escenas: al pasar de Expedición a Parque, cambiar de bioma, entrar en el Safari o irse a la base, el
 * último fotograma de la escena anterior se queda encima y se apaga en 300 ms. Solo es dibujo: los clics ya
 * van a la escena nueva desde el primer instante. El lienzo de la copia se reserva una vez. Al cambiar la luz del día se hace lo
 * mismo, más despacio: nada pasa de golpe del día a la noche.
 */
export class SceneFade {
  private snap: HTMLCanvasElement | null = null
  private scene = ''
  private light: DayPhase = 'day'
  private left = 0
  private long = SCENE_FADE
  private jumps = 0
  private leaps = 0
  private turns = 0

  /** Antes de borrar el lienzo: si la escena cambió, se queda con lo que aún se ve. */
  before(ctx: CanvasRenderingContext2D, w: GameWorld, dt: number, light: DayPhase, base = false, sea = false): void {
    if (this.left > 0) this.left = Math.max(0, this.left - dt)
    // La base de descanso, el bioma o, en el Parque, la vista: sus nombres no se repiten.
    const s: string = base ? 'base' : sea ? 'sea' : w.mode === 'expedition' ? w.expedition.biome : w.visit.on ? 'visit' : w.settings.parkView
    // (L4·70) Saltar de isla en el Safari también funde.
    // Y también ir a mirar un sitio lejano de la isla en Expedición.
    // Con la cámara quieta, además, cada cambio de encuadre: en la isla, la mina, el cielo y el Parque.
    const leaps = w.view.jumps + w.mineVisit.view.jumps + w.skyVisit.view.jumps
    const turns = w.park.camera.jumps
    const cut = ((s === 'safari' || s === 'visit') && w.tour.jumps !== this.jumps) || (w.mode === 'expedition' ? leaps !== this.leaps : s === 'classic' && turns !== this.turns)
    this.jumps = w.tour.jumps
    this.leaps = leaps
    this.turns = turns
    const turn = light !== this.light && !(w.mode === 'expedition' && (w.mineVisit.below || w.skyVisit.above))
    this.light = light
    const same = s === this.scene && !cut
    if (same && !turn) return
    const first = this.scene === ''
    this.scene = s
    if (first) return
    const { width, height } = ctx.canvas
    if (!this.snap || this.snap.width !== width || this.snap.height !== height) this.snap = createCanvas(width, height)
    const g = ctx2d(this.snap)
    g.clearRect(0, 0, width, height)
    g.drawImage(ctx.canvas, 0, 0)
    this.long = same ? LIGHT_FADE : SCENE_FADE
    this.left = this.long
  }

  /** Después de la escena nueva y antes de los avisos. */
  after(ctx: CanvasRenderingContext2D): void {
    if (this.left <= 0 || !this.snap) return
    const t = this.left / this.long
    ctx.globalAlpha = t * t * (3 - 2 * t)
    ctx.drawImage(this.snap, 0, 0, viewWidth(ctx), GAME_HEIGHT)
    ctx.globalAlpha = 1
  }
}
