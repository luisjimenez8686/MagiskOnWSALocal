/**
 * Puente hacia Steam (STUB). Hoy no hace nada salvo registrar en consola; está preparado para
 * conectar Steamworks (p. ej. steamworks.js en el proceso principal vía IPC) sin tocar la lógica:
 * el juego solo emite eventos y este módulo los traduce.
 */
export interface SteamBridge {
  readonly available: boolean
  unlockAchievement(id: string): void
  syncCloudSave(data: unknown): void
}

class SteamBridgeStub implements SteamBridge {
  readonly available = false
  private lastSync = 0

  unlockAchievement(id: string): void {
    // TODO(Steam): ipc → main → steamworks.achievement.activate(id)
    if (import.meta.env.DEV) console.info(`[steam:stub] unlockAchievement(${id})`)
  }

  syncCloudSave(data: unknown): void {
    // TODO(Steam): Steam Cloud (remoteStorage). Limitado a 1 vez por minuto para no saturar.
    const now = Date.now()
    if (now - this.lastSync < 60_000) return
    this.lastSync = now
    if (import.meta.env.DEV) console.info('[steam:stub] syncCloudSave', JSON.stringify(data).length, 'bytes')
  }
}

export function createSteamBridge(): SteamBridge {
  return new SteamBridgeStub()
}
