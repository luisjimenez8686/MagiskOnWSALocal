import { getLocale, LOCALE_INFO } from '../i18n'

/** «14:00» o «2:00 PM», según el idioma: un minuto del día (0–1439) como hora. */
export function clockOf(minute: number): string {
  return new Date(2000, 0, 1, Math.floor(minute / 60), minute % 60).toLocaleTimeString(LOCALE_INFO[getLocale()].htmlLang, { hour: 'numeric', minute: '2-digit' })
}
