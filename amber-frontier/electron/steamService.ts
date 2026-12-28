import { app, ipcMain, type BrowserWindow } from 'electron'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import {
  IpcChannel,
  STEAM_API_NAME_RE,
  STEAM_MAX_STATS,
  STEAM_OFFLINE,
  STEAM_PRESENCE_KEY_RE,
  STEAM_PRESENCE_MAX_KEYS,
  STEAM_PRESENCE_MAX_VALUE,
  STEAM_STAT_MAX,
  type SteamStatusInfo,
} from '../shared/ipc'

/**
 * Steamworks (steamworks.js) en el proceso principal, con degradación elegante: sin Steam abierto,
 * sin binario nativo (Linux/macOS sin SDK, build de itch.io, portable) o con cualquier error, el
 * juego sigue en modo offline silencioso. Ninguna función de este módulo lanza excepciones.
 *
 * Steam Overlay: NO se activa (`electronEnableSteamOverlay`). La ventana es transparente, con
 * click-through y a 30 FPS; el overlay obliga a repintar cada frame y rompe la transparencia en Windows.
 */

/** AppID de desarrollo: Spacewar (480), el AppID de pruebas público de Valve. */
export const STEAM_DEV_APP_ID = 480
/**
 * AppID real del juego en Steamworks Partner. `null` hasta tenerlo: las builds empaquetadas solo
 * activan Steam si se define aquí o con la variable de entorno STEAM_APP_ID.
 */
export const STEAM_RELEASE_APP_ID: number | null = null

/** Subconjunto tipado de steamworks.js que usamos (el módulo se carga con require dinámico). */
interface SteamClient {
  achievement: { activate(name: string): boolean; isActivated(name: string): boolean }
  cloud: {
    isEnabledForAccount(): boolean
    isEnabledForApp(): boolean
    readFile(name: string): string
    writeFile(name: string, content: string): boolean
    deleteFile(name: string): boolean
    fileExists(name: string): boolean
  }
  localplayer: {
    getSteamId(): { steamId64: bigint }
    getName(): string
    setRichPresence(key: string, value?: string | null): void
  }
  stats: { getInt(name: string): number | null; setInt(name: string, value: number): boolean; store(): boolean }
}

interface SteamworksModule {
  init(appId?: number): SteamClient
}

let client: SteamClient | null = null
let steamId: string | null = null
let personaName: string | null = null
/** (L3·48) Estado de Steam Cloud para Ajustes. */
let cloudSyncedAt: number | null = null
let cloudFailed = false
/** Claves de Rich Presence puestas (para borrarlas). */
const presenceKeys = new Set<string>()

function parseAppId(v: unknown): number | null {
  const n = typeof v === 'string' ? Number(v.trim()) : typeof v === 'number' ? v : NaN
  return Number.isInteger(n) && n > 0 ? n : null
}

/** STEAM_APP_ID (entorno) → constante de release → en desarrollo, steam_appid.txt o 480. */
export function resolveAppId(): number | null {
  const fromEnv = parseAppId(process.env['STEAM_APP_ID'])
  if (fromEnv) return fromEnv
  if (STEAM_RELEASE_APP_ID) return STEAM_RELEASE_APP_ID
  if (app.isPackaged) return null
  try {
    const fromFile = parseAppId(fs.readFileSync(path.join(app.getAppPath(), 'steam_appid.txt'), 'utf8'))
    if (fromFile) return fromFile
  } catch {
    /* sin archivo: AppID de pruebas */
  }
  return STEAM_DEV_APP_ID
}

function safe<T>(fallback: T, fn: (c: SteamClient) => T): T {
  if (!client) return fallback
  try {
    return fn(client)
  } catch (err) {
    console.warn('[steam]', err instanceof Error ? err.message : err)
    return fallback
  }
}

/** Arranca Steamworks. Devuelve true si Steam está disponible. Nunca lanza. */
export function initSteam(): boolean {
  if (client) return true
  const appId = resolveAppId()
  if (!appId) {
    console.info('[steam] sin AppID configurado: modo offline')
    return false
  }
  try {
    const req = createRequire(__filename)
    const mod = req('steamworks.js') as SteamworksModule
    client = mod.init(appId)
    steamId = client.localplayer.getSteamId().steamId64.toString()
    personaName = client.localplayer.getName()
    console.info(`[steam] conectado (AppID ${appId}) como ${personaName}`)
    return true
  } catch (err) {
    client = null
    steamId = null
    personaName = null
    console.info('[steam] no disponible, modo offline:', err instanceof Error ? err.message : err)
    return false
  }
}

