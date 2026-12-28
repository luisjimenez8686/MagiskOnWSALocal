/**
 * (L5·64) El paseo de una mascota que se ha quedado en casa: va y viene entre dos puntos y se para un rato en cada uno.
 * Sale del reloj, sin guardar nada, así que se ve igual desde donde se mire. Lógica pura.
 */
export interface Stroll {
  /** Extremos del paseo (px), a qué paso va (px/s) y lo que descansa en cada punta (s). */
  readonly a: number
  readonly b: number
  readonly speed: number
  readonly rest: number
  /** Desfase (s), para que no vayan todas a la vez. */
  readonly phase: number
}

export interface StrollPose {
  x: number
  dir: 1 | -1
  moving: boolean
  /** s que lleva parada, o andando desde la última parada. */
  t: number
  /** Parte del camino de `a` a `b` (0–1). */
  k: number
}

export const newStrollPose = (): StrollPose => ({ x: 0, dir: 1, moving: false, t: 0, k: 0 })

export function strollAt(s: Stroll, time: number, out: StrollPose): StrollPose {
  const leg = Math.abs(s.b - s.a) / Math.max(0.1, s.speed)
  const lap = 2 * (leg + s.rest)
  let u = (time + s.phase) % lap
  if (u < 0) u += lap
  const back = u >= lap / 2
  if (back) u -= lap / 2
  const from = back ? s.b : s.a
  const to = back ? s.a : s.b
  out.moving = u >= s.rest && leg > 0
  // Parada, sigue mirando hacia donde venía; se da la vuelta al echar a andar.
  const ahead: 1 | -1 = to >= from ? 1 : -1
  out.dir = out.moving ? ahead : ahead === 1 ? -1 : 1
  out.t = out.moving ? u - s.rest : u
  const go = out.moving ? (u - s.rest) / leg : 0
  out.k = back ? 1 - go : go
  out.x = from + (to - from) * go
  return out
}
