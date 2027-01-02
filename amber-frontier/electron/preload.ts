import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { isLocale } from '../src/i18n/types'
import {
  IpcChannel,
  isSaveSlot,
  isSteamStatus,
  isTrayPref,
  isWindowAction,
  parseCursorSpot,
  parseExtraKeys,
  parsePackFiles,
  parsePresence,
  parseSystemInfo,
  sanitizeWindowPrefs,
  type TrayPref,
  STEAM_OFFLINE,
  type MainSettings,
  type SaveImportResult,
  type SaveLoadResult,
  type SaveWriteResult,
  type AmberFrontierApi,
} from '../shared/ipc'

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
    slot: isSaveSlot(o['slot']) ? o['slot'] : 1,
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

const api: AmberFrontierApi = {
  setInteractive(interactive) {
    ipcRenderer.send(IpcChannel.SetInteractive, interactive === true)
  },
  setKeyboard(on) {
    ipcRenderer.send(IpcChannel.SetKeyboard, on === true)
  },
  onCursor: (listener) => subscribe(IpcChannel.Cursor, parseCursorSpot, listener),
  windowAction(action) {
    if (isWindowAction(action)) ipcRenderer.send(IpcChannel.WindowAction, action)
  },
  syncSettings(settings: MainSettings) {
    ipcRenderer.send(IpcChannel.SyncSettings, {
      muted: settings.muted === true,
      activityEnabled: settings.activityEnabled === true,
      openAtLogin: settings.openAtLogin === true,
      locale: isLocale(settings.locale) ? settings.locale : 'es',
      window: sanitizeWindowPrefs(settings.window),
    })
  },
  onSetPaused: (listener) => subscribe(IpcChannel.SetPaused, (p) => p === true, listener),
  onSetMuted: (listener) => subscribe(IpcChannel.SetMuted, (p) => p === true, listener),
  onActivityPulse: (listener) => subscribe(IpcChannel.ActivityPulse, () => undefined, () => listener()),
  onSetHidden: (listener) => subscribe(IpcChannel.SetHidden, (p) => p === true, listener),
  copyImage: async (url) => (await ipcRenderer.invoke(IpcChannel.CopyImage, String(url))) === true,
  savePng: async (url, name) => (await ipcRenderer.invoke(IpcChannel.SavePng, String(url), String(name))) === true,
  pickMusicFiles: async () => {
    const r: unknown = await ipcRenderer.invoke(IpcChannel.MusicPickFiles)
    return Array.isArray(r) ? r.filter((p): p is string => typeof p === 'string') : []
  },
  readMusicFile: async (path) => {
    const r: unknown = await ipcRenderer.invoke(IpcChannel.MusicReadFile, String(path))
    return r instanceof Uint8Array ? r : null
  },
  listPacks: async () => parsePackFiles(await ipcRenderer.invoke(IpcChannel.PacksList)),
  openPacksFolder: async () => (await ipcRenderer.invoke(IpcChannel.PacksOpen)) === true,
  onPomodoroKey: (listener) => subscribe(IpcChannel.PomodoroKey, () => undefined, () => listener()),
  onShotKey: (listener) => subscribe(IpcChannel.ShotKey, () => undefined, () => listener()),
  onExtraKeyStatus: (listener) => subscribe(IpcChannel.ExtraKeyStatus, parseExtraKeys, listener),
  saveShot: async (url, kind) => (await ipcRenderer.invoke(IpcChannel.SaveShot, String(url), kind)) === true,
  exportCsv: async (rows) => (await ipcRenderer.invoke(IpcChannel.ExportCsv, Array.isArray(rows) ? rows.map((r) => r.map(String)) : [])) === true,
  onMusicToggle: (listener) => subscribe(IpcChannel.MusicToggle, () => undefined, () => listener()),
  onTrayPref: (listener) =>
    subscribe<TrayPref | null>(IpcChannel.TrayPref, (p) => (isTrayPref(p) ? p : null), (p) => {
      if (p) listener(p)
    }),
  onDuckKeyStatus: (listener) => subscribe(IpcChannel.DuckKeyStatus, (p) => p === true, listener),
  onMeetingKeyStatus: (listener) => subscribe(IpcChannel.MeetingKeyStatus, (p) => p === true, listener),
  isOnBattery: async () => (await ipcRenderer.invoke(IpcChannel.PowerGet)) === true,
  onPowerChange: (listener) => subscribe(IpcChannel.PowerChanged, (p) => p === true, listener),
  presence: async () => parsePresence(await ipcRenderer.invoke(IpcChannel.PresenceGet)),
  onPresence: (listener) =>
    subscribe(IpcChannel.PresenceChanged, parsePresence, (r) => {
      if (r) listener(r)
    }),
  notifyPomodoro() {
    ipcRenderer.send(IpcChannel.PomodoroNotify)
  },
  loadSave: async () => toLoadResult(await ipcRenderer.invoke(IpcChannel.SaveLoad)),
  writeSave: async (slot, json) => toWriteResult(await ipcRenderer.invoke(IpcChannel.SaveWrite, slot, String(json))),
  writeSaveSync: (slot, json) => toWriteResult(ipcRenderer.sendSync(IpcChannel.SaveWriteSync, slot, String(json))),
  saveSlots: async () => {
    const r: unknown = await ipcRenderer.invoke(IpcChannel.SaveSlots)
    return Array.isArray(r) ? r.map(toLoadResult) : []
  },
  selectSlot: async (slot) => (await ipcRenderer.invoke(IpcChannel.SaveSelect, slot)) === true,
  archiveSlot: async (slot) => (await ipcRenderer.invoke(IpcChannel.SaveArchive, slot)) === true,
  exportSave: async (json) => toWriteResult(await ipcRenderer.invoke(IpcChannel.SaveExport, String(json))),
  importSave: async () => toImportResult(await ipcRenderer.invoke(IpcChannel.SaveImport)),
  steamStatus: async () => {
    const r: unknown = await ipcRenderer.invoke(IpcChannel.SteamStatus)
    return isSteamStatus(r) ? { available: r.available, personaName: r.personaName, cloudEnabled: r.cloudEnabled, cloudSyncedAt: r.cloudSyncedAt, cloudFailed: r.cloudFailed } : STEAM_OFFLINE
  },
  systemInfo: async () => parseSystemInfo(await ipcRenderer.invoke(IpcChannel.SystemInfo)),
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
  steamSetStats(stats) {
    const clean: Record<string, number> = {}
    for (const [k, v] of Object.entries(stats)) clean[String(k)] = Number(v)
    ipcRenderer.send(IpcChannel.SteamSetStats, clean)
  },
}

contextBridge.exposeInMainWorld('amberFrontier', api)