export const steamService = {
  get isAvailable(): boolean {
    return client !== null
  },
  get steamId(): string | null {
    return steamId
  },
  get personaName(): string | null {
    return personaName
  },

  unlockAchievement(apiName: string): boolean {
    if (!STEAM_API_NAME_RE.test(apiName)) return false
    return safe(false, (c) => {
      if (c.achievement.isActivated(apiName)) return true
      const ok = c.achievement.activate(apiName)
      if (ok) c.stats.store()
      return ok
    })
  },

  isAchievementUnlocked(apiName: string): boolean {
    if (!STEAM_API_NAME_RE.test(apiName)) return false
    return safe(false, (c) => c.achievement.isActivated(apiName))
  },

  setRichPresence(key: string, value: string): void {
    if (!STEAM_PRESENCE_KEY_RE.test(key)) return
    safe(undefined, (c) => {
      c.localplayer.setRichPresence(key, value.slice(0, STEAM_PRESENCE_MAX_VALUE))
      presenceKeys.add(key)
    })
  },

  clearRichPresence(): void {
    safe(undefined, (c) => {
      for (const key of presenceKeys) c.localplayer.setRichPresence(key, null)
      presenceKeys.clear()
    })
  },

  cloudIsEnabled(): boolean {
    return safe(false, (c) => c.cloud.isEnabledForAccount() && c.cloud.isEnabledForApp())
  },

  cloudWrite(filename: string, content: string): boolean {
    if (!this.cloudIsEnabled()) return false
    const ok = safe(false, (c) => c.cloud.writeFile(filename, content))
    cloudFailed = !ok
    if (ok) cloudSyncedAt = Date.now()
    return ok
  },

  /** (L5·92) Quita un archivo de la nube (una partida archivada). */
  cloudDelete(filename: string): boolean {
    if (!this.cloudIsEnabled()) return false
    return safe(false, (c) => c.cloud.fileExists(filename) && c.cloud.deleteFile(filename))
  },

  cloudRead(filename: string): string | null {
    if (!this.cloudIsEnabled()) return null
    const text = safe(null, (c) => (c.cloud.fileExists(filename) ? c.cloud.readFile(filename) : null))
    if (text !== null) cloudSyncedAt = Date.now()
    return text
  },

  /**
   * (L3·48) Sube las estadísticas que crecieron. Steam manda: un valor menor que el ya guardado se ignora
   * y una estadística no dada de alta en Partner (getInt → null) no interrumpe las demás.
   */
  setStats(stats: ReadonlyMap<string, number>): number {
    return safe(0, (c) => {
      let changed = 0
      for (const [name, value] of stats) {
        const cur = c.stats.getInt(name)
        if (cur !== null && value > cur && c.stats.setInt(name, value)) changed++
      }
      if (changed > 0) c.stats.store()
      return changed
    })
  },

  status(): SteamStatusInfo {
    if (!client) return STEAM_OFFLINE
    return { available: true, personaName, cloudEnabled: this.cloudIsEnabled(), cloudSyncedAt, cloudFailed }
  },
}

/** IPC de Steam. Solo atiende a nuestra ventana; payloads validados. */
export function registerSteamIpc(getWindow: () => BrowserWindow | null): void {
  const fromOverlay = (event: { sender: Electron.WebContents }): boolean => {
    const win = getWindow()
    return win !== null && !win.isDestroyed() && event.sender === win.webContents
  }

  ipcMain.handle(IpcChannel.SteamStatus, (event): SteamStatusInfo => (fromOverlay(event) ? steamService.status() : STEAM_OFFLINE))

  ipcMain.on(IpcChannel.SteamUnlockAchievement, (event, apiName: unknown) => {
    if (!fromOverlay(event) || typeof apiName !== 'string') return
    steamService.unlockAchievement(apiName)
  })

  ipcMain.on(IpcChannel.SteamSyncAchievements, (event, list: unknown) => {
    if (!fromOverlay(event) || !Array.isArray(list) || !steamService.isAvailable) return
    let unlocked = 0
    for (const apiName of list.slice(0, 200)) {
      if (typeof apiName === 'string' && !steamService.isAchievementUnlocked(apiName) && steamService.unlockAchievement(apiName)) unlocked++
    }
    if (unlocked > 0) console.info(`[steam] ${unlocked} logros sincronizados retroactivamente`)
  })

  ipcMain.on(IpcChannel.SteamSetStats, (event, payload: unknown) => {
    if (!fromOverlay(event) || !steamService.isAvailable || typeof payload !== 'object' || payload === null) return
    const clean = new Map<string, number>()
    for (const [name, v] of Object.entries(payload as Record<string, unknown>)) {
      if (clean.size >= STEAM_MAX_STATS) break
      if (STEAM_API_NAME_RE.test(name) && typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= STEAM_STAT_MAX) clean.set(name, v)
    }
    steamService.setStats(clean)
  })

  ipcMain.on(IpcChannel.SteamSetRichPresence, (event, payload: unknown) => {
    if (!fromOverlay(event) || !steamService.isAvailable || typeof payload !== 'object' || payload === null) return
    const o = payload as Record<string, unknown>
    if (typeof o['statusText'] !== 'string') return
    steamService.setRichPresence('status', o['statusText'])
    const details = o['details']
    if (typeof details !== 'object' || details === null) return
    let n = 0
    for (const [k, v] of Object.entries(details as Record<string, unknown>)) {
      if (n++ >= STEAM_PRESENCE_MAX_KEYS) break
      if (typeof v === 'string') steamService.setRichPresence(k, v)
    }
  })
}
