import { de } from './locales/de'
import { en } from './locales/en'
import { es } from './locales/es'
import { fr } from './locales/fr'
import { pt } from './locales/pt'
import { isLocale, LOCALES, type PartialDictionary, type Locale, type TranslationKey, type TranslationParams } from './types'

/**
 * i18n ligero y 100 % tipado, sin dependencias ni DOM: lo usan la lógica (src/game), la UI y el
 * proceso principal de Electron (bandeja). Cada proceso tiene su propio idioma actual.
 */

export { isLocale, LOCALE_INFO, LOCALES, type Locale, type TranslationKey, type TranslationParams } from './types'

/** Español es la base (define las claves); inglés está completo y sirve de respaldo para los demás. */
const DICTIONARIES: Readonly<Record<Locale, PartialDictionary>> = { es, en, pt, fr, de }

let current: Locale = 'es'
const listeners = new Set<(locale: Locale) => void>()

/** Texto traducido. `{variable}` se sustituye por `params.variable` (si falta, se deja tal cual). */
export function t(key: TranslationKey, params?: TranslationParams): string {
  const text = DICTIONARIES[current][key] ?? en[key] ?? es[key]
  if (!params) return text
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const v = params[name]
    return v === undefined ? match : String(v)
  })
}

export function getLocale(): Locale {
  return current
}

export function setLocale(locale: Locale): void {
  if (locale === current) return
  current = locale
  for (const fn of listeners) fn(locale)
}

/** Avisa cuando cambia el idioma (para repintar la UI). Devuelve la función para desuscribirse. */
export function onLocaleChange(listener: (locale: Locale) => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Idioma de un código del sistema (`navigator.language`, `app.getLocale()`, p. ej. «pt-BR», «fr_CA»):
 * el idioma disponible con el mismo prefijo; si no hay ninguno, inglés.
 */
export function localeFromSystem(language: string | null | undefined): Locale {
  if (typeof language !== 'string' || language === '') return 'en'
  const base = language.toLowerCase().split(/[-_]/)[0] ?? ''
  return LOCALES.find((l) => l === base) ?? 'en'
}

/** Porcentaje de claves traducidas (sin respaldo) de un idioma: 100 para es/en. */
export function localeCoverage(locale: Locale): number {
  const total = Object.keys(es).length
  const dict = DICTIONARIES[locale]
  let n = 0
  for (const k of Object.keys(es)) if (Object.prototype.hasOwnProperty.call(dict, k)) n++
  return Math.round((n / total) * 100)
}

/** Idioma guardado en los ajustes; si no hay ninguno, el del sistema. */
export function resolveLocale(saved: unknown, systemLanguage: string | null | undefined): Locale {
  return isLocale(saved) ? saved : localeFromSystem(systemLanguage)
}

export function isTranslationKey(v: unknown): v is TranslationKey {
  return typeof v === 'string' && Object.prototype.hasOwnProperty.call(es, v)
}

/**
 * Registro cuyas etiquetas se traducen al leerlas (getters): `LABELS[id]` devuelve siempre el texto del
 * idioma actual, sin que quien lo usa tenga que conocer el i18n.
 */
export function translatedRecord<K extends string>(ids: readonly K[], key: (id: K) => TranslationKey): Readonly<Record<K, string>> {
  const out = {} as Record<K, string>
  for (const id of ids) Object.defineProperty(out, id, { get: () => t(key(id)), enumerable: true })
  return out
}

/**
 * Convierte campos de texto de un objeto de datos en getters traducidos: `obj.name` devuelve siempre
 * `t(key)` en el idioma actual. Para catálogos definidos una sola vez al cargar el módulo.
 */
export function localize<T extends object>(obj: T, keys: { readonly [P in keyof T]?: TranslationKey }): T {
  for (const field of Object.keys(keys) as (keyof T & string)[]) {
    const key = keys[field]
    if (key === undefined) continue
    Object.defineProperty(obj, field, { get: () => t(key), enumerable: true, configurable: true })
  }
  return obj
}

/** Texto en un idioma concreto (sin cambiar el actual). El español sirve para datos canónicos guardados. */
export function tIn(locale: Locale, key: TranslationKey, params?: TranslationParams): string {
  const prev = current
  current = locale
  try {
    return t(key, params)
  } finally {
    current = prev
  }
}
