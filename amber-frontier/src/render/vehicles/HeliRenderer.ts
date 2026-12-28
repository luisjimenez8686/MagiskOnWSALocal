import { FIELD_PROPS, GROUND_Y } from '../../game/config'
import type { GameWorld } from '../../game/GameWorld'
import type { PaintId } from '../../game/progression/Livery'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { lightArt } from '../mine/props'
import { DRIVER_HIP } from '../people/drivers'
import { moveFrame } from '../people/moves'
import { drawStrip } from '../people/sheets'
import type { SpecialistSheets } from '../people/SpecialistSheets'
import type { SceneLight } from '../SceneLight'
import { AXIS } from '../people/Figure'
import { hash } from '../sprites/dino/Raster'
import { torchBeam } from '../WeatherArt'
import { HELI_BEACON, HELI_CX, HELI_LAMP, HELI_SEATS, heliBack, heliFront, ROTOR, ROTOR_BLUR, ROTOR_SHARP, rotorArt, TAIL_ROTOR, tailRotorArt } from './HeliArt'
import { liveryOf } from './livery'

const H = FIELD_PROPS.heli.h
/** Vueltas a partir de las cuales las palas ya no se distinguen, y cuando solo se ve el disco. */
const BLUR = [0.34, 0.62] as const
/** Motas de polvo que levanta el rotor cerca del suelo, y hasta qué altura (px) llega el viento. */
/** Las palas de una en una y su borrón. */
const SPEEDS = [false, true] as const
const DUST = 26
const WASH = 74

/**
 * El helicóptero en marcha: el equipo de verdad sentado en sus plazas, los rotores según las vueltas que llevan, lo que
 * se inclina al avanzar, las luces de noche y el polvo que levanta al posarse. Solo lee el mundo.
 */
export class HeliRenderer {
  private back: HTMLCanvasElement | null = null
  private front: HTMLCanvasElement | null = null
  private paint: PaintId | null = null
  private readonly rotors: HTMLCanvasElement[] = []
  private readonly tails: HTMLCanvasElement[] = []
  private beam: HTMLCanvasElement | null = null
  private red: HTMLCanvasElement | null = null
  private pale: HTMLCanvasElement | null = null
  /** Cuartos de vuelta dados. */
  private turns = 0
  private last = 0

  constructor(private readonly light: SceneLight, private readonly dolls: SpecialistSheets) {}

  /** Prepara una lámina de las que faltan. Devuelve true si ya están todas. */
  warm(paint: PaintId): boolean {
    if (this.paint !== paint || !this.front) {
      this.paint = paint
      this.front = heliFront(liveryOf(paint))
      return false
    }
    if (!this.back) this.back = heliBack()
    else if (this.rotors.length < ROTOR_SHARP + ROTOR_BLUR) this.rotors.push(rotorArt(this.rotors.length))
    else if (this.tails.length < ROTOR_SHARP + ROTOR_BLUR) this.tails.push(tailRotorArt(this.tails.length))
    else return true
    return false
  }

  /**
   * `x` = centro de la cabina y `base` = fila en la que se apoyan los patines. `rotor` 0–1 vueltas; `lean` −1–1 lo que
   * se inclina hacia donde va; `a` opacidad.
   */
  draw(ctx: CanvasRenderingContext2D, w: GameWorld, x: number, base: number, rotor: number, lean: number, phase: DayPhase, a: number): void {
    while (!this.warm(w.livery.paint)) if (this.back) break
    const { back, front } = this
    if (!back || !front) return
    const dt = Math.max(0, Math.min(0.1, w.time - this.last))
    this.last = w.time
    this.turns = (this.turns + dt * rotor * 7) % 64
    const X = x - HELI_CX
    const Y = base - H
    ctx.save()
    if (Math.abs(lean) > 0.04) {
      // Morro abajo hacia donde va: cada columna baja o sube enteros px, sin emborronar el dibujo.
      const k = lean * 0.085
      ctx.transform(1, k, 0, 1, 0, -k * x)
    }
    ctx.globalAlpha = a
    ctx.drawImage(this.light.of(back), X, Y)
    this.drawPeople(ctx, w, X, Y)
    this.drawTail(ctx, X, Y, rotor, a)
    ctx.globalAlpha = a
    ctx.drawImage(this.light.of(front), X, Y)
    this.drawRotor(ctx, X, Y, rotor, a)
    this.drawLights(ctx, w.time, X, Y, rotor, phase, a)
    ctx.restore()
  }

