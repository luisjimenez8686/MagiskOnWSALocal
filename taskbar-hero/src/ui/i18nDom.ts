import { isTranslationKey, t, type TranslationKey } from '../i18n'

/**
 * Enlace entre el i18n y el DOM para los textos estáticos: el elemento recuerda su clave en
 * `data-i18n` (texto), `data-i18n-title` (tooltip nativo) o `data-i18n-placeholder`, y
 * `applyLocaleToDom` los reescribe todos al cambiar de idioma. Los textos dinámicos ya se rehacen
 * en cada `refresh()` con `t(...)`, así que no necesitan enlace.
 */

/** `<span>` con un texto traducible. */
export function tx(key: TranslationKey): HTMLSpanElement {
  const span = document.createElement('span')
  span.dataset['i18n'] = key
  span.textContent = t(key)
  return span
}

/** Marca un elemento existente para que su texto siga al idioma. */
export function bindText<E extends HTMLElement>(el: E, key: TranslationKey): E {
  el.dataset['i18n'] = key
  el.textContent = t(key)
  return el
}

export function bindTitle<E extends HTMLElement>(el: E, key: TranslationKey): E {
  el.dataset['i18nTitle'] = key
  el.title = t(key)
  return el
}

export function bindPlaceholder(el: HTMLInputElement, key: TranslationKey): HTMLInputElement {
  el.dataset['i18nPlaceholder'] = key
  el.placeholder = t(key)
  return el
}

/** `<option>` cuyo texto sigue al idioma. */
export function topt(value: string, key: TranslationKey): HTMLOptionElement {
  const o = document.createElement('option')
  o.value = value
  return bindText(o, key)
}

export function applyLocaleToDom(root: ParentNode): void {
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = el.dataset['i18n']
    if (isTranslationKey(key)) el.textContent = t(key)
  }
  for (const el of root.querySelectorAll<HTMLElement>('[data-i18n-title]')) {
    const key = el.dataset['i18nTitle']
    if (isTranslationKey(key)) el.title = t(key)
  }
  for (const el of root.querySelectorAll<HTMLInputElement>('[data-i18n-placeholder]')) {
    const key = el.dataset['i18nPlaceholder']
    if (isTranslationKey(key)) el.placeholder = t(key)
  }
}
