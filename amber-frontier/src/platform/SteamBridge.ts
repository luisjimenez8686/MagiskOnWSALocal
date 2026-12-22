import type { SteamRichPresence, SteamStatusInfo, AmberFrontierApi } from '../../shared/ipc'
import { STEAM_OFFLINE } from '../../shared/ipc'
import { steamApiName, steamApiNames } from './steamAchievements'

/**
 * Puente renderer → Steamworks (proceso principal, `electron/steamService.ts`). La lógica no sabe
 * nada de Steam: este módulo recibe una fuente de datos (logros y estado) y traduce. Sin Electron
 * (navegador) o sin Steam abierto, todo es un no-op silencioso. Steam Cloud vive entero en el
 * proceso principal (`electron/saveStorage.ts`), aquí no se toca.
 */

/** Lo que el puente necesita del juego (lo implementa main.ts sobre GameWorld). */
export interface SteamSource {
  unlockedAchievements(): readonly string[]
  onAchievement(listener: (id: string) => void): void
  presence(): SteamRichPresence
  /** (L3·48) Estadísticas numéricas (API Name → entero). */
  stats(): Record<string, number>
}

/** Rich Presence: como mucho una actualización cada 15 s, y solo si cambió el texto. */
const PRESENCE_MIN_INTERVAL_MS = 15_000
/** (L3·48) Estadísticas y estado de la nube: una vez por minuto (y al arrancar). */
const STATS_INTERVAL_MS = 60_000

export class SteamBridge {
  private statusInfo: SteamStatusInfo = STEAM_OFFLINE
  private lastPresenceKey = ''
  private lastPresenceAt = -Infinity
  private lastStatsAt = -Infinity
  private lastStatsKey = ''

  constructor(private readonly api: AmberFrontierApi | undefined) {}

  get available(): boolean {
    return this.statusInfo.available
  }

  get status(): SteamStatusInfo {
    return this.statusInfo
  }

  /** Pide el estado, sincroniza logros ya ganados y escucha los nuevos. Nunca lanza. */
  async attach(source: SteamSource): Promise<SteamStatusInfo> {
    const api = this.api
    if (!api) return this.statusInfo
    try {
      this.statusInfo = await api.steamStatus()
    } catch {
      this.statusInfo = STEAM_OFFLINE
    }
    source.onAchievement((id) => {
      const name = steamApiName(id)
      if (name && this.statusInfo.available) api.steamUnlockAchievement(name)
    })
    if (this.statusInfo.available) {
      // Retroactivo: logros ganados sin Steam (u offline) se activan ahora; Steam ignora los repetidos.
      const names = steamApiNames(source.unlockedAchievements())
      if (names.length > 0) api.steamSyncAchievements(names)
      this.lastPresenceAt = -Infinity
      this.updatePresence(source, Date.now())
    }
    return this.statusInfo
  }

  /** (L3·48) Envía las estadísticas si cambiaron y refresca el estado de Steam Cloud. Nunca lanza. */
  syncStats(source: SteamSource, now: number): void {
    const api = this.api
    if (!api || !this.statusInfo.available || now - this.lastStatsAt < STATS_INTERVAL_MS) return
    this.lastStatsAt = now
    const stats = source.stats()
    const key = JSON.stringify(stats)
    if (key !== this.lastStatsKey) {
      this.lastStatsKey = key
      api.steamSetStats(stats)
    }
    void api.steamStatus().then((s) => { this.statusInfo = s }, () => undefined)
  }

  /** Llamar a ritmo de UI (cada 0.2 s): solo envía si cambió el texto y pasaron 15 s. */
  updatePresence(source: SteamSource, now: number): void {
    if (!this.api || !this.statusInfo.available) return
    if (now - this.lastPresenceAt < PRESENCE_MIN_INTERVAL_MS) return
    const presence = source.presence()
    if (presence.statusText === this.lastPresenceKey) return
    this.lastPresenceKey = presence.statusText
    this.lastPresenceAt = now
    this.api.steamSetRichPresence(presence)
  }
}

export function createSteamBridge(api: AmberFrontierApi | undefined): SteamBridge {
  return new SteamBridge(api)
}
