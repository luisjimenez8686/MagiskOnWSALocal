import type { Particle } from '../game/graphics/ParticleSystem'

/** Un trazo: x, y, ancho y alto, en px de escena. */
type Dab = readonly [number, number, number, number]
interface Flake { readonly body: readonly Dab[]; readonly light: Dab; readonly shade: Dab }

/**
 * Las cuatro caras de un pétalo de magnolia que baja dando vueltas (11 cm: 4 px): tendido, ladeado, de canto y ladeado hacia el otro
 * lado. Posado en el suelo se queda tendido.
 */
const PETAL: readonly [Flake, Flake, Flake, Flake] = [
  { body: [[1, 0, 3, 1], [0, 1, 4, 1], [1, 2, 2, 1]], light: [1, 0, 2, 1], shade: [1, 2, 2, 1] },
  { body: [[0, 0, 2, 1], [0, 1, 3, 1], [1, 2, 2, 1]], light: [0, 0, 1, 1], shade: [2, 2, 1, 1] },
  { body: [[1, 0, 1, 3], [2, 1, 1, 1]], light: [1, 0, 1, 1], shade: [1, 2, 1, 1] },
  { body: [[1, 0, 2, 1], [0, 1, 3, 1], [0, 2, 2, 1]], light: [2, 0, 1, 1], shade: [0, 2, 1, 1] },
]
/** Una gota de resina ya endurecida, con su brillo dentro. */
const AMBER: Flake = { body: [[1, 0, 1, 1], [0, 1, 3, 2], [1, 3, 1, 1]], light: [0, 1, 1, 1], shade: [1, 3, 1, 1] }

/** Giros por segundo de un pétalo que cae (en cuartos de vuelta). */
const TURNS = 3.2
/** Tramo final de la vida en que se desvanece, y s que tarda en aparecer. */
const FADE = { out: 0.22, in: 0.25 } as const

/** (L5·87) Un pétalo o una gota de ámbar en `x` (px de escena). */
export function drawFlake(ctx: CanvasRenderingContext2D, p: Particle, x: number): void {
  const y = p.y | 0
  const alpha = Math.min(1, p.age / FADE.in, (1 - p.age / p.life) / FADE.out)
  if (alpha <= 0) return
  const turn = p.sway > 0 ? ((p.age * TURNS + p.life * 7) | 0) & 3 : 0
  const f = p.look === 'amber' ? AMBER : (PETAL[turn] ?? PETAL[0])
  ctx.globalAlpha = alpha
  ctx.fillStyle = p.color
  for (const d of f.body) ctx.fillRect(x + d[0], y + d[1], d[2], d[3])
  ctx.fillStyle = 'rgba(74, 24, 40, 0.42)'
  ctx.fillRect(x + f.shade[0], y + f.shade[1], f.shade[2], f.shade[3])
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.fillRect(x + f.light[0], y + f.light[1], f.light[2], f.light[3])
  // El ámbar destella un instante al girar hacia la luz.
  if (p.look === 'amber' && turn === 1) {
    ctx.fillRect(x - 1, y + 1, 1, 1)
    ctx.fillRect(x, y, 1, 1)
  }
}
