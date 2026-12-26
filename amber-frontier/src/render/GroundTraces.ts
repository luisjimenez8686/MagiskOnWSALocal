import { GROUND_Y, laneY } from '../game/config'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import type { CrewMember } from '../game/world/CrewStage'
import type { TerrainSpot } from '../game/world/TerrainSystem'

/**
 * (L3·45) Huellas en la nieve y la arena, y ondas en los charcos al pisarlos.
 * Pools circulares de tamaño fijo en arrays tipados: nada se asigna al dibujar y el coste tiene techo.
 */
const PRINTS = 320
const RIPPLES = 12
/** Distancia entre pisadas de una persona (px) y entre marcas del neumático. */
const STRIDE = 13
const TREAD = 6
/** Vida de una huella (s): se va rellenando de nieve o arena. */
const PRINT_LIFE = 16
const RIPPLE_LIFE = 0.9
/** Semiancho útil del charco (coincide con TerrainRenderer.puddle). */
const PUDDLE_R = 21
const MAX_SLOTS = SPECIALIST_IDS.length

export type TraceGround = 'snow' | 'sand' | 'none'

const INK: Readonly<Record<Exclude<TraceGround, 'none'>, { hole: string; rim: string }>> = {
  snow: { hole: '#93a8c8', rim: '#ffffff' },
  sand: { hole: '#a98452', rim: '#f8e6b8' },
}

export class GroundTraces {
  /** Posición en el mundo (distancia recorrida + x de pantalla), nacimiento, y y tipo (0 bota, 1 neumático). */
  private readonly px = new Float64Array(PRINTS)
  private readonly born = new Float64Array(PRINTS).fill(-1e9)
  private readonly py = new Uint8Array(PRINTS)
  private readonly tyre = new Uint8Array(PRINTS)
  private next = 0
  private readonly rx = new Float64Array(RIPPLES)
  private readonly rborn = new Float64Array(RIPPLES).fill(-1e9)
  private nextRipple = 0
  private readonly steps = new Float64Array(MAX_SLOTS)
  private treads = 0
  private lastDistance = -1
  private ground: TraceGround = 'none'

  private reset(): void {
    this.born.fill(-1e9)
    this.rborn.fill(-1e9)
    this.treads = -1
    this.steps.fill(-1)
  }

  private print(worldX: number, y: number, tyre: 0 | 1, time: number): void {
    // En la nieve se camina en fila pisando la huella del de delante: se renueva en vez de amontonar otra.
    for (let i = 0; i < PRINTS; i++) {
      if (this.px[i] === worldX && this.tyre[i] === tyre && time - (this.born[i] ?? -1e9) < PRINT_LIFE) {
        this.born[i] = time
        return
      }
    }
    this.px[this.next] = worldX
    this.py[this.next] = y
    this.tyre[this.next] = tyre
    this.born[this.next] = time
    this.next = (this.next + 1) % PRINTS
  }

  /**
   * Avanza con la marcha. `crew`: dónde está y cuánto ha andado cada persona; `wheelX`: rueda trasera (NaN sin vehículo).
   * Un cambio de bioma o un salto de distancia borra el rastro.
   */
  step(distance: number, time: number, ground: TraceGround, crew: readonly CrewMember[], wheelX: number, spots: readonly TerrainSpot[]): void {
    const moved = distance - this.lastDistance
    if (ground !== this.ground || this.lastDistance < 0 || Math.abs(moved) > 60) {
      this.ground = ground
      this.lastDistance = distance
      this.reset()
      return
    }
    this.lastDistance = distance
    // Se camina también con el suelo quieto: cada uno deja huella según lo que anda.
    for (let i = 0; i < crew.length && i < MAX_SLOTS; i++) {
      const m = crew[i]
      if (!m) continue
      const k = Math.floor((m.walked + i * 5) / STRIDE)
      if (k === this.steps[i]) continue
      const first = this.steps[i] === -1
      this.steps[i] = k
      if (first) continue
      const x = m.x + (k % 2 === 0 ? 3 : -2)
      if (ground !== 'none') {
        const cell = Math.round((distance + x) / STRIDE)
        this.print(cell * STRIDE, Math.round(laneY(m.z)) + (cell % 2 === 0 ? 1 : -1), 0, time)
      }
      this.splash(x, distance, time, spots)
    }
    if (Number.isNaN(wheelX)) return
    // Las rodadas, por lo que avanza la rueda: el vehículo también va y viene por su cuenta.
    const tr = Math.floor((distance + wheelX) / TREAD)
    if (tr !== this.treads) {
      const first = this.treads === -1
      this.treads = tr
      if (first) return
      if (ground !== 'none') this.print(Math.round((distance + wheelX) / TREAD) * TREAD, 7, 1, time)
      if (tr % 3 === 0) this.splash(wheelX, distance, time, spots)
    }
  }

