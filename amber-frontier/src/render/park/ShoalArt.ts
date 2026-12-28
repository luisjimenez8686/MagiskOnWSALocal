import type { DayPhase } from '../../game/world/DayNightSystem'
import type { ParkWalker } from '../../game/ParkSystem'
import { SHOAL_KINDS, Shoals } from '../../game/park/Shoals'
import type { SpeciesId } from '../../game/speciesCatalog'
import { ball } from '../art/build'
import { Painter, ramp, rgb, tone } from '../art/Painter'
import { gradePhase } from '../backgrounds/biomeKit'

/** Celda de cada pez: ancho, alto y fotogramas de la cola (o de los tentáculos). */
const CW = 16
const CH = 14
const BEATS = 4
const PALETTES = 3

const SILVER = [ramp('#a9d4e8', 1, '#3a5a86', '#ffffff'), ramp('#bcd8c8', 1, '#3f6a72', '#ffffff'), ramp('#c9c4ea', 1, '#544a8c', '#ffffff')] as const
const REEF = [ramp('#ffb43c', 1, '#8a3a2a', '#fff2b0'), ramp('#ff7f6a', 1, '#7a2444', '#ffe0c8'), ramp('#6fd0ff', 1, '#24508c', '#e8fbff')] as const
const BAND = [rgb('#fff6d8'), rgb('#ffe9b8'), rgb('#ffd84a')] as const
const SHELL = [ramp('#d99a62', 1, '#5a2a34', '#ffe6bc'), ramp('#c9849a', 1, '#532848', '#ffdfe6'), ramp('#a8b878', 1, '#3c4a3c', '#f2f6c8')] as const
const FLESH = ramp('#f2c6a4', 1, '#8a4a52', '#fff0dc')
const DEEP = ramp('#4c5a92', 1, '#161a40', '#a8c0f0')
const LAMP = rgb('#8ff6ff')

/** Láminas de los cuatro tipos, tres colores y cuatro fotogramas, mirando a la derecha. */
function shoalSheet(phase: DayPhase): HTMLCanvasElement {
  const p = new Painter(CW * BEATS, CH * SHOAL_KINDS.length * PALETTES)
  const glow = new Painter(CW * BEATS, CH * SHOAL_KINDS.length * PALETTES)
  for (let c = 0; c < PALETTES; c++) for (let b = 0; b < BEATS; b++) {
    const x = b * CW + 7
    const flick = [-1, 0, 1, 0][b] ?? 0
    const row = (k: number): number => (k * PALETTES + c) * CH + 6
    // Pececillo plateado: fuso de 9 px, lomo oscuro y panza que brilla.
    let y = row(0)
    const s = SILVER[c] ?? SILVER[0]
    p.begin()
    p.area(x - 4, y - 2, x + 6, y + 3, (i, j) => {
      const u = (i - x - 0.5) / 4.6
      const v = (j - y) / (2.1 * Math.sqrt(Math.max(0.05, 1 - u * u * (u < 0 ? 1.1 : 0.8))))
      if (Math.abs(u) > 1 || Math.abs(v) > 1) return null
      return tone(s, v < -0.3 ? -0.5 : v < 0.45 ? 0.95 : 0.4)
    })
    p.end({ ink: 0.42, shadow: 0 })
    p.put(x + 4, y - 1, [22, 26, 44])
    p.put(x - 4, y + (flick > 0 ? 1 : 0), tone(s, 0.1))
    p.put(x - 5, y - 1 + flick, tone(s, -0.1))
    p.put(x - 5, y + 1 + flick, tone(s, -0.1))
    // Pez de arrecife: alto, con dos bandas.
    y = row(1)
    const r = REEF[c] ?? REEF[0]
    p.begin()
    ball(p, x + 0.5, y, 3.8, 2.8, r)
    p.end({ ink: 0.5, shadow: 0 })
    for (const q of [-1, 2]) for (let j = -2; j <= 2; j++) if (p.has(x + q, y + j)) p.put(x + q, y + j, BAND[c] ?? BAND[0])
    p.put(x + 3, y - 1, [22, 22, 40])
    p.put(x, y - 3, tone(r, 0.3))
    p.put(x - 1, y + 3, tone(r, 0))
    for (const j of [-1, 0, 1]) p.put(x - 4 + (j === 0 ? 1 : 0), y + j + (j === 0 ? 0 : flick), tone(r, 0.2))
    // Amonita: concha enrollada con costillas; el ojo y los tentáculos asoman por delante.
    y = row(2)
    const h = SHELL[c] ?? SHELL[0]
    p.begin()
    p.area(x - 6, y - 5, x + 5, y + 6, (i, j) => {
      const u = i - x + 0.5
      const v = j - y
      const d = Math.hypot(u, v)
      if (d > 5.2) return null
      return tone(h, 0.62 - v * 0.13 + (d > 3 && Math.floor((Math.atan2(v, u) + 7) * 2.6) % 2 ? -0.35 : 0))
    })
    p.end({ ink: 0.6, shadow: 0 })
    // El surco de la espiral, de la boca al ombligo.
    for (let a = 0; a < 9.6; a += 0.16) {
      const d = 0.7 + a * 0.38
      p.put(Math.round(x - 0.5 + Math.cos(a + 0.9) * d), Math.round(y + Math.sin(a + 0.9) * d), tone(h, -1.1))
    }
    p.put(x - 1, y, tone(h, 1))
    p.rect(x + 4, y, 2, 4, tone(FLESH, 0.55))
    p.put(x + 5, y, [28, 22, 40])
    for (const [j, d] of [[1, 1], [2, 0], [3, 1]] as const) p.rect(x + 6, y + j, 1 + ((b + d) % 2), 1, tone(FLESH, j === 2 ? 0.5 : 0.1))
    // Pez linterna: oscuro, con puntos de luz.
    y = row(3)
    for (let i = -3; i <= 3; i++) {
      p.put(x + i, y - 1, tone(DEEP, -0.2))
      p.put(x + i, y, tone(DEEP, 0.5))
      if (i > -2) p.put(x + i, y + 1, tone(DEEP, 0))
    }
    p.put(x + 3, y - 1, [235, 250, 255])
    p.put(x - 4, y + flick, tone(DEEP, 0.2))
    p.put(x - 5, y - 1 + flick, tone(DEEP, 0))
    p.put(x - 5, y + 1 + flick, tone(DEEP, 0))
    for (const i of [-1, 1, 3]) glow.put(x + i, y + 1, LAMP)
    glow.put(x + 4, y - 3 + (b % 2), LAMP)
    glow.put(x + 3, y - 2, LAMP, 0.5)
  }
  gradePhase(p, phase, 0.62)
  p.over(glow)
  return p.canvas()
}

