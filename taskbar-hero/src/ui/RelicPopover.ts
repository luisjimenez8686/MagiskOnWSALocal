import type { GameWorld } from '../game/GameWorld'
import { RELICS, relicDesc, relicName, type RelicId } from '../game/ExpeditionRelics'
import { t } from '../i18n'

const POP_W = 300
const EDGE = 4

/**
 * Selector compacto de Reliquias de Expedición: tres botones encima de la franja de juego
 * (dentro de los 280 px superiores, solo mientras hay oferta). Lleva `data-interactive`; se cierra
 * al elegir, con la elección automática o al terminar la expedición. No detiene el combate.
 */
export class RelicPopover {
  private readonly el: HTMLDivElement
  private shownSig = ''

  constructor(
    root: HTMLElement,
    private readonly world: GameWorld,
    private readonly onClick: () => void,
  ) {
    const el = document.createElement('div')
    el.className = 'relic-popover'
    el.dataset['interactive'] = ''
    el.hidden = true
    this.el = el
    root.appendChild(el)
  }

  /** Muestra la oferta actual (si la hay) justo encima del canvas. */
  show(canvasTop: number): void {
    const offer = this.world.exp.relics.offer
    if (offer.length === 0) return this.hide()
    const el = this.el
    el.replaceChildren()
    const title = document.createElement('div')
    title.className = 'relic-popover-title'
    title.textContent = t('relic.choose')
    const row = document.createElement('div')
    row.className = 'relic-popover-row'
    for (const id of offer) row.append(this.button(id))
    const close = document.createElement('button')
    close.className = 'altar-popover-close'
    close.type = 'button'
    close.textContent = '×'
    close.title = t('relic.later')
    close.dataset['interactive'] = ''
    close.addEventListener('click', () => this.hide())
    el.append(close, title, row)
    const left = Math.max(EDGE, Math.round((window.innerWidth - POP_W) / 2))
    el.style.left = `${left}px`
    el.style.top = `${Math.max(EDGE, Math.round(canvasTop - 92))}px`
    el.hidden = false
    this.shownSig = offer.join(',')
  }

  hide(): void {
    if (this.el.hidden) return
    this.el.hidden = true
    this.shownSig = ''
  }

  get open(): boolean {
    return !this.el.hidden
  }

  /** Se cierra si la oferta ya no existe (elegida, auto o expedición terminada). A 5 Hz. */
  sync(): void {
    if (this.el.hidden) return
    if (this.world.exp.relics.offer.join(',') !== this.shownSig) this.hide()
  }

  private button(id: RelicId): HTMLButtonElement {
    const b = document.createElement('button')
    b.type = 'button'
    b.className = 'small-btn relic-btn'
    b.dataset['interactive'] = ''
    b.style.borderColor = RELICS.color[id]
    const name = document.createElement('b')
    name.textContent = relicName(id)
    const desc = document.createElement('span')
    desc.textContent = relicDesc(id)
    b.append(name, desc)
    b.addEventListener('click', () => {
      this.onClick()
      this.world.chooseRelic(id)
      this.hide()
    })
    return b
  }
}
