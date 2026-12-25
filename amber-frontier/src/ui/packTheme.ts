import { THEME_VARS, themeVars, type PackTheme } from '../game/packs/PackSchema'

/** (L5·10) Pone en `style` los colores de un tema de paquete, o los quita. Solo toca las variables de `THEME_VARS`. */
export function dressTheme(style: CSSStyleDeclaration, theme: PackTheme | null): void {
  const vars = theme ? themeVars(theme) : null
  for (const k of THEME_VARS) {
    if (vars) style.setProperty(`--${k}`, vars[k])
    else style.removeProperty(`--${k}`)
  }
}
