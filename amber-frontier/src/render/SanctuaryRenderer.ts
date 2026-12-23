import { Monorail } from '../game/park/Sanctuary'
import type { GameWorld } from '../game/GameWorld'
import type { DayPhase } from '../game/world/DayNightSystem'
import type { FestivalId } from '../game/park/Sanctuary'
import { Painter, rgb } from './art/Painter'
import { gradePhase } from './backgrounds/biomeKit'
import { domeLampArt, domeShieldArt, festoon, tourMarkerArt, trainArt } from './SanctuaryArt'
import { crestRev } from './Crest'
import { amberLanternArt, amberStatueArt, entranceArchArt } from './DecorArt'
import { fill } from './sprites/hdDraw'

/** (L3·31) Piezas decorativas de la Tienda, a la escala del Safari. */
export const GARLAND_W = 96
export type DecorPiece = 'statue' | 'arch' | 'lanterns'
const DECOR_SLOT: Readonly<Record<DecorPiece, number>> = { statue: 0, arch: 1, lanterns: 2 }
const PHASE_SLOT: Readonly<Record<DayPhase, number>> = { dawn: 0, day: 1, dusk: 2, night: 3 }

/**
 * (L3·17–21) Cachés y dibujo por frame del Santuario profundo. Todo lo costoso se hornea una vez por
 * estado (máscara de esqueletos, tamaño del escudo); por frame solo hay drawImage y
 * fillRect, sin asignar memoria.
 */
export class SanctuaryRenderer {
  private readonly shields = new Map<number, HTMLCanvasElement>()
  private readonly trains: (HTMLCanvasElement | undefined)[] = []
  private readonly markers: HTMLCanvasElement[] = []
  private readonly decors: (HTMLCanvasElement | undefined)[] = []
  /** Emblema con el que se hornearon (el arco lo lleva). */
  private decorRev = 0
  private readonly garlands: HTMLCanvasElement[] = []
  private garlandFest: FestivalId | null = null
  private garlandPhase: DayPhase | null = null
  private readonly lamps: (HTMLCanvasElement | undefined)[] = []
  private glowCanvas: HTMLCanvasElement | null = null

  shield(w: number, h: number): HTMLCanvasElement {
    const key = w * 1000 + h
    let c = this.shields.get(key)
    if (!c) {
      c = domeShieldArt(w, h)
      this.shields.set(key, c)
    }
    return c
  }

  /** (L3·31) Decoración comprada, a la hora del día. */
  decor(id: DecorPiece, phase: DayPhase): HTMLCanvasElement {
    if (this.decorRev !== crestRev) {
      this.decorRev = crestRev
      this.decors.length = 0
    }
    const slot = DECOR_SLOT[id] * 4 + PHASE_SLOT[phase]
    let c = this.decors[slot]
    if (!c) {
      c = id === 'statue' ? amberStatueArt(phase) : id === 'arch' ? entranceArchArt(phase) : amberLanternArt(phase)
      this.decors[slot] = c
    }
    return c
  }

  /** (L3·23) Guirnalda del festival (un vano), en tres posiciones de ondeo. */
  garland(fest: FestivalId, k: number, phase: DayPhase): HTMLCanvasElement {
    if (this.garlandFest !== fest || this.garlandPhase !== phase) {
      this.garlandFest = fest
      this.garlandPhase = phase
      this.garlands.length = 0
      for (const sway of [-1, 0, 1]) {
        const p = new Painter(GARLAND_W, 30)
        festoon(p, 0, GARLAND_W, 5, fest, GARLAND_W, 11, sway)
        gradePhase(p, phase, 0.8)
        this.garlands.push(p.canvas())
      }
    }
    return this.garlands[k] ?? this.lamp(phase)
  }

  lamp(phase: DayPhase): HTMLCanvasElement {
    const slot = PHASE_SLOT[phase]
    return this.lamps[slot] ?? (this.lamps[slot] = domeLampArt(phase))
  }

  /** Halo cálido de un farol o del emisor de la Cúpula, centrado en su luz (por frame). */
  lampGlow(ctx: CanvasRenderingContext2D, x: number, y: number, time: number): void {
    if (!this.glowCanvas) {
      const p = new Painter(64, 52)
      p.glow(32, 26, 32, 26, rgb('#ffa640'), 0.55, true)
      p.glow(32, 26, 14, 15, rgb('#fff0c0'), 0.6, true)
      this.glowCanvas = p.canvas()
    }
    ctx.globalAlpha = 0.72 + 0.28 * Math.sin(time * 3 + x * 0.05)
    ctx.drawImage(this.glowCanvas, Math.round(x) - 32, Math.round(y) - 26)
    ctx.globalAlpha = 1
  }

  /** (L3·19) Tren del monorraíl sobre la viga del horizonte y, con Tour VIP, su marcador dorado. */
  drawTrain(ctx: CanvasRenderingContext2D, w: GameWorld, phase: DayPhase): void {
    const m = w.monorail
    if (!w.trainVisible || !m.visible) return
    const slot = PHASE_SLOT[phase]
    const img = this.trains[slot] ?? (this.trains[slot] = trainArt(phase))
    const x = Math.round(m.x)
    if (m.tourReady) {
      // Halo pulsante alrededor del tren para invitar al clic.
      ctx.globalAlpha = 0.25 + 0.2 * Math.sin(w.time * 5)
      fill(ctx, x - 3, Monorail.TRAIN_Y - 3, Monorail.TRAIN_W + 6, Monorail.TRAIN_H + 4, '#fde68a')
      ctx.globalAlpha = 1
    }
    ctx.drawImage(img, x, Monorail.TRAIN_Y)
    if (m.tourReady) {
      if (this.markers.length === 0) this.markers.push(tourMarkerArt(0), tourMarkerArt(1))
      const mk = this.markers[Math.floor(w.time * 3) % 2]
      if (mk) ctx.drawImage(mk, x + Monorail.TRAIN_W / 2 - 8, Monorail.TRAIN_Y - 20 - (Math.floor(w.time * 2) % 2))
    }
  }
}
