import { ISLAND, SIDE_FORK } from './config'

/**
 * (L5·28) Los desvíos del camino: entre dos estaciones, el equipo puede arrimarse a una veta de ámbar (ADN) o subir a un mirador
 * (fondos y fotos). Se elige con un clic; si nadie dice nada en unos segundos, manda la costumbre del equipo. Lógica pura: aquí
 * solo se lleva la cuenta; quien manda al equipo y paga es `GameWorld`.
 */
export type ForkPick = 'vein' | 'lookout'
/** Lo que se hace si nadie elige: turnarse, siempre uno de los dos o seguir de largo. */
export type ForkPref = 'turns' | ForkPick | 'pass'
export const FORK_PICKS: readonly ForkPick[] = ['vein', 'lookout']
export const FORK_PREFS: readonly ForkPref[] = ['turns', 'vein', 'lookout', 'pass']

export function isForkPref(v: unknown): v is ForkPref {
  return FORK_PREFS.some((p) => p === v)
}
export function isForkPick(v: unknown): v is ForkPick {
  return v === 'vein' || v === 'lookout'
}

/** Lo que elige el equipo por su cuenta: por turnos, lo que no hizo la última vez. */
export function forkPlan(pref: ForkPref, last: ForkPick | null): ForkPick | null {
  if (pref === 'pass') return null
  return pref === 'turns' ? (last === 'vein' ? 'lookout' : 'vein') : pref
}

/** El desvío que hay por delante y lo que ya se ha hecho en esta vuelta a la isla. Un solo objeto por partida. */
export class SideFork {
  /** Hay que elegir: quedan `left` s. */
  on = false
  left = 0
  /** Región (contada sin parar) del desvío que se ofrece, y la última por la que ya se ha preguntado. */
  region = -1
  asked = -1
  /** Última región en la que se hizo cada cosa, por cada región de la isla: a la vuelta siguiente, otra vez como nuevas. */
  private readonly done: Readonly<Record<ForkPick, number[]>> = { vein: blank(), lookout: blank() }

  /** Otra isla: aquí no se ha hecho nada. */
  reset(): void {
    this.on = false
    this.left = 0
    this.region = this.asked = -1
    this.done.vein.fill(-1)
    this.done.lookout.fill(-1)
  }

  open(region: number): void {
    this.on = true
    this.left = SIDE_FORK.seconds
    this.region = this.asked = region
  }

  close(): void {
    this.on = false
    this.left = 0
  }

  /** Avanza la espera; true cuando se acaba. */
  tick(dt: number): boolean {
    if (!this.on) return false
    this.left -= dt
    return this.left <= 0
  }

  spent(pick: ForkPick, region: number): boolean {
    return this.done[pick][ring(region)] === region
  }

  spend(pick: ForkPick, region: number): void {
    this.done[pick][ring(region)] = region
  }
}

const blank = (): number[] => new Array<number>(ISLAND.regions).fill(-1)
const ring = (n: number): number => ((n % ISLAND.regions) + ISLAND.regions) % ISLAND.regions
