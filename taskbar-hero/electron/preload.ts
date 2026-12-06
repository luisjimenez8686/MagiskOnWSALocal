import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IpcChannel, type MainSettings, type TaskbarHeroApi } from '../shared/ipc'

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
}

contextBridge.exposeInMainWorld('taskbarHero', api)
