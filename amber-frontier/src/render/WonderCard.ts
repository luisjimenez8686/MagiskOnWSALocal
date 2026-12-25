import { GROUND_Y, WONDER } from '../game/config'
import type { PlayableBiomeId } from '../game/world/biomes'
import { WONDERS } from '../game/world/Landmarks'
import { sky } from './art/nature'
import { hex, Painter, rgb, tone } from './art/Painter'
import { RECIPES } from './backgrounds/biomes'
import { drawDestinationArt } from './destinations'
import { MATS } from './destinations/kit'
import type { LiveDestination } from './destinations/Stage'
import { landmarkSteps } from './landmarks'
import { ctx2d } from './sprites/pixelArt'

export const CARD_W = WONDER.span
export const CARD_H = GROUND_Y + 10
/** Tiempo (ms) que se dedica a pintarla cada vez, y lo que dura un fotograma. */
const BUDGET = 6
const FRAME = 66

interface Ready {
  readonly biome: PlayableBiomeId
  readonly back: HTMLCanvasElement
  readonly live: LiveDestination
}

/** Postal de la maravilla de una isla: viva si ya se ha visto; si no, solo su silueta. */
export class WonderCard {
  readonly canvas: HTMLCanvasElement
  private ready: Ready | null = null
  private baking: Generator<void, LiveDestination> | null = null
  private biome: PlayableBiomeId | null = null
  private seen = false
  private still = false
  private last = 0
  private running = false

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    canvas.width = CARD_W
    canvas.height = CARD_H
    ctx2d(canvas).imageSmoothingEnabled = false
  }

  /** La isla que toca enseñar. `still` = sin animación (ahorro de energía). */
  show(biome: PlayableBiomeId, seen: boolean, still: boolean): void {
    this.still = still
    if (biome !== this.biome) {
      this.biome = biome
      this.baking = landmarkSteps(WONDERS[biome], biome, 'day')
      this.ready = null
      ctx2d(this.canvas).clearRect(0, 0, CARD_W, CARD_H)
    } else if (seen === this.seen) {
      this.run()
      return
    }
    this.seen = seen
    this.last = 0
    this.run()
  }

  private run(): void {
    if (this.running) return
    this.running = true
    requestAnimationFrame(this.frame)
  }

  /** Se para sola cuando deja de verse o cuando no hay nada que mover. */
  private readonly frame = (now: number): void => {
    this.running = false
    if (!this.canvas.isConnected || this.canvas.offsetParent === null) return
    if (this.baking && this.biome) {
      const until = performance.now() + BUDGET
      let r = this.baking.next()
      while (!r.done && performance.now() < until) r = this.baking.next()
      if (r.done) {
        this.ready = { biome: this.biome, back: backdrop(this.biome), live: r.value }
        this.baking = null
        this.last = 0
      }
      this.run()
      return
    }
    if (!this.ready) return
    const fresh = this.last === 0
    if (fresh || now - this.last >= FRAME) {
      this.last = now
      this.paint(this.ready, this.still || !this.seen ? 21.3 : now / 1000)
    }
    if (this.seen && !this.still) this.run()
  }

  private paint(r: Ready, time: number): void {
    const g = ctx2d(this.canvas)
    g.clearRect(0, 0, CARD_W, CARD_H)
    const y = GROUND_Y - r.live.img.height + 1
    if (this.seen) {
      g.drawImage(r.back, 0, 0)
      g.save()
      g.translate(0, y)
      drawDestinationArt(g, r.live, 1, time, r.biome === 'coral_lagoon' ? 0.6 : 1)
      g.restore()
      return
    }
    // Sin ver: el perfil a contraluz, como un cromo que falta.
    g.save()
    g.translate(0, y)
    drawDestinationArt(g, { ...r.live, life: [] }, 1, time, 0)
    g.restore()
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = '#1d2433'
    g.fillRect(0, 0, CARD_W, CARD_H)
    g.globalCompositeOperation = 'destination-over'
    g.fillStyle = '#3c475c'
    g.fillRect(0, 0, CARD_W, CARD_H)
    g.globalCompositeOperation = 'source-over'
    g.fillStyle = '#fde68a'
    // Interrogación en píxeles de 4.
    for (const [cx, cy, w, h] of MARK) g.fillRect(CARD_W / 2 - 12 + cx * 4, 40 + cy * 4, w * 4, h * 4)
  }
}

const MARK: readonly (readonly [number, number, number, number])[] = [[1, 0, 4, 1], [0, 1, 2, 2], [4, 1, 2, 3], [3, 4, 2, 1], [2, 5, 2, 2], [2, 8, 2, 2]]

/** Cielo de la isla y una franja de su suelo. */
function backdrop(biome: PlayableBiomeId): HTMLCanvasElement {
  const p = new Painter(CARD_W, CARD_H)
  const m = MATS[biome]
  sky(p, RECIPES[biome].sky.day.map(([y, c]) => [y, rgb(c)] as const), GROUND_Y)
  const g = ctx2d(p.canvas())
  g.fillStyle = hex(tone(m.turf, 0.1))
  g.fillRect(0, GROUND_Y, CARD_W, 3)
  g.fillStyle = hex(m.soil[3])
  g.fillRect(0, GROUND_Y + 3, CARD_W, CARD_H - GROUND_Y - 3)
  return g.canvas
}
