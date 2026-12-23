import type { AttackStyle } from '../../../game/speciesCatalog'
import type { AnimRow } from '../sheet'
import { REST, type Pose } from './rig'

/**
 * (L4·41) Posturas de ataque de cada plano corporal: dos de preparación (el aviso: se agazapa, piafa, alza la
 * cola…) y cuatro de golpe (salida, alcance, impacto y recogida). Se hornean en una hoja aparte la primera vez
 * que la especie entra en combate.
 */
export const STRIKE_ROWS: readonly AnimRow[] = [
  { name: 'wind', count: 2 },
  { name: 'strike', count: 4 },
]

type P = Partial<Pose>
interface Moves { readonly wind: readonly [P, P]; readonly strike: readonly [P, P, P, P] }

const BITE: Moves = {
  wind: [{ lean: 6, headUp: 12, jaw: 0.35, crouch: 0.5, whip: -0.15 }, { lean: 9, headUp: 18, jaw: 0.55, crouch: 0.8, whip: -0.25, sway: 0.5 }],
  strike: [
    { phase: 0.12, lean: -8, reach: 0.75, aim: 6, jaw: 1, whip: 0.35 },
    { phase: 0.3, lean: -13, reach: 1, aim: 4, jaw: 1, whip: 0.55, crouch: 0.2 },
    { phase: 0.42, lean: -14, reach: 1, aim: -14, jaw: 0.06, whip: 0.4, crouch: 0.35 },
    { lean: -3, reach: 0.35, aim: -4, jaw: 0.3, whip: 0.1, crouch: 0.2 },
  ],
}

