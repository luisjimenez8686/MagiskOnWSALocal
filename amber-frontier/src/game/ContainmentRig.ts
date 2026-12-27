import { CONTAINMENT_RIG as CR } from './config'
import { SPECIES, vocalFamily, type SpeciesId } from './speciesCatalog'

/**
 * (L5·24) Lo que el equipo trae para cada clase de fugado:
 *
 *   red aérea         voladores: cae sobre él, lo baja y lo sujeta, y los dardos entran mejor
 *   boya sónica       nadadores: su canto lo adormece y ataca más despacio
 *   barrera cinética  grandes terópodos: se alza cuando va a embestir, para el golpe y lo deja aturdido
 *   cebo de calma     los demás: se para a comer, y el equipo recupera el aliento
 *
 * (L5·25) Y con qué criterio se trabaja: el protocolo que se elige en el Parque.
 */
export type RigKind = 'net' | 'buoy' | 'barrier' | 'lure'
export const RIG_KINDS: readonly RigKind[] = ['net', 'buoy', 'barrier', 'lure']

export type ProtocolId = 'swift' | 'gentle' | 'study'
export const PROTOCOL_IDS: readonly ProtocolId[] = ['swift', 'gentle', 'study']
export const isProtocol = (v: unknown): v is ProtocolId => PROTOCOL_IDS.includes(v as ProtocolId)

export function rigOf(id: SpeciesId): RigKind {
  const d = SPECIES[id]
  if (d.diet === 'flyer') return 'net'
  if (d.diet === 'swimmer') return 'buoy'
  return d.diet === 'carnivore' && vocalFamily(id) === 'theropod' && (d.size === 'large' || d.size === 'huge') ? 'barrier' : 'lure'
}

/** Un solo objeto por emergencia, reciclado con `reset()`: avanzar y consultar no asigna memoria. */
export class ContainmentRig {
  kind: RigKind = 'lure'
  /** Desplegada: s que lleva y s que le quedan. */
  on = false
  t = 0
  left = 0
  /** Ya se ha usado alguna vez: su soporte sigue en pie hasta el final. */
  used = false
  /** No es la primera vez que sale. */
  again = false
  /** Recién recogida (s) y último golpe parado (s): para el dibujo. */
  folded = 99
  bounce = 99
  private cd = 0

  reset(id: SpeciesId): void {
    this.kind = rigOf(id)
    this.on = this.used = this.again = false
    this.t = this.left = 0
    this.folded = this.bounce = 99
    this.cd = CR.first[this.kind]
  }

  /** Avanza `dt` s. `ramming`: está avisando de una embestida. `busy`: avisa de un golpe, o ya está aturdido. True al desplegarse. */
  step(dt: number, ramming: boolean, busy: boolean): boolean {
    this.folded += dt
    this.bounce += dt
    if (this.on) {
      this.t += dt
      if ((this.left -= dt) <= 0) this.fold()
      return false
    }
    this.cd = Math.max(0, this.cd - dt)
    // La barrera espera a la embestida; lo demás, a que no tenga un golpe a medias.
    if (this.cd > 0 || (this.kind === 'barrier' ? !ramming : busy)) return false
    this.again = this.used
    this.on = this.used = true
    this.t = 0
    this.left = CR.seconds[this.kind]
    return true
  }

  fold(): void {
    if (!this.on) return
    this.on = false
    this.folded = 0
    this.cd = CR.every[this.kind]
  }

  /** Enredado o comiendo: no ataca, y tampoco mientras se recoge. */
  get holds(): boolean {
    return (this.on || this.folded < CR.fold) && (this.kind === 'net' || this.kind === 'lure')
  }

  /** Lo que ceden sus fuerzas bajo la red: el equipo lo seda antes. */
  get yields(): number {
    return this.on && this.kind === 'net' ? CR.netYield : 1
  }

  /** Ritmo al que ataca. */
  get pace(): number {
    return this.on && this.kind === 'buoy' ? CR.buoyPace : 1
  }

  /** Lo que pasa de un golpe suyo. */
  get through(): number {
    return this.on && this.kind === 'barrier' ? CR.barrierThrough : 1
  }
}
