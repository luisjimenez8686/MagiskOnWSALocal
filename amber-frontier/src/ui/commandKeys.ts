import type { CommandKey } from '../game/Command'
import type { GameWorld } from '../game/GameWorld'
import { isTyping } from './keyboard'

/** Por su sitio en el teclado, no por la letra: en uno francés, WASD es ZQSD y queda en los mismos dedos. */
const KEYS: ReadonlyMap<string, CommandKey> = new Map([
  ['ArrowLeft', 'left'], ['KeyA', 'left'],
  ['ArrowRight', 'right'], ['KeyD', 'right'],
  ['ArrowUp', 'up'], ['KeyW', 'up'],
  ['ArrowDown', 'down'], ['KeyS', 'down'],
  ['Space', 'jump'],
  ['KeyE', 'use'], ['Enter', 'use'],
])

/**
 * Las teclas del mando. Son teclas normales de la página: solo llegan mientras el jugador lleva a alguien, porque es entonces
 * cuando la ventana toma el teclado, y no se guardan. Van por delante de cualquier otro atajo, salvo si se está escribiendo.
 */
export function bindCommand(world: GameWorld, modal: () => boolean): void {
  const mine = (e: KeyboardEvent): boolean => world.command.on && !e.isComposing && !modal() && !isTyping()
  const eat = (e: KeyboardEvent): void => {
    e.preventDefault()
    e.stopImmediatePropagation()
  }
  window.addEventListener('keydown', (e) => {
    if (!mine(e) || e.ctrlKey || e.altKey || e.metaKey) return
    if (e.key === 'Escape') {
      eat(e)
      world.releaseCommand()
      return
    }
    if (e.key === 'Tab') {
      eat(e)
      if (!e.repeat) world.passCommand()
      return
    }
    const k = KEYS.get(e.code)
    if (k === undefined) return
    eat(e)
    world.commandKey(k, true)
  }, { capture: true })
  // Al soltar no se mira nada más: una tecla nunca se queda pulsada.
  window.addEventListener('keyup', (e) => {
    const k = world.command.on ? KEYS.get(e.code) : undefined
    if (k !== undefined) world.commandKey(k, false)
  }, { capture: true })
}
