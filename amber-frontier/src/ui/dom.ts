import { iconImg, type IconId } from '../render/IconArt'

/** Ayudantes de DOM de la Tableta. Toda pieza clicable lleva `data-interactive` (click-through). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
}

/**
 * (L4·88) Texto de ayuda de una pieza: lo enseña `Tooltip`, con el mismo aspecto en todas partes. Sin letras propias, es
 * además su nombre para los lectores de pantalla; con ellas, lo amplía.
 */
export function tip(node: HTMLElement, text: string): void {
  const before = node.dataset['tip'] ?? ''
  if (before === text) return
  const label = node.getAttribute('aria-label')
  const ours = label === null || label === before
  node.removeAttribute('aria-description')
  if (ours) node.removeAttribute('aria-label')
  if (!text) {
    delete node.dataset['tip']
    return
  }
  node.dataset['tip'] = text
  node.setAttribute(ours && !node.textContent ? 'aria-label' : 'aria-description', text)
}

/** (L4·89) Punto de novedad: 4×4 px en la esquina, discreto y sin parpadeo. Devuelve cómo encenderlo o apagarlo. */
export function newDot(node: HTMLElement): (on: boolean) => void {
  let dot: HTMLElement | null = null
  return (on) => {
    if (on === (dot !== null)) return
    if (on) {
      dot = el('i', 'new-dot')
      dot.setAttribute('aria-hidden', 'true')
      node.append(dot)
    } else {
      dot?.remove()
      dot = null
    }
  }
}

export function button(label: string, onClick: () => void, icon?: IconId, cls = ''): HTMLButtonElement {
  const b = el('button', cls ? `tb-btn ${cls}` : 'tb-btn')
  b.type = 'button'
  b.setAttribute('data-interactive', '')
  if (icon) b.append(iconImg(icon))
  if (label) b.append(document.createTextNode(label))
  b.addEventListener('click', (ev) => {
    ev.stopPropagation()
    onClick()
  })
  return b
}

/** Barra de progreso; devuelve el elemento y una función para fijar el valor (0..1). */
export function bar(color: string): { root: HTMLDivElement; set: (ratio: number) => void } {
  const root = el('div', 'tb-bar')
  const fillEl = el('div', 'tb-bar-fill')
  fillEl.style.background = color
  root.append(fillEl)
  let last = -1
  return {
    root,
    set: (ratio) => {
      const v = Math.round(Math.max(0, Math.min(1, ratio)) * 100)
      if (v === last) return
      last = v
      fillEl.style.width = `${v}%`
    },
  }
}

/** Fija texto solo si cambió (evita tocar el DOM a 4 Hz sin necesidad). */
/**
 * (L3·30) Copia texto al portapapeles: API asíncrona y, si no está disponible o falla, un textarea
 * temporal con execCommand. Devuelve si se copió.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Sin permiso: se intenta con el método clásico.
  }
  const ta = document.createElement('textarea')
  ta.value = text
  ta.setAttribute('readonly', '')
  ta.style.position = 'fixed'
  ta.style.opacity = '0'
  document.body.append(ta)
  ta.select()
  let ok = false
  try {
    ok = document.execCommand('copy')
  } catch {
    ok = false
  }
  ta.remove()
  return ok
}

/** ¿Hay algo pulsado ahí dentro? Cambiar entonces un botón por otro se lleva el clic que está a medias. */
export function isPressed(root: Element): boolean {
  return root.matches(':active')
}

export function setText(node: HTMLElement, text: string): void {
  if (node.textContent !== text) node.textContent = text
}

/** Como setText, pero conserva el icono inicial del botón. */
export function setLabel(node: HTMLElement, text: string): void {
  if (node.textContent === text) return
  const icon = node.firstElementChild
  node.textContent = text
  if (icon) node.prepend(icon)
}

/** (L5·87) Un destello breve en un botón: dentro hay algo nuevo. Si aún brillaba, vuelve a empezar. */
export function shine(node: HTMLElement): void {
  node.classList.remove('shine')
  void node.offsetWidth
  node.classList.add('shine')
}

export function setDisabled(b: HTMLButtonElement, disabled: boolean): void {
  if (b.disabled !== disabled) b.disabled = disabled
}

export function section(title: string, icon?: IconId): HTMLDivElement {
  const s = el('div', 'tb-section')
  const h = el('div', 'tb-section-title')
  if (icon) h.append(iconImg(icon))
  h.append(document.createTextNode(title))
  s.append(h)
  return s
}

export function toggle(label: string, value: boolean, onChange: (v: boolean) => void): HTMLLabelElement {
  const l = el('label', 'tb-toggle')
  l.setAttribute('data-interactive', '')
  const input = el('input')
  input.type = 'checkbox'
  input.checked = value
  input.addEventListener('change', () => onChange(input.checked))
  l.append(input, document.createTextNode(label))
  return l
}

/** `show` = cómo se escribe el valor junto al nombre (sin él, solo el mando). */
export function slider(label: string, value: number, min: number, max: number, step: number, onChange: (v: number) => void, show?: (v: number) => string): HTMLLabelElement {
  const l = el('label', 'tb-slider')
  l.setAttribute('data-interactive', '')
  const input = el('input')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.value = String(value)
  const name = el('span', '', label)
  l.append(name, input)
  if (show) {
    const out = el('output', 'tb-slider-now', show(value))
    l.append(out)
    input.addEventListener('input', () => setText(out, show(Number(input.value))))
  }
  input.addEventListener('input', () => onChange(Number(input.value)))
  return l
}

/** Grupo de botones excluyentes (idioma, modo de escenario): el pulsado queda marcado al momento. */
export function choice<T extends string>(options: readonly { value: T; label: string }[], current: T, onPick: (v: T) => void): HTMLDivElement {
  const g = el('div', 'tb-choice')
  g.setAttribute('role', 'group')
  const btns: HTMLButtonElement[] = []
  const mark = (at: number): void => btns.forEach((b, i) => {
    b.classList.toggle('active', i === at)
    b.setAttribute('aria-pressed', String(i === at))
  })
  options.forEach((o, i) => {
    const b = button(o.label, () => {
      mark(i)
      onPick(o.value)
    })
    btns.push(b)
    g.append(b)
  })
  mark(options.findIndex((o) => o.value === current))
  return g
}

/** Lo que se dedica por fotograma a un horneado de la Tableta (ms): el juego sigue moviéndose detrás. */
const BAKE_BUDGET = 5
/**
 * Reparte un trabajo entre fotogramas: `step` avanza y devuelve si ha acabado; entonces corre `done`. Devuelve cómo pedirlo (varias
 * veces seguidas cuentan como una). Si `root` deja de estar en la página, se para: lo que quede lo hará el siguiente.
 */
export function inSlices(root: HTMLElement, step: () => boolean, done: () => void): () => void {
  let asked = false
  const ask = (): void => {
    if (asked) return
    asked = true
    requestAnimationFrame(pump)
  }
  const pump = (): void => {
    asked = false
    if (!root.isConnected) return
    const until = performance.now() + BAKE_BUDGET
    let ready = false
    while (!ready && performance.now() < until) ready = step()
    if (ready) done()
    else ask()
  }
  return ask
}
