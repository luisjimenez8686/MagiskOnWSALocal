import type { SteamRichPresence, SteamStatusInfo, TaskbarHeroApi } from '../../shared/ipc'
import { STEAM_OFFLINE } from '../../shared/ipc'
import type { GameWorld } from '../game/GameWorld'
import { t } from '../i18n'
import { steamApiName, steamApiNames } from './steamAchievements'

/**
 * Puente renderer → Steamworks (proceso principal, `electron/steamService.ts`). La lógica no sabe
 * nada de Steam: este módulo escucha el `GameEventBus` y traduce. Sin Electron (navegador) o sin
 * Steam abierto, todo es un no-op silencioso. Steam Cloud vive entero en el proceso principal
 * (`electron/saveStorage.ts`), aquí no se toca.
 */

/** Rich Presence: como mucho una actualización cada 15 s, y solo si cambió el texto. */
const PRESENCE_MIN_INTERVAL_MS = 15_000

export class SteamBridge {
  private statusInfo: SteamStatusInfo = STEAM_OFFLINE
  private lastPresenceKey = ''
  private lastPresenceAt = -Infinity

  constructor(private readonly api: TaskbarHeroApi | undefined) {}

  get available(): boolean {
    return this.statusInfo.available
  }

  get status(): SteamStatusInfo {
    return this.statusInfo
  }

  /** Pide el estado, sincroniza logros ya ganados y escucha los nuevos. Nunca lanza. */
  async attach(world: GameWorld): Promise<SteamStatusInfo> {
    const api = this.api
    if (!api) return this.statusInfo
    try {
      this.statusInfo = await api.steamStatus()
    } catch {
      this.statusInfo = STEAM_OFFLINE
    }
    world.fx.bus.on('achievement_unlocked', (e) => {
      const name = steamApiName(e.id)
      if (name && this.statusInfo.available) api.steamUnlockAchievement(name)
    })
    if (this.statusInfo.available) {
      // Retroactivo: logros ganados sin Steam (u offline) se activan ahora; Steam ignora los repetidos.
      const names = steamApiNames(world.achievements.unlocked.map((u) => u.id))
      if (names.length > 0) api.steamSyncAchievements(names)
      this.lastPresenceAt = -Infinity
      this.updatePresence(world, Date.now())
    }
    return this.statusInfo
  }

  /** Llamar a ritmo de UI (cada 0.2 s): calcula una clave barata y solo envía si cambió y pasaron 15 s. */
  updatePresence(world: GameWorld, now: number): void {
    if (!this.api || !this.statusInfo.available) return
    if (now - this.lastPresenceAt < PRESENCE_MIN_INTERVAL_MS) return
    const presence = buildPresence(world)
    const key = presence.statusText
    if (key === this.lastPresenceKey) return
    this.lastPresenceKey = key
    this.lastPresenceAt = now
    this.api.steamSetRichPresence(presence)
  }
}

/**
 * Texto de estado (clave `status`, visible en el perfil) + `steam_display` con un token de
 * `docs/steam_rich_presence_loc.vdf` y sus variables, para que la lista de amigos lo muestre
 * en el idioma de cada amigo.
 */
export function buildPresence(world: GameWorld): SteamRichPresence {
  const level = String(world.progress.level)
  const exp = world.expedition
  const region = exp.region.name
  if (world.scene.inBastion) {
    return { statusText: t('steam.presence.bastion', { level }), details: { steam_display: '#StatusBastion', level } }
  }
  if (world.pomodoro.state !== 'idle') {
    return {
      statusText: t('steam.presence.pomodoro', { region, level }),
      details: { steam_display: '#StatusPomodoro', region, level },
    }
  }
  const tier = String(exp.tier)
  return {
    statusText: t('steam.presence.expedition', { region, tier, level }),
    details: { steam_display: '#StatusExpedition', region, tier, level },
  }
}

export function createSteamBridge(api: TaskbarHeroApi | undefined): SteamBridge {
  return new SteamBridge(api)
}
