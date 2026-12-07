import type { es } from './locales/es'

/** Idiomas disponibles. Para añadir uno: nuevo diccionario `Record<TranslationKey, string>` y su entrada en LOCALES. */
export type Locale = 'es' | 'en'

export const LOCALES: readonly Locale[] = ['es', 'en']

/**
 * Claves de traducción: se infieren del diccionario base (español). Si una clave falta en otro idioma
 * o se escribe mal en el código, TypeScript da error al compilar.
 *
 * Espacios de nombres: `ui.*`, `settings.*`, `hero.*`, `regions.*`, `items.*`, `story.*`, `tray.*`, `save.*`.
 */
export type TranslationKey = keyof typeof es

export type Dictionary = Readonly<Record<TranslationKey, string>>

export type TranslationParams = Readonly<Record<string, string | number>>

export function isLocale(v: unknown): v is Locale {
  return v === 'es' || v === 'en'
}