  /** Cada cual en su plaza: quien va en cabeza pilota. */
  private drawPeople(ctx: CanvasRenderingContext2D, w: GameWorld, X: number, Y: number): void {
    const v = w.skyVisit
    if (!v.on) return
    const team = w.formation()
    ctx.save()
    ctx.beginPath()
    ctx.rect(X + HELI_CX - 57, Y + 22, 114, 50)
    ctx.clip()
    for (let i = HELI_SEATS.length - 1; i >= 0; i--) {
      const s = HELI_SEATS[i]
      const id = team[i]
      if (!s || !id || !v.crew.isSeated(id)) continue
      const p = this.dolls.strip(id, w.team.member(id), w.wardrobe[id], 'sky', i === 0 ? 'pilot' : 'ride')
      // Aún sin pintar: mejor un asiento vacío un instante que alguien de pie en él.
      if (p.move !== 'ride' && p.move !== 'pilot') continue
      drawStrip(ctx, this.light.of(p.canvas), moveFrame(p.move, w.time + i * 1.4, 1, 0), X + s.x - DRIVER_HIP.x + AXIS, Y + s.y - DRIVER_HIP.y, false)
    }
    ctx.restore()
  }

  private blade(set: readonly HTMLCanvasElement[], fast: boolean): HTMLCanvasElement | undefined {
    return fast ? set[ROTOR_SHARP + (Math.floor(this.turns * 5) % ROTOR_BLUR)] : set[Math.floor(this.turns * ROTOR_SHARP) % ROTOR_SHARP]
  }

  private drawRotor(ctx: CanvasRenderingContext2D, X: number, Y: number, rotor: number, a: number): void {
    const u = Math.max(0, Math.min(1, (rotor - BLUR[0]) / (BLUR[1] - BLUR[0])))
    for (const fast of SPEEDS) {
      const k = fast ? u : 1 - u
      const img = k > 0 ? this.blade(this.rotors, fast) : undefined
      if (!img) continue
      ctx.globalAlpha = a * k
      ctx.drawImage(this.light.of(img), X + ROTOR.x - ROTOR.half - 1, Y + ROTOR.y - 5)
    }
  }

  private drawTail(ctx: CanvasRenderingContext2D, X: number, Y: number, rotor: number, a: number): void {
    const u = Math.max(0, Math.min(1, (rotor - BLUR[0] * 0.6) / (BLUR[1] - BLUR[0])))
    for (const fast of SPEEDS) {
      const k = fast ? u : 1 - u
      const img = k > 0 ? this.blade(this.tails, fast) : undefined
      if (!img) continue
      ctx.globalAlpha = a * k
      ctx.drawImage(this.light.of(img), X + TAIL_ROTOR.x - TAIL_ROTOR.r, Y + TAIL_ROTOR.y - TAIL_ROTOR.r)
    }
  }

  /** Faro delantero y baliza de la cola: solo con el motor en marcha; el faro, de noche o entre dos luces. */
  private drawLights(ctx: CanvasRenderingContext2D, time: number, X: number, Y: number, rotor: number, phase: DayPhase, a: number): void {
    if (rotor < 0.05) return
    ctx.globalCompositeOperation = 'lighter'
    const blink = time % 1.3 < 0.16 ? 1 : 0
    if (blink) {
      const red = (this.red ??= lightArt('#ff4a3c'))
      ctx.globalAlpha = a * 0.7
      ctx.drawImage(red, X + HELI_BEACON.x - 17, Y + HELI_BEACON.y - 17, 34, 34)
    }
    if (phase !== 'day') {
      const k = phase === 'night' ? 1 : 0.5
      const beam = (this.beam ??= torchBeam('#fff2c0'))
      const pale = (this.pale ??= lightArt('#ffe9b0'))
      ctx.globalAlpha = a * k * 0.8
      ctx.drawImage(beam, X + HELI_LAMP.x, Y + HELI_LAMP.y - 31, 168, 77)
      ctx.globalAlpha = a * k * 0.45
      ctx.drawImage(pale, X + HELI_LAMP.x - 15, Y + HELI_LAMP.y - 13, 30, 26)
      // Luz de cabina.
      ctx.globalAlpha = a * k * 0.18
      ctx.drawImage(pale, X + HELI_CX - 62, Y + 14, 124, 70)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Lo que levanta el aire del rotor: motas que corren a ras de suelo. `ground` = fila del suelo y `up` = a cuántos px está. */
  drawWash(ctx: CanvasRenderingContext2D, time: number, x: number, ground: number, up: number, rotor: number, color: string, a: number): void {
    const k = Math.max(0, rotor - 0.45) * 1.8 * Math.max(0, 1 - up / WASH) * a
    if (k <= 0.02 || ground < 0 || ground > GROUND_Y + 60) return
    ctx.fillStyle = color
    for (let i = 0; i < DUST; i++) {
      const speed = 0.55 + hash(i, 3, 8) * 0.6
      const u = (time * speed + hash(i, 1, 8)) % 1
      const dir = i % 2 === 0 ? 1 : -1
      const d = 26 + u * (120 + hash(i, 2, 8) * 90)
      const y = ground - 1 - Math.sin(u * 2.6) * (4 + hash(i, 4, 8) * 13)
      const s = u > 0.5 ? 3 : 2
      ctx.globalAlpha = Math.min(1, k) * (1 - u) * 0.55
      ctx.fillRect(Math.round(x + dir * d), Math.round(y), s + 1, s - 1)
      ctx.fillRect(Math.round(x + dir * d) + 1, Math.round(y) - 1, s - 1, 1)
    }
    ctx.globalAlpha = 1
  }
}
