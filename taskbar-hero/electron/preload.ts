import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import {
  IpcChannel,
  isTwitchCommand,
  type MainSettings,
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
  onTwitchCommand: (listener) =>
    subscribe(IpcChannel.TwitchCommand, toCommand, (cmd) => {
      if (cmd) listener(cmd)
    }),
}

contextBridge.exposeInMainWorld('taskbarHero', api)