  private splash(x: number, distance: number, time: number, spots: readonly TerrainSpot[]): void {
    for (const s of spots) {
      if (!s.active || s.kind !== 'puddle' || Math.abs(s.x - x) > PUDDLE_R - 3) continue
      this.rx[this.nextRipple] = distance + x
      this.rborn[this.nextRipple] = time
      this.nextRipple = (this.nextRipple + 1) % RIPPLES
      return
    }
  }

  draw(ctx: CanvasRenderingContext2D, distance: number, time: number, left: number, right: number, spots: readonly TerrainSpot[]): void {
    if (this.ground !== 'none') {
      const ink = INK[this.ground]
      // Dos pasadas (sombra y borde iluminado) para no alternar el color en cada huella.
      for (let pass = 0; pass < 2; pass++) {
        ctx.fillStyle = pass === 0 ? ink.hole : ink.rim
        for (let i = 0; i < PRINTS; i++) {
          const age = time - (this.born[i] ?? -1e9)
          if (age < 0 || age > PRINT_LIFE) continue
          const x = Math.round((this.px[i] ?? 0) - distance)
          if (x < left - 6 || x > right) continue
          const fresh = 1 - age / PRINT_LIFE
          ctx.globalAlpha = fresh > 0.75 ? 0.85 : fresh > 0.5 ? 0.65 : fresh > 0.25 ? 0.42 : 0.2
          const y = GROUND_Y + (this.py[i] ?? 0)
          if (this.tyre[i] === 1) {
            if (pass === 0) {
              ctx.fillRect(x, y, 3, 1)
              ctx.fillRect(x + 1, y + 1, 3, 1)
            } else ctx.fillRect(x, y + 2, 4, 1)
          } else if (pass === 0) {
            ctx.fillRect(x, y, 4, 2)
            ctx.fillRect(x - 2, y, 1, 2)
          } else ctx.fillRect(x - 2, y + 2, 6, 1)
        }
      }
    }
    ctx.fillStyle = '#f0f9ff'
    for (let i = 0; i < RIPPLES; i++) {
      const k = (time - (this.rborn[i] ?? -1e9)) / RIPPLE_LIFE
      if (k < 0 || k > 1) continue
      const x = Math.round((this.rx[i] ?? 0) - distance)
      let c = NaN
      for (const s of spots) if (s.active && s.kind === 'puddle' && Math.abs(s.x - x) <= PUDDLE_R + 2) c = Math.round(s.x)
      if (Number.isNaN(c)) continue
      ctx.globalAlpha = (1 - k) * 0.9
      const r = 3 + Math.round(k * 12)
      const h = Math.max(1, Math.round(r / 5))
      // Arco elíptico de píxeles, recortado al borde del charco.
      for (let q = -r; q <= r; q++) {
        if (Math.abs(x + q - c) > PUDDLE_R) continue
        const dy = Math.round(h * Math.sqrt(1 - (q / r) * (q / r)))
        ctx.fillRect(x + q, GROUND_Y + 6 - Math.min(2, dy), 1, 1)
        ctx.fillRect(x + q, GROUND_Y + 6 + Math.min(2, dy), 1, 1)
      }
      // Dos gotas que saltan con la pisada.
      if (k < 0.5) {
        const j = Math.round(Math.sin(k * 2 * Math.PI) * 7)
        ctx.fillRect(x - 3 - Math.round(k * 10), GROUND_Y + 3 - j, 1, 2)
        ctx.fillRect(x + 3 + Math.round(k * 10), GROUND_Y + 4 - j, 1, 1)
      }
    }
    ctx.globalAlpha = 1
  }
}
