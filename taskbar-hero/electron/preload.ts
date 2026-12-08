import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { isLocale } from '../src/i18n/types'
import {
  IpcChannel,
  isSteamStatus,
  isTwitchCommand,
  STEAM_OFFLINE,
  type MainSettings,
  type SaveImportResult,
  type SaveLoadResult,
  type SaveWriteResult,
  type TaskbarHeroApi,
  type TwitchChatCommand,
  type TwitchState,
  type TwitchStatus,
} from '../shared/ipc'

const TWITCH_STATES: readonly TwitchState[] = ['disconnected', 'connecting', 'connected', 'error']

function toStatus(p: unknown): TwitchStatus {
  const o = typeof p === 'object' && p !== null ? (p as Record<string, unknown>) : {}
  const state = TWITCH_STATES.find((s) => s === o['state']) ?? 'disconnected'
  return {
    state,
    channel: typeof o['channel'] === 'string' ? o['channel'] : null,
    message: typeof o['message'] === 'string' ? o['message'] : null,
  }
}

function toCommand(p: unknown): TwitchChatCommand | null {
  const o = typeof p === 'object' && p !== null ? (p as Record<string, unknown>) : {}
  const user = o['user']
  const command = o['command']
  if (typeof user !== 'string' || !isTwitchCommand(command)) return null
  return { user: user.slice(0, 25), command }
}

function asRecord(p: unknown): Record<string, unknown> {
  return typeof p === 'object' && p !== null ? (p as Record<string, unknown>) : {}
}

function optError(o: Record<string, unknown>): { error?: string } {
  return typeof o['error'] === 'string' ? { error: o['error'] } : {}
}

function toLoadResult(p: unknown): SaveLoadResult {
  const o = asRecord(p)
  return {
    ok: o['ok'] === true,
    data: typeof o['data'] === 'string' ? o['data'] : null,
    ...(o['recoveredFromBackup'] === true ? { recoveredFromBackup: true } : {}),
    ...optError(o),
  }
}

function toWriteResult(p: unknown): SaveWriteResult {
  const o = asRecord(p)
  return { ok: o['ok'] === true, ...(o['canceled'] === true ? { canceled: true } : {}), ...optError(o) }
}

function toImportResult(p: unknown): SaveImportResult {
  const o = asRecord(p)
  return {
    ok: o['ok'] === true,
    data: typeof o['data'] === 'string' ? o['data'] : null,
    ...(o['canceled'] === true ? { canceled: true } : {}),
    ...optError(o),
  }
}

function subscribe<T>(channel: string, map: (payload: unknown) => T, listener: (value: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, payload: unknown): void => listener(map(payload))
  ipcRenderer.on(channel, handler)
  return () => {
    ipcRenderer.removeListener(channel, handler)
  }
}

const api: TaskbarHeroApi = {
  setInteractive(interactive) {
    ipcRenderer.send(IpcChannel.SetInteractive, interactive === true)
  },
  syncSettings(settings: MainSettings) {
    ipcRenderer.send(IpcChannel.SyncSettings, {
      muted: settings.muted === true,
      activityEnabled: settings.activityEnabled === true,
      openAtLogin: settings.openAtLogin === true,
      locale: isLocale(settings.locale) ? settings.locale : 'es',
    })
  },
  onSetPaused: (listener) => subscribe(IpcChannel.SetPaused, (p) => p === true, listener),
  onSetMuted: (listener) => subscribe(IpcChannel.SetMuted, (p) => p === true, listener),
  onActivityPulse: (listener) => subscribe(IpcChannel.ActivityPulse, () => undefined, () => listener()),
  onSetHidden: (listener) => subscribe(IpcChannel.SetHidden, (p) => p === true, listener),
  copyImage: async (url) => (await ipcRenderer.invoke(IpcChannel.CopyImage, String(url))) === true,
  savePng: async (url, name) => (await ipcRenderer.invoke(IpcChannel.SavePng, String(url), String(name))) === true,
  twitchConnect(channel) {
    ipcRenderer.send(IpcChannel.TwitchConnect, String(channel))
  },
  twitchDisconnect() {
    ipcRenderer.send(IpcChannel.TwitchDisconnect)
  },
  onTwitchStatus: (listener) => subscribe(IpcChannel.TwitchStatus, toStatus, listener),
  pickMusicFiles: async () => {
    const r: unknown = await ipcRenderer.invoke(IpcChannel.MusicPickFiles)
    return Array.isArray(r) ? r.filter((p): p is string => typeof p === 'string') : []
  },
  readMusicFile: async (path) => {
    const r: unknown = await ipcRenderer.invoke(IpcChannel.MusicReadFile, String(path))
    return r instanceof Uint8Array ? r : null
  },
  onMusicToggle: (listener) => subscribe(IpcChannel.MusicToggle, () => undefined, () => listener()),
  loadSave: async () => toLoadResult(await ipcRenderer.invoke(IpcChannel.SaveLoad)),
  writeSave: async (json) => toWriteResult(await ipcRenderer.invoke(IpcChannel.SaveWrite, String(json))),
  writeSaveSync: (json) => toWriteResult(ipcRenderer.sendSync(IpcChannel.SaveWriteSync, String(json))),
  exportSave: async (json) => toWriteResult(await ipcRenderer.invoke(IpcChannel.SaveExport, String(json))),
  importSave: async () => toImportResult(await ipcRenderer.invoke(IpcChannel.SaveImport)),
  steamStatus: async () => {
    const r: unknown = await ipcRenderer.invoke(IpcChannel.SteamStatus)
    return isSteamStatus(r) ? { available: r.available, personaName: r.personaName, cloudEnabled: r.cloudEnabled } : STEAM_OFFLINE
  },
  steamUnlockAchievement(apiName) {
    ipcRenderer.send(IpcChannel.SteamUnlockAchievement, String(apiName))
  },
  steamSyncAchievements(apiNames) {
    ipcRenderer.send(IpcChannel.SteamSyncAchievements, Array.isArray(apiNames) ? apiNames.map(String).slice(0, 200) : [])
  },
  steamSetRichPresence(presence) {
    const details: Record<string, string> = {}
    for (const [k, v] of Object.entries(presence.details ?? {})) details[String(k)] = String(v)
    ipcRenderer.send(IpcChannel.SteamSetRichPresence, { statusText: String(presence.statusText), details })
  },
  onTwitchCommand: (listener) =>
    subscribe(IpcChannel.TwitchCommand, toCommand, (cmd) => {
      if (cmd) listener(cmd)
    }),
}

contextBridge.exposeInMainWorld('taskbarHero', api)
