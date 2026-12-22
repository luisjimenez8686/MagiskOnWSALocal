import { iconImg, type IconId } from '../render/IconArt'

/** Ayudantes de DOM de la Tableta. Toda pieza clicable lleva `data-interactive` (click-through). */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  if (cls) e.className = cls
  if (text) e.textContent = text
  return e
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

export function slider(label: string, value: number, min: number, max: number, step: number, onChange: (v: number) => void): HTMLLabelElement {
  const l = el('label', 'tb-slider')
  l.setAttribute('data-interactive', '')
  const input = el('input')
  input.type = 'range'
  input.min = String(min)
  input.max = String(max)
  input.step = String(step)
  input.value = String(value)
  input.addEventListener('input', () => onChange(Number(input.value)))
  l.append(el('span', '', label), input)
  return l
}

/** Grupo de botones excluyentes (idioma, modo de escenario). */
export function choice<T extends string>(options: readonly { value: T; label: string }[], current: T, onPick: (v: T) => void): HTMLDivElement {
  const g = el('div', 'tb-choice')
  for (const o of options) {
    const b = button(o.label, () => onPick(o.value), undefined, o.value === current ? 'active' : '')
    g.append(b)
  }
  return g
}
