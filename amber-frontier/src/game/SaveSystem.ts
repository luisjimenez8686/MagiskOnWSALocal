import { SAVE } from './config'
import { DEFAULT_SETTINGS, parseSettings, type Settings } from './Settings'

/**
 * Guardado v1 de Amber Frontier (partida limpia: nada se hereda de Taskbar Hero).
 * La lógica solo produce y consume `SaveData`; escribir en disco (archivo atómico + bak.1/bak.2 +
 * Steam Cloud) o en localStorage es cosa de `src/platform/SaveStore.ts` y `electron/saveStorage.ts`.
 *
 * Fase 0: sobre con marca de juego, versión, marcas de tiempo y ajustes. Las fases siguientes
 * añaden sus secciones (equipo, expedición, parque, laboratorio...) sin cambiar de versión.
 */
export interface SaveData {
  game: 'amber-frontier'
  version: number
  savedAt: number
  lastSavedTimestamp: number
  settings: Settings
}

export interface LoadedGame {
  settings: Settings
  lastSavedTimestamp: number
}

export function serialize(settings: Settings, now: number): SaveData {
  return { game: 'amber-frontier', version: SAVE.version, savedAt: now, lastSavedTimestamp: now, settings: { ...settings } }
}

/** Texto JSON → partida válida, o null si no es una partida de Amber Frontier. Nunca lanza. */
export function parseSaveText(text: string | null): LoadedGame | null {
  if (!text) return null
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return null
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const o = raw as Record<string, unknown>
  if (o['game'] !== 'amber-frontier' || typeof o['version'] !== 'number' || o['version'] < 1) return null
  const ts = o['lastSavedTimestamp']
  return {
    settings: o['settings'] === undefined ? { ...DEFAULT_SETTINGS } : parseSettings(o['settings']),
    lastSavedTimestamp: typeof ts === 'number' && Number.isFinite(ts) && ts > 0 ? ts : Date.now(),
  }
}
