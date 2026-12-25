import type { IconId } from '../render/IconArt'
import { button } from './dom'

/** Una pulsación más larga que esto (ms) mueve la vista mientras se mantiene. */
const HOLD_MS = 220

/** Flecha de una barra de recorrido: un toque avanza una zancada; mantenerla pulsada corre hasta soltarla. */
export function holdArrow(dir: 1 | -1, icon: IconId, step: (dir: 1 | -1) => void, push: (dir: 1 | -1 | 0) => void): HTMLButtonElement {
  let held = false
  let running = false
  let timer = 0
  const b = button('', () => {
    if (!held) step(dir)
    held = false
  }, icon, 'hud-btn')
  const stop = (): void => {
    window.clearTimeout(timer)
    if (!running) return
    running = false
    push(0)
  }
  b.addEventListener('pointerdown', () => {
    held = false
    window.clearTimeout(timer)
    timer = window.setTimeout(() => {
      held = running = true
      push(dir)
    }, HOLD_MS)
  })
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel'] as const) b.addEventListener(ev, stop)
  return b
}
