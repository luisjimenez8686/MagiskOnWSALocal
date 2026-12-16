import type { es } from './locales/es'

/**
 * Idiomas disponibles. Para añadir uno:
 *  1. Crear `locales/<código>.ts` con `export const xx: PartialDictionary = { ... }` (lo que falte cae al inglés
 *     y luego al español, así un idioma puede publicarse aunque esté incompleto).
 *  2. Añadir su entrada aquí en LOCALE_INFO (nombre en su propio idioma) y en DICTIONARIES (`index.ts`).
 * El selector de Ajustes y la detección del idioma del sistema se generan solos a partir de esta tabla.
 */
export const LOCALE_INFO = {
  es: { native: 'Español', htmlLang: 'es' },
  en: { native: 'English', htmlLang: 'en' },
  pt: { native: 'Português', htmlLang: 'pt' },
  fr: { native: 'Français', htmlLang: 'fr' },
  de: { native: 'Deutsch', htmlLang: 'de' },
} as const

export type Locale = keyof typeof LOCALE_INFO

export const LOCALES: readonly Locale[] = Object.keys(LOCALE_INFO) as Locale[]

/**
 * Claves de traducción: se infieren del diccionario base (español). Si una clave falta en otro idioma
 * o se escribe mal en el código, TypeScript da error al compilar.
 *
 * Espacios de nombres: `ui.*`, `tab.*`, `settings.*`, `spec.*`, `species.*`, `biome.*`, `park.*`, `lab.*`, `album.*`, `tray.*`, `save.*`.
 */
export type TranslationKey = keyof typeof es

export type Dictionary = Readonly<Record<TranslationKey, string>>
/** Diccionario de un idioma nuevo o en curso: las claves que falten usan el inglés (y luego el español). */
export type PartialDictionary = Readonly<Partial<Record<TranslationKey, string>>>

export type TranslationParams = Readonly<Record<string, string | number>>

export function isLocale(v: unknown): v is Locale {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(LOCALE_INFO, v)
}