/** Bancos de todas las lagunas a la vista. Solo copias de imagen por fotograma. */
export class ShoalArt {
  private readonly tanks = new Map<SpeciesId, Shoals>()
  private readonly sheets: Partial<Record<DayPhase, HTMLCanvasElement>> = {}

  /** Pinta los de detrás (1) o los de delante (2) de los animales; el cálculo se hace una vez, con los de detrás. */
  draw(ctx: CanvasRenderingContext2D, id: SpeciesId, left: number, w: number, layer: 1 | 2, phase: DayPhase, time: number, walkers: readonly ParkWalker[]): void {
    let s = this.tanks.get(id)
    if (!s) this.tanks.set(id, s = new Shoals(id))
    if (layer === 1) s.update(left, w, time, walkers)
    const sheet = (this.sheets[phase] ??= shoalSheet(phase))
    for (let i = 0; i < s.count; i++) {
      if (s.layer[i] !== layer) continue
      const kind = s.kind[i] ?? 0
      const f = s.face[i] ?? 1
      // Al dar la vuelta pasan de canto.
      const cw = Math.max(3, Math.round(CW * Math.abs(f)))
      const beat = kind === 2 ? Math.floor(time * 1.6 + i) % BEATS : Math.floor(time * (5 + (i % 3)) + i) % BEATS
      const sy = (kind * PALETTES + (i % 5 === 4 ? 1 : 0) + (kind === 1 || kind === 2 ? i % 2 : 0)) * CH
      const x = Math.round(left + (s.x[i] ?? 0) - cw / 2)
      const y = Math.round((s.y[i] ?? 0) - CH / 2)
      if (f >= 0) ctx.drawImage(sheet, beat * CW, sy, CW, CH, x, y, cw, CH)
      else {
        ctx.save()
        ctx.translate(x + cw, y)
        ctx.scale(-1, 1)
        ctx.drawImage(sheet, beat * CW, sy, CW, CH, 0, 0, cw, CH)
        ctx.restore()
      }
    }
  }
}