const MOVES: Readonly<Record<AttackStyle, Moves>> = {
  bite: BITE,
  snap: BITE,
  // Salto de rapaz: se agazapa y cae con las garras por delante.
  leap: {
    wind: [{ lean: -6, crouch: 1, headUp: 6, jaw: 0.25, whip: 0.2, claw: 0.2 }, { lean: -9, crouch: 1.5, headUp: 10, jaw: 0.4, whip: 0.35, claw: 0.4 }],
    strike: [
      { lean: 14, kick: 0.45, claw: 0.7, jaw: 0.7, whip: -0.2 },
      { lean: 26, kick: 1, claw: 1, jaw: 1, whip: -0.35 },
      { lean: 17, kick: 0.9, claw: 0.7, jaw: 0.9, whip: -0.15 },
      { lean: -4, crouch: 1.2, claw: 0.1, jaw: 0.3, whip: 0.25 },
    ],
  },
  // Pisotón: se alza sobre las patas traseras y cae con todo el peso.
  stomp: {
    wind: [{ lean: 13, headUp: 8, jaw: 0.25 }, { lean: 19, headUp: 12, jaw: 0.45, whip: -0.1 }],
    strike: [
      { lean: 27, headUp: 14, jaw: 0.8, whip: -0.15 },
      { lean: 12, headUp: 4, jaw: 0.6 },
      { lean: -7, crouch: 0.7, reach: 0.35, aim: -16, jaw: 0.35, whip: 0.3 },
      { lean: -2, crouch: 0.3, jaw: 0.1, whip: 0.1 },
    ],
  },
  // Cabezazo: baja la cúpula y embiste.
  butt: {
    wind: [{ phase: 0.62, lean: 3, reach: 0.7, aim: -40, crouch: 0.4 }, { phase: 0.78, lean: 5, reach: 0.8, aim: -44, crouch: 0.5, whip: 0.1 }],
    strike: [
      { phase: 0.1, lean: -6, reach: 1, aim: -50, whip: 0.3 },
      { phase: 0.35, lean: -9, reach: 1, aim: -54, whip: 0.45 },
      { phase: 0.5, lean: -8, reach: 1, aim: -46, crouch: 0.3, whip: 0.35 },
      { lean: 5, reach: 0.25, aim: -12, headUp: 6, whip: 0 },
    ],
  },
  // Zarpazo de guadañas.
  claw: {
    wind: [{ lean: 10, headUp: 8, jaw: 0.35, claw: 0.6 }, { lean: 13, headUp: 11, jaw: 0.5, claw: 0.9 }],
    strike: [
      { lean: 9, claw: 1.1, jaw: 0.9, phase: 0.12 },
      { lean: -3, claw: 0.8, jaw: 1, phase: 0.3 },
      { lean: -9, claw: 0.05, jaw: 0.3, crouch: 0.3 },
      { lean: -2, claw: 0, jaw: 0.1 },
    ],
  },
  // Patada de corredor.
  kick: {
    wind: [{ lean: 6, crouch: 0.6, headUp: 6, jaw: 0.2 }, { lean: 9, crouch: 0.9, headUp: 9, jaw: 0.3, whip: 0.1 }],
    strike: [
      { lean: 12, kick: 0.5, jaw: 0.5, claw: 0.3 },
      { lean: 16, kick: 1, jaw: 0.7, claw: 0.4, whip: -0.1 },
      { lean: 11, kick: 0.85, jaw: 0.5, claw: 0.2 },
      { lean: 0, crouch: 0.6, jaw: 0.1 },
    ],
  },
  // Embestida: piafa con la mano, baja los cuernos, carga y los levanta al llegar.
  charge: {
    wind: [{ phase: 0.86, reach: 0.9, aim: -34, lean: -2, crouch: 0.3, sway: 0.6 }, { phase: 1.04, reach: 1, aim: -38, lean: -4, crouch: 0.5, sway: -0.6 }],
    strike: [
      { phase: 0.1, reach: 1, aim: -36, lean: -4, whip: 0.2 },
      { phase: 0.45, reach: 1, aim: -34, lean: -4, whip: 0.3 },
      { phase: 0.7, reach: 1, aim: 10, lean: 5, jaw: 0.5, whip: 0.15 },
      { reach: 0.4, aim: -18, crouch: 0.2 },
    ],
  },
  // Coletazo: se ha dado la vuelta, así que la cola barre del aire al suelo.
  tail: {
    wind: [{ whip: 0.55, headUp: 6, crouch: 0.2 }, { whip: 0.85, headUp: 10, crouch: 0.4, jaw: 0.2 }],
    strike: [
      { whip: 0.4, headUp: 6, jaw: 0.4 },
      { whip: -0.06, headUp: 0, jaw: 0.5, crouch: 0.2 },
      { whip: -0.45, headUp: -4, jaw: 0.3, crouch: 0.45 },
      { whip: -0.12, headUp: 0, crouch: 0.1 },
    ],
  },
  // Zambullida rasante: se alza, pliega las alas, roza el suelo con las garras y remonta.
  dive: {
    wind: [{ wing: 0.95, lean: 14, headUp: 6, jaw: 0.3 }, { wing: 0.45, lean: 18, headUp: 10, jaw: 0.5 }],
    strike: [
      { wing: 0.82, lean: -38, reach: 0.9, aim: 12, jaw: 0.2 },
      { wing: 0.5, lean: -20, reach: 0.9, aim: 8, jaw: 0.6, claw: 0.4 },
      { wing: 0.16, lean: -2, reach: 0.6, aim: -8, jaw: 1, claw: 1 },
      { wing: -0.28, lean: 13, headUp: 4, jaw: 0.2, claw: 0.3 },
    ],
  },
  // Mordida de nadador: se encoge en S y sale disparado.
  wave: {
    wind: [{ phase: 0.1, crouch: 0.9, lean: 7, jaw: 0.35 }, { phase: 0.3, crouch: 1.2, lean: 9, jaw: 0.55 }],
    strike: [
      { phase: 0.55, lean: -3, reach: 0.8, jaw: 0.95 },
      { phase: 0.7, lean: -6, reach: 1, jaw: 1 },
      { phase: 0.9, lean: -4, reach: 1, aim: -8, jaw: 0.04 },
      { phase: 0.15, lean: 2, reach: 0.3, jaw: 0.25 },
    ],
  },
}

export function strikePose(style: AttackStyle, row: string, i: number): Pose {
  const m = MOVES[style]
  return { ...REST, ...(row === 'wind' ? m.wind[i & 1] : m.strike[i & 3]) }
}
