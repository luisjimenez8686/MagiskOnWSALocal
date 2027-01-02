import { screen, type BrowserWindow } from 'electron'
import { IpcChannel, type CursorSpot } from '../shared/ipc'

/** Cada cuánto se mira dónde está el ratón (ms). */
const EVERY_MS = 50
/** El ratón, fuera de la ventana. */
const OUTSIDE = -1

/**
 * Mientras la ventana deja pasar los clics solo se entera del ratón por los movimientos que le reenvía el sistema. Si alguno se
 * pierde (Windows retira el reenvío cuando va muy cargado, o la ventana cambió de tamaño bajo una flecha quieta), un botón podía
 * quedarse sin hacer caso. Por eso aquí se mira también dónde está la flecha de verdad y se cuenta cuando cambia.
 * Solo la posición, solo sobre la propia ventana y solo para ella: ni se guarda ni sale de aquí.
 */
export class CursorWatch {
  private timer: ReturnType<typeof setInterval> | null = null
  private x = Number.NaN
  private y = Number.NaN

  constructor(
    private readonly window: () => BrowserWindow | null,
    /** La ventana ya recibe el ratón directamente: solo hace falta avisar si se ha ido. */
    private readonly captured: () => boolean,
  ) {}

  /** Con la ventana escondida no hay nada que mirar. */
  run(on: boolean): void {
    this.again()
    if (on === (this.timer !== null)) return
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = on ? setInterval(this.look, EVERY_MS) : null
  }

  /** Algo ha cambiado: en la próxima mirada se cuenta la posición aunque la flecha siga quieta. */
  again(): void {
    this.x = this.y = Number.NaN
  }

  private readonly look = (): void => {
    const win = this.window()
    if (!win || win.isDestroyed()) return
    const at = screen.getCursorScreenPoint()
    const b = win.getBounds()
    const inside = at.x >= b.x && at.y >= b.y && at.x < b.x + b.width && at.y < b.y + b.height
    const x = inside ? at.x - b.x : OUTSIDE
    const y = inside ? at.y - b.y : OUTSIDE
    if (x === this.x && y === this.y) return
    this.x = x
    this.y = y
    if (inside && this.captured()) return
    const spot: CursorSpot | null = inside ? { x, y } : null
    win.webContents.send(IpcChannel.Cursor, spot)
  }
}
