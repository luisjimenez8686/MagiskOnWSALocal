import { CREW_STAGE as CS } from '../config'
import type { CrewMember, CrewMove } from './CrewStage'

/** Movimiento común de quienes trabajan por su cuenta fuera de la expedición: en la mina y en los pilares del cielo. */

/** Hacia dónde va alguien y a qué lado se queda mirando. */
export interface Stride {
  readonly m: CrewMember
  toX: number
  toZ: number
  look: 1 | -1
  arrived: boolean
}

/** Cambia de animación (desde el principio). */
export function act(m: CrewMember, move: CrewMove): void {
  if (m.move === move) return
  m.move = move
  m.clock = 0
}

/** Empieza a darse la vuelta. */
export function turn(m: CrewMember, dir: 1 | -1): void {
  if (m.face === dir) return
  m.face = dir
  m.spin = CS.turn - m.spin
}

/** Un paso hacia su sitio. Devuelve true cuando está en él y mirando a donde toca. */
export function stride(h: Stride, dt: number): boolean {
  const m = h.m
  const dx = h.toX - m.x
  const far = Math.abs(dx)
  // Se cruzan por carriles distintos: hacia el este por detrás, hacia el oeste por delante.
  const lane = far > 46 ? (dx > 0 ? CS.back + 1 : CS.front + 1) : h.toZ
  m.z += Math.max(-CS.depthSpeed * dt, Math.min(CS.depthSpeed * dt, lane - m.z))
  if (h.arrived || far < 1.5) {
    h.arrived = true
    m.speed = 0
    if (m.face !== h.look) turn(m, h.look)
    if (m.spin > 0) {
      act(m, 'idle')
      return false
    }
    return true
  }
  const dir = dx > 0 ? 1 : -1
  if (m.face !== dir && far > 11) turn(m, dir)
  if (m.spin > 0) {
    m.speed = 0
    act(m, 'idle')
    return false
  }
  const top = far > 520 ? CS.hike : far > 170 ? CS.stride : CS.walk
  const v = Math.min(top, Math.abs(m.speed) + CS.accel * dt, Math.sqrt(2 * CS.brake * far) + 3)
  m.speed = dir * v
  const step = Math.min(far, v * dt)
  m.x += dir * step
  m.walked += step * (dir === m.face ? 1 : -1)
  act(m, v > CS.hikeOn ? 'hike' : 'walk')
  return false
}

/** Del más lejano al más cercano, para dibujarlos. */
export function byDepth(d: CrewMember[]): void {
  for (let i = 1; i < d.length; i++) {
    const a = d[i]
    if (!a) continue
    let j = i - 1
    for (; j >= 0 && (d[j]?.z ?? 0) > a.z; j--) d[j + 1] = d[j] as CrewMember
    d[j + 1] = a
  }
}
