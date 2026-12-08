import { t } from '../i18n'
import { INTERACTIVE_ATTR } from '../input/ClickThroughController'
import { h } from './dom'

export interface ModalAction {
  label: string
  primary?: boolean
  onClick: () => void
}

/**
 * Ventana modal compacta encima de la franja del juego. Lleva `data-interactive`: mientras el
 * cursor está sobre ella la ventana captura el ratón; fuera de ella el escritorio sigue clicable.
 */
export class ModalHost {
  private readonly el: HTMLElement
  private readonly title = h('div', { class: 'modal-title' })
  private readonly body = h('div', { class: 'modal-body' })
  private readonly actions = h('div', { class: 'modal-actions' })
  private onClose: (() => void) | null = null
  /** Identificador del contenido mostrado (para refrescos o para no reabrir). */
  current: string | null = null

  constructor(root: HTMLElement) {
    const close = h('button', { class: 'modal-close', title: t('common.close'), onclick: () => this.hide() }, '×')
    this.el = h(
      'div',
      { class: 'modal', [INTERACTIVE_ATTR]: true, hidden: true },
      h('div', { class: 'modal-head' }, this.title, close),
      this.body,
      this.actions,
    )
    root.append(this.el)
  }

  get isOpen(): boolean {
    return !this.el.hidden
  }

  show(id: string, title: string, body: Array<Node | string>, actions: ModalAction[], onClose?: () => void, wide = false): void {
    this.current = id
    this.el.classList.toggle('wide', wide)
    this.onClose = onClose ?? null
    this.title.textContent = title
    this.body.replaceChildren(...body)
    this.actions.replaceChildren(
      ...actions.map((a) => h('button', { class: a.primary ? 'primary' : '', onclick: a.onClick }, a.label)),
    )
    this.el.hidden = false
  }

  /** Reemplaza solo el cuerpo (mensajes de resultado, contadores...). */
  setBody(body: Array<Node | string>): void {
    this.body.replaceChildren(...body)
  }

  hide(): void {
    if (this.el.hidden) return
    this.el.hidden = true
    this.current = null
    const cb = this.onClose
    this.onClose = null
    cb?.()
  }
}
