import { SKELETON_IDS, type SkeletonId } from '../game/sanctuary/Lab'
import { Monorail, type StallId } from '../game/park/Sanctuary'
import type { GameWorld } from '../game/GameWorld'
import type { DayPhase } from '../game/world/DayNightSystem'
import { domeLampArt, domeShieldArt, museumFacadeArt, museumHallArt, museumMountArt, stallArt, tourMarkerArt, trainArt } from './SanctuaryArt'
import { amberLanternArt, amberStatueArt, decorSmall, entranceArchArt } from './DecorArt'
import { fill } from './sprites/hdDraw'

/** (L3·31) Piezas decorativas de la Tienda y su alto en el fondo del Parque clásico (visitante = 16 px). */
export type DecorPiece = 'statue' | 'arch' | 'lanterns'
const DECOR_SLOT: Readonly<Record<DecorPiece, number>> = { statue: 0, arch: 1, lanterns: 2 }
const DECOR_SMALL_H: Readonly<Record<DecorPiece, number>> = { statue: 40, arch: 50, lanterns: 27 }

/**
 * (L3·17–21) Cachés y dibujo por frame del Santuario profundo. Todo lo costoso se hornea una vez por
 * estado (máscara de esqueletos, nivel de puesto, tamaño del escudo); por frame solo hay drawImage y
 * fillRect, sin asignar memoria.
 */
export class SanctuaryRenderer {
  private readonly halls = new Map<number, HTMLCanvasElement>()
  private readonly facades = new Map<number, HTMLCanvasElement>()
  private readonly mounts = new Map<SkeletonId | 'none', HTMLCanvasElement>()
  private readonly stalls = new Map<string, HTMLCanvasElement>()
  private readonly shields = new Map<number, HTMLCanvasElement>()
  private readonly trains: HTMLCanvasElement[] = []
  private readonly markers: HTMLCanvasElement[] = []
  private readonly decors: (HTMLCanvasElement | undefined)[] = []
  private lampCanvas: HTMLCanvasElement | null = null
  private readonly mask: boolean[] = SKELETON_IDS.map(() => false)

  private maskArray(m: number): readonly boolean[] {
    for (let i = 0; i < this.mask.length; i++) this.mask[i] = (m & (1 << i)) !== 0
    return this.mask
  }

  hall(mask: number): HTMLCanvasElement {
    let c = this.halls.get(mask)
    if (!c) {
      c = museumHallArt(this.maskArray(mask))
      this.halls.set(mask, c)
    }
    return c
  }

  facade(mask: number): HTMLCanvasElement {
    let c = this.facades.get(mask)
    if (!c) {
      c = museumFacadeArt(this.maskArray(mask))
      this.facades.set(mask, c)
    }
    return c
  }

  /** Esqueleto montado de la parada `k` (0/1): el k-ésimo restaurado, o el bloque en restauración. */
  mount(mask: number, k: number): HTMLCanvasElement {
    let id: SkeletonId | 'none' = 'none'
    let seen = 0
    for (let i = 0; i < SKELETON_IDS.length; i++) {
      if ((mask & (1 << i)) === 0) continue
      if (seen === k) {
        id = SKELETON_IDS[i] ?? 'none'
        break
      }
      seen++
    }
    let c = this.mounts.get(id)
    if (!c) {
      c = museumMountArt(id === 'none' ? null : id)
      this.mounts.set(id, c)
    }
    return c
  }

  stall(kind: StallId, level: number): HTMLCanvasElement {
    const key = `${kind}${level}`
    let c = this.stalls.get(key)
    if (!c) {
      c = stallArt(kind, level)
      this.stalls.set(key, c)
    }
    return c
  }

  shield(w: number, h: number): HTMLCanvasElement {
    const key = w * 1000 + h
    let c = this.shields.get(key)
    if (!c) {
      c = domeShieldArt(w, h)
      this.shields.set(key, c)
    }
    return c
  }

  /** (L3·31) Decoración comprada: `small` = tamaño de fondo del Parque clásico; `lit` = de noche. */
  decor(id: DecorPiece, small: boolean, lit: boolean): HTMLCanvasElement {
    const slot = DECOR_SLOT[id] * 4 + (small ? 2 : 0) + (lit ? 1 : 0)
    let c = this.decors[slot]
    if (!c) {
      if (small) c = decorSmall(this.decor(id, false, lit), DECOR_SMALL_H[id])
      else c = id === 'statue' ? amberStatueArt() : id === 'arch' ? entranceArchArt(lit) : amberLanternArt(lit)
      this.decors[slot] = c
    }
    return c
  }

  lamp(): HTMLCanvasElement {
    if (!this.lampCanvas) this.lampCanvas = domeLampArt()
    return this.lampCanvas
  }

  /** Halo cálido del farol de la Cúpula (por frame, con mal tiempo). */
  lampGlow(ctx: CanvasRenderingContext2D, x: number, top: number, time: number): void {
    const a = 0.3 + 0.1 * Math.sin(time * 3 + x * 0.05)
    ctx.globalAlpha = a * 0.5
    fill(ctx, x - 14, top - 10, 40, 30, '#fb923c')
    ctx.globalAlpha = a
    fill(ctx, x - 7, top - 5, 26, 19, '#fdba74')
    ctx.globalAlpha = Math.min(1, a * 2)
    fill(ctx, x - 1, top - 1, 14, 10, '#fed7aa')
    ctx.globalAlpha = 1
  }

  /** (L3·19) Tren del monorraíl sobre la viga del horizonte y, con Tour VIP, su marcador dorado. */
  drawTrain(ctx: CanvasRenderingContext2D, w: GameWorld, phase: DayPhase): void {
    const m = w.monorail
    if (!w.trainVisible || !m.visible) return
    if (this.trains.length === 0) this.trains.push(trainArt(false), trainArt(true))
    const night = phase === 'night' || phase === 'dusk'
    const img = this.trains[night ? 1 : 0]
    if (!img) return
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
      if (mk) ctx.drawImage(mk, x + Monorail.TRAIN_W / 2 - 7, Monorail.TRAIN_Y - 17 - (Math.floor(w.time * 2) % 2))
    }
  }
}
