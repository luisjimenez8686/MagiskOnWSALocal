import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IpcChannel, type TaskbarHeroApi } from '../shared/ipc'

const api: TaskbarHeroApi = {
  setInteractive(interactive) {
    ipcRenderer.send(IpcChannel.SetInteractive, interactive === true)
  },
  onSetPaused(listener) {
    const handler = (_event: IpcRendererEvent, paused: unknown): void => {
      listener(paused === true)
    }
    ipcRenderer.on(IpcChannel.SetPaused, handler)
    return () => {
      ipcRenderer.removeListener(IpcChannel.SetPaused, handler)
    }
  },
}

contextBridge.exposeInMainWorld('taskbarHero', api)
