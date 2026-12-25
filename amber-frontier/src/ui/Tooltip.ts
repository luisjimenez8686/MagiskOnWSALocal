import { el } from './dom'
import { placeTip } from './placeTip'

/** Espera antes de enseñar la ayuda; si se acaba de ver otra, sale al momento (ms). */
const DELAY = 350
const WARM = 500
/**
 * (L4·88) Ayudas de toda la interfaz: una sola pieza con el aspecto del tema para cualquier elemento con `data-tip`
 * (lo pone `tip()` de `dom.ts`). Sale al pararse el cursor o al llegar con el teclado, y nunca intercepta el ratón.
 */
export class Tooltip {
  readonly root: HTMLDivElement
  private target: HTMLElement | null = null
  private timer = 0
  private hiddenAt = -WARM

  constructor(parent: HTMLElement) {
    this.root = el('div', 'tip')
    this.root.setAttribute('role', 'tooltip')
    this.root.hidden = true
    parent.append(this.root)
    const opts = { passive: true, capture: true } as const
    window.addEventListener('pointerover', (e) => this.over(e.target), opts)
    document.documentElement.addEventListener('pointerleave', () => this.hide(), opts)
    for (const type of ['pointerdown', 'wheel', 'keydown', 'blur', 'resize', 'focusout'] as const) window.addEventListener(type, () => this.hide(), opts)
    // Al llegar con el tabulador la lista se desplaza sola: la ayuda acompaña a su pieza.
    window.addEventListener('scroll', () => {
      if (this.target?.matches(':focus-visible')) this.show(this.target)
      else this.hide()
    }, opts)
    window.addEventListener('focusin', (e) => {
      const at = this.owner(e.target)
      if (at?.matches(':focus-visible')) this.show(at)
    }, opts)
  }

  /** 4 Hz: el texto puede cambiar mientras se lee, y la pieza, desaparecer. */
  tick(): void {
    if (this.root.hidden || !this.target) return
    if (!this.target.isConnected || this.target.dataset['tip'] === undefined || this.target.getClientRects().length === 0) this.hide()
    else if (this.root.textContent !== this.target.dataset['tip']) this.show(this.target)
  }

  hide(): void {
    window.clearTimeout(this.timer)
    this.target = null
    if (this.root.hidden) return
    this.root.hidden = true
    this.hiddenAt = performance.now()
  }

  private owner(at: EventTarget | null): HTMLElement | null {
    return at instanceof Element ? at.closest<HTMLElement>('[data-tip]') : null
  }

  private over(at: EventTarget | null): void {
    const next = this.owner(at)
    if (next === this.target) return
    this.hide()
    this.target = next
    if (next) this.timer = window.setTimeout(() => this.show(next), performance.now() - this.hiddenAt < WARM ? 0 : DELAY)
  }

  private show(at: HTMLElement): void {
    const text = at.dataset['tip']
    if (!text || !at.isConnected) return
    this.target = at
    const box = at.closest('.tablet')?.getBoundingClientRect()
    const frame = box ?? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
    const r = this.root
    r.textContent = text
    r.classList.toggle('in-tablet', box !== undefined)
    r.style.left = r.style.top = '0'
    r.hidden = false
    const own = r.getBoundingClientRect()
    // La escala de la interfaz es un `zoom`: las medidas llegan ya ampliadas y la posición se escribe sin ampliar.
    const k = own.width > 0 && r.offsetWidth > 0 ? own.width / r.offsetWidth : 1
    const p = placeTip(at.getBoundingClientRect(), own.width, own.height, frame)
    r.style.left = `${p.x / k}px`
    r.style.top = `${p.y / k}px`
  }
}
