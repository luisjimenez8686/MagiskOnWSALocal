import type { AmberFrontierApi } from '../../shared/ipc'

declare global {
  interface Window {
    /** Expuesta por electron/preload.ts. Ausente si se abre en un navegador normal. */
    readonly amberFrontier?: AmberFrontierApi
  }
}

export {}
