import type { AmberFrontierApi, SteamStatusInfo } from '../../shared/ipc'
import { STEAM_OFFLINE } from '../../shared/ipc'
import { SteamBridge, type SteamSource } from './SteamBridge'

/**
 * (F6·50) Capa de plataforma: el juego habla con un `IPlatformBridge` y no sabe si debajo hay
 * Steam, Epic o nada. Todas las implementaciones son no-op silenciosos cuando no hay tienda.
 */
export type PlatformId = 'steam' | 'epic' | 'offline'

/** Lo que el juego le da a la plataforma (logros desbloqueados, avisos y Rich Presence). */
export type PlatformSource = SteamSource

export interface IPlatformBridge {
  readonly id: PlatformId
  /** Hay tienda conectada (logros y presencia llegan a algún sitio). */
  readonly available: boolean
  /** Estado para Ajustes (nombre del jugador, nube). */
  readonly status: SteamStatusInfo
  attach(source: PlatformSource): Promise<SteamStatusInfo>
  /** A ritmo de UI: la implementación limita la frecuencia. */
  updatePresence(source: PlatformSource, now: number): void
  /** (L3·48) Estadísticas numéricas y estado de la nube (también limitada por la implementación). */
  syncStats(source: PlatformSource, now: number): void
}

/** Sin tienda (navegador, versión DRM-free o demo sin Steam): los logros siguen en la partida. */
export class OfflineBridge implements IPlatformBridge {
  readonly id: PlatformId = 'offline'
  readonly available = false
  readonly status: SteamStatusInfo = STEAM_OFFLINE
  attach(): Promise<SteamStatusInfo> {
    return Promise.resolve(STEAM_OFFLINE)
  }
  updatePresence(): void {}
  syncStats(): void {}
}

/**
 * Epic Games Store: esqueleto para el EOS SDK (logros y presencia). Hasta integrarlo se comporta
 * como offline; la interfaz ya está fijada para que el juego no cambie.
 */
export class EpicBridge implements IPlatformBridge {
  readonly id: PlatformId = 'epic'
  readonly available = false
  readonly status: SteamStatusInfo = STEAM_OFFLINE
  attach(): Promise<SteamStatusInfo> {
    return Promise.resolve(STEAM_OFFLINE)
  }
  updatePresence(): void {}
  syncStats(): void {}
}

/** Adaptador de Steamworks (65 logros, 16 estadísticas, Steam Cloud en el proceso principal, Rich Presence). */
export class SteamPlatform implements IPlatformBridge {
  readonly id: PlatformId = 'steam'
  private readonly steam: SteamBridge
  constructor(api: AmberFrontierApi) {
    this.steam = new SteamBridge(api)
  }
  get available(): boolean {
    return this.steam.available
  }
  get status(): SteamStatusInfo {
    return this.steam.status
  }
  attach(source: PlatformSource): Promise<SteamStatusInfo> {
    return this.steam.attach(source)
  }
  updatePresence(source: PlatformSource, now: number): void {
    this.steam.updatePresence(source, now)
  }
  syncStats(source: PlatformSource, now: number): void {
    this.steam.syncStats(source, now)
  }
}

declare const __AF_STORE__: string | undefined
/** Tienda elegida al compilar (`AF_STORE=epic`); por defecto Steam. */
export const STORE: string = typeof __AF_STORE__ === 'string' ? __AF_STORE__ : 'steam'

export function createPlatformBridge(api: AmberFrontierApi | undefined): IPlatformBridge {
  if (!api) return new OfflineBridge()
  if (STORE === 'epic') return new EpicBridge()
  if (STORE === 'none') return new OfflineBridge()
  // La demo de Steam usa su propio App ID; la partida es la misma y pasa tal cual a la completa.
  return new SteamPlatform(api)
}
