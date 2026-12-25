import { tabForKey } from './tabIds'
import type { Tablet } from './Tablet'

/** Lo que puede cerrar la tecla Escape, de lo más reciente a lo de fondo. */
export interface KeyHost {
  tablet: Tablet
  /** Hay un diálogo o la cámara encima: ellos se cierran solos con Escape. */
  modal(): boolean
  /** Cierra lo que flota sobre la escena (etiquetas del Pomodoro, resumen de vuelta). false = no había nada. */
  dismiss(): boolean
}

/** ¿Se está escribiendo en un campo de texto? Entonces los números son letras, no atajos. */
export function isTyping(a: Element | null = document.activeElement): boolean {
  return a instanceof HTMLTextAreaElement || (a instanceof HTMLInputElement && !['checkbox', 'radio', 'range', 'button'].includes(a.type))
}

/**
 * (L4·88) Teclado de la Tableta: 1–7 cambian de pestaña y Escape cierra lo último que se abrió. Son teclas normales de la
 * página: solo llegan cuando la ventana tiene el foco porque se ha hecho clic en el panel, y nunca se guardan.
 */
export function bindKeys(h: KeyHost): void {
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.isComposing || h.modal()) return
    if (e.key === 'Escape') {
      const a = document.activeElement
      if (isTyping(a)) (a as HTMLElement).blur()
      else if (!h.dismiss() && h.tablet.isOpen && !h.tablet.back()) h.tablet.close()
      else return
      e.preventDefault()
      return
    }
    if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !h.tablet.isOpen || isTyping()) return
    const id = tabForKey(e.code)
    if (id === null) return
    e.preventDefault()
    h.tablet.select(id, true)
  })
}

/**
 * Una fila de pestañas se recorre con las flechas (e Inicio y Fin) y ocupa una sola parada del tabulador, como cualquier
 * otra del sistema. `pick` abre la elegida.
 */
export function arrowNav(bar: HTMLElement, pick: (b: HTMLElement) => void): void {
  bar.setAttribute('role', 'tablist')
  bar.addEventListener('keydown', (e) => {
    const list = [...bar.querySelectorAll<HTMLElement>('[role="tab"]')]
    const at = list.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    const to = e.key === 'ArrowRight' ? at + 1 : e.key === 'ArrowLeft' ? at - 1 : e.key === 'Home' ? 0 : e.key === 'End' ? list.length - 1 : -2
    if (to === -2) return
    const b = list[(to + list.length) % list.length]
    if (!b) return
    e.preventDefault()
    b.focus()
    pick(b)
  })
}

/** Estado de una pestaña dentro de su fila. */
export function markTab(b: HTMLElement, on: boolean): void {
  b.classList.toggle('active', on)
  b.setAttribute('role', 'tab')
  b.setAttribute('aria-selected', String(on))
  b.tabIndex = on ? 0 : -1
}
