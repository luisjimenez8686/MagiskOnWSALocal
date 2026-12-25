import { GAME_HEIGHT } from '../../game/config'
import type { DayPhase } from '../../game/world/DayNightSystem'
import { gradePhase } from '../backgrounds/biomeKit'
import { motion } from '../Motion'
import { Painter, ramp, rgb, tone, type Ramp } from '../art/Painter'
import { hash } from '../sprites/dino/Raster'
import type { PlotBuilder } from './PlotArt'

/**
 * (L5·2) Jardinería Aérea: orquídeas y brotes colgantes traídos de los pilares del Cielo. Cestas de fibra prendidas del
 * borde del recinto, con la flor arriba y los brotes cayendo, que el viento mece.
 */
const MOSS = ramp('#6f8f3e')
const FIBRE = ramp('#a9824e', 1, '#3a2440', '#ffe8b8')
const SHOOT = ramp('#6fc05a', 1, '#174a4a', '#eaffb8')
const SHOOT_B = ramp('#9ad06a', 1, '#24583a', '#fbffd0')
const PETALS: readonly Ramp[] = [ramp('#e88af0', 1, '#5a1f7a', '#fff0ff'), ramp('#f6f0ff', 0.8, '#8a6ab0', '#ffffff'), ramp('#ff9ac0', 1, '#7a1f56', '#fff0f6'), ramp('#b98aff', 1, '#3a1f86', '#f4eaff')]
const LIP = rgb('#ffcf4a')

/**
 * Cuelga cestas entre `x0` y `x1`, a la altura `y` (el borde del muro, de la red o de la pasarela), cada `step` píxeles.
 * `drop` = cuánto pueden caer los brotes.
 */
export function aerialGarden(out: PlotBuilder, w: number, x0: number, x1: number, y: number, seed: number, phase: DayPhase, o: { step?: number; drop?: number } = {}): void {
  const drop = o.drop ?? 19
  const n = Math.max(2, Math.round((x1 - x0) / (o.step ?? 58)))
  const vines = new Painter(w, GAME_HEIGHT)
  const pots = new Painter(w, GAME_HEIGHT)
  for (let i = 0; i < n; i++) {
    const x = Math.round(x0 + ((i + 0.5) * (x1 - x0)) / n + (hash(i, seed, 71) - 0.5) * 16)
    basket(pots, vines, x, y, drop, seed + i * 7)
    if (i % 2 === 0) pots.life.push(motion('sparkle', x, y - 4, 14, 8, '#fff0ff', { s: seed + i * 3 }))
  }
  gradePhase(vines, phase)
  gradePhase(pots, phase)
  out.swing(vines, 1, y - 1, 1.6, seed + 1.7)
  out.still(pots, 1)
}

function basket(p: Painter, v: Painter, x: number, y: number, drop: number, s: number): void {
  // Brotes: cuerda de hojas alternas, más larga en el centro.
  for (let k = 0; k < 5; k++) {
    const dx = (k - 2) * 2.6
    const len = drop * (0.55 + hash(k, s, 3) * 0.45) * (k === 2 ? 1 : 0.85)
    const r = k % 2 ? SHOOT : SHOOT_B
    v.begin()
    for (let j = 0; j < len; j++) {
      const vx = x + dx + Math.sin(j * 0.32 + k + s) * 0.9 + dx * j * 0.02
      v.put(vx, y + 2 + j, tone(r, -0.35))
      if (j % 3 === 1) {
        const side = (j + k) % 2 ? 1 : -1
        v.put(vx + side, y + 2 + j, tone(r, 0.55))
        v.put(vx + side * 2, y + 3 + j, tone(r, 0.15))
      }
    }
    v.end({ ink: 0.4, shadow: 0 })
    // Capullo en la punta de algunos.
    if (k % 2 === 0) {
      const c = PETALS[(s + k) % PETALS.length]
      if (c) v.put(x + dx + Math.sin(len * 0.32 + k + s) * 0.9 + dx * len * 0.02, y + 2 + len, c[4])
    }
  }
  // Cesta trenzada con musgo.
  p.begin()
  p.area(x - 6, y - 2, x + 7, y + 4, (px, py) => {
    const u = (px - x) / 6.4
    const t = (py - y + 2) / 5
    if (Math.abs(u) > 1 - t * 0.38) return null
    return py < y ? tone(MOSS, 0.35 + (hash(px, py, s) - 0.5)) : tone(FIBRE, (px + py) % 2 ? 0.5 - u * 0.4 : -0.35 - u * 0.4)
  })
  p.end({ ink: 0.55, shadow: 0.25 })
  // Tres varas de orquídea, inclinadas hacia fuera, con dos flores cada una.
  for (const [k, lean, h] of [[0, -5, 8], [1, 0, 11], [2, 5, 9]] as const) {
    const c = PETALS[(s + k) % PETALS.length]
    if (!c) continue
    for (let j = 0; j <= h; j++) p.put(x + (lean * j * j) / (h * h), y - 2 - j, tone(SHOOT, 0.1))
    p.put(x + lean * 0.3 - 1, y - 4, tone(SHOOT, 0.5))
    p.put(x + lean * 0.3 + 1, y - 5, tone(SHOOT, 0.2))
    bloom(p, x + lean, y - 2 - h, c)
    bloom(p, x + lean * 0.62 + (k === 1 ? 3 : 0), y - 1 - Math.round(h * 0.55), c)
  }
}

/** Flor de cinco píxeles: tres sépalos, dos pétalos anchos y el labio amarillo. */
function bloom(p: Painter, x: number, y: number, r: Ramp): void {
  p.begin()
  for (const [dx, dy, l] of [[0, -2, 0.9], [-1, -1, 0.5], [0, -1, 0.7], [1, -1, 0.4], [-2, 0, 0.6], [-1, 0, 0.8], [1, 0, 0.3], [2, 0, 0], [-1, 1, 0.1], [1, 1, -0.3], [0, 1, 0.2]] as const) p.put(x + dx, y + dy, tone(r, l))
  p.put(x, y, LIP)
  p.end({ ink: 0.45, shadow: 0 })
}
