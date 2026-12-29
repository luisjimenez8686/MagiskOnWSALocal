import { COMMAND } from './config'
import type { SpecialistId } from './SpecialistSystem'

/** Lo que se le puede pedir a quien va al mando. No son teclas: cuáles son lo decide la interfaz (`ui/commandKeys.ts`). */
export type CommandKey = 'left' | 'right' | 'up' | 'down' | 'jump' | 'use'
export const COMMAND_KEYS: readonly CommandKey[] = ['left', 'right', 'up', 'down', 'jump', 'use']
/** Dónde se está: bajo tierra o tras un animal. */
export type CommandPlace = 'mine' | 'safari'
/** Lo que haría ahora mismo la herramienta, para decirlo en pantalla. */
export type CommandUse = 'pick' | 'torch' | 'vault' | 'fossil' | 'seeds' | 'photo' | 'treat' | 'stand' | 'dart' | 'flare'
/** Y, si no hay nada a mano, lo que conviene hacer. */
export type CommandHint = 'follow' | 'still' | 'angle' | 'near' | 'flee' | 'lift'
/** Por qué se suelta: lo ha pedido el jugador, llevaba un rato sin tocar nada, ya no hay nada que llevar o han dejado de verse. */
export type CommandEnd = 'asked' | 'idle' | 'done' | 'over'

/**
 * «Tomar el mando»: qué persona lleva el jugador, dónde, y qué está pidiendo ahora mismo. Es solo la entrada; mover el
 * cuerpo es cosa de `world/Helm.ts` y lo que se consigue lo pagan los mismos sistemas de siempre. De serie está apagado,
 * se suelta solo si se deja de tocar y no se guarda en la partida.
 */
export class Command {
  who: SpecialistId | null = null
  place: CommandPlace | null = null
  /** s sin tocar nada, s desde que se tomó el mando y s llevando a esta persona. */
  idle = 0
  age = 0
  since = 0
  /** Lo que tiene a mano y lo que conviene hacer (los pone `GameWorld`). */
  use: CommandUse | null = null
  hint: CommandHint | null = null
  private readonly held: Record<CommandKey, boolean> = { left: false, right: false, up: false, down: false, jump: false, use: false }
  /** s que le quedan a cada pulsación que aún no se ha aprovechado. */
  private readonly fresh: Record<CommandKey, number> = { left: 0, right: 0, up: 0, down: 0, jump: 0, use: 0 }

  get on(): boolean {
    return this.place !== null
  }

  take(place: CommandPlace, who: SpecialistId): void {
    this.place = place
    this.age = 0
    this.pass(who)
  }

  /** Pasa a llevar a otra persona. */
  pass(who: SpecialistId): void {
    this.who = who
    this.since = 0
    this.rest()
  }

  release(): void {
    this.place = null
    this.who = null
    this.rest()
  }

  /** Nada pulsado (al empezar, al soltar o si la ventana pierde el teclado). */
  rest(): void {
    this.idle = 0
    this.use = this.hint = null
    for (const k of COMMAND_KEYS) {
      this.held[k] = false
      this.fresh[k] = 0
    }
  }

  /** Se pulsa o se suelta. Una tecla mantenida se repite sola: solo cuenta la primera vez. */
  key(k: CommandKey, down: boolean): void {
    if (!this.on) return
    this.idle = 0
    if (down && !this.held[k]) this.fresh[k] = COMMAND.buffer
    this.held[k] = down
  }

  /** ¿Está pulsada (o se acaba de pulsar)? */
  has(k: CommandKey): boolean {
    return this.held[k] || this.fresh[k] > 0
  }

  /** Una pulsación nueva: solo se aprovecha una vez. */
  tap(k: CommandKey): boolean {
    if (this.fresh[k] <= 0) return false
    this.fresh[k] = 0
    return true
  }

  /** Hacia dónde se quiere ir. */
  get dir(): -1 | 0 | 1 {
    const l = this.has('left')
    return l === this.has('right') ? 0 : l ? -1 : 1
  }

  /** s que faltan para que vuelva sola a lo suyo. */
  get left(): number {
    return this.on ? Math.max(0, COMMAND.idle - this.idle) : 0
  }

  /**
   * Pasa el tiempo, después de que el mundo haya atendido lo pulsado. true si toca soltar. `waits`: ahora mismo lo suyo es no
   * tocar nada (el animal mira, están corriendo, baja el ascensor), así que esos segundos no cuentan.
   */
  update(dt: number, waits = false): boolean {
    if (!this.on) return false
    this.age += dt
    this.since += dt
    let any = false
    for (const k of COMMAND_KEYS) {
      if (this.held[k]) any = true
      if (this.fresh[k] > 0) this.fresh[k] -= dt
    }
    if (any) this.idle = 0
    else if (!waits) this.idle += dt
    return this.idle >= COMMAND.idle
  }
}
