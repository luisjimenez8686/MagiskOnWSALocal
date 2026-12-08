import type { GameWorld } from '../game/GameWorld'
import type { BlessingKind } from '../game/world/WorldEventSystem'
import { t } from '../i18n'

/** Ancho del popover (px CSS) y margen con los bordes de la ventana de 420 px. */
const POP_W = 168
const POP_H = 64
const EDGE = 4

/**
 * Mini-popover del Altar del Reino: se abre al hacer clic en el Altar, anclado justo encima de él
 * y siempre dentro de la ventana. Lleva `data-interactive` (click-through) y se cierra solo
 * cuando se elige una bendición o el Altar desaparece.
 */
export class AltarPopover {
  private readonly el: HTMLDivElement
  private open = false

  constructor(
    root: HTMLElement,
    private readonly world: GameWorld,
    private readonly onClick: () => void,
  ) {
    const el = document.createElement('div')
    el.className = 'altar-popover'
    el.dataset['interactive'] = ''
    el.hidden = true
    this.el = el
    root.appendChild(el)
  }

  /** Abre el popover anclado en (x, y) del canvas; `canvasTop` es el desplazamiento del canvas en la ventana. */
  show(x: number, y: number, canvasTop: number): void {
    const el = this.el
    el.replaceChildren()
    const title = document.createElement('div')
    title.className = 'altar-popover-title'
    title.textContent = t('road.altar.choose')
    const row = document.createElement('div')
    row.className = 'altar-popover-row'
    row.append(this.button('xp'), this.button('gold'))
    const close = document.createElement('button')
    close.className = 'altar-popover-close'
    close.type = 'button'
    close.textContent = '×'
    close.title = t('road.altar.close')
    close.dataset['interactive'] = ''
    close.addEventListener('click', () => this.hide())
    el.append(close, title, row)
    const maxLeft = Math.max(EDGE, window.innerWidth - POP_W - EDGE)
    const left = Math.min(maxLeft, Math.max(EDGE, Math.round(x - POP_W / 2)))
    const top = Math.min(window.innerHeight - POP_H - EDGE, Math.max(EDGE, Math.round(canvasTop + y - POP_H - 6)))
    el.style.left = `${left}px`
    el.style.top = `${top}px`
    el.hidden = false
    this.open = true
  }

  hide(): void {
    if (!this.open) return
    this.open = false
    this.el.hidden = true
  }

  /** Cierra si el Altar ya no espera elección (resuelto o expirado). Barato: se llama a 5 Hz. */
  sync(): void {
    if (!this.open) return
    const r = this.world.worldEvents.road
    if (!r || r.kind !== 'altar' || r.resolved) this.hide()
  }

  private button(kind: BlessingKind): HTMLButtonElement {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = `small-btn altar-bless altar-bless-${kind}`
    b.dataset['interactive'] = ''
    b.textContent = t(`road.blessing.${kind}`)
    b.addEventListener('click', () => {
      this.onClick()
      this.world.chooseBlessing(kind)
      this.hide()
    })
    return b
  }
}
