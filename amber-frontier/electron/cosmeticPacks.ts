import { app, ipcMain, shell, type BrowserWindow } from 'electron'
import fs from 'node:fs/promises'
import path from 'node:path'
import { PACK } from '../src/game/config'
import { parsePack, writePack } from '../src/game/packs/PackSchema'
import { SAMPLE_PACK } from '../src/game/packs/samplePack'
import { IpcChannel, type PackFileInfo } from '../shared/ipc'

/**
 * (L5·10) Paquetes cosméticos: archivos `.json` sueltos en `userData/packs/`. El renderer no manda rutas: solo pide la lista
 * o que se abra la carpeta. Aquí se leen los archivos normales (ni enlaces, ni subcarpetas, ni nada que al resolverse caiga
 * fuera), con tope de número y tamaño, y se comprueban contra el esquema cerrado de `PackSchema`; lo que se entrega es el
 * paquete vuelto a escribir por el propio juego, nunca el texto original. Nada de lo que hay dentro se ejecuta.
 *
 * Steam Workshop: `packFolders` devolverá además la carpeta de cada suscripción; el resto no cambia.
 */
const NAME = /^[\p{L}\p{N}][\p{L}\p{N} _.-]{0,63}\.json$/iu
const SAMPLE_NAME = 'helechal.json'

const packsDir = (): string => path.join(app.getPath('userData'), 'packs')
const packFolders = (): readonly string[] => [packsDir()]

/** Lee un archivo de la carpeta, o dice por qué no. */
async function readOne(root: string, file: string): Promise<PackFileInfo> {
  const full = path.join(root, file)
  try {
    const link = await fs.lstat(full)
    if (!link.isFile() || path.dirname(await fs.realpath(full)) !== root) return { file, text: null, error: 'read', at: '' }
    if (link.size > PACK.maxBytes) return { file, text: null, error: 'size', at: '' }
    const r = parsePack(await fs.readFile(full, 'utf8'))
    return r.ok ? { file, text: writePack(r.pack), error: null, at: '' } : { file, text: null, error: r.error, at: r.at }
  } catch {
    return { file, text: null, error: 'read', at: '' }
  }
}

export async function listPacks(folders: readonly string[] = packFolders()): Promise<PackFileInfo[]> {
  const out: PackFileInfo[] = []
  for (const dir of folders) {
    let names: string[]
    let root: string
    try {
      root = await fs.realpath(dir)
      names = (await fs.readdir(root)).filter((n) => NAME.test(n) && !n.includes('..')).sort()
    } catch {
      continue // La carpeta aún no existe: no hay paquetes.
    }
    for (const n of names) {
      if (out.length >= PACK.maxFiles) return out
      out.push(await readOne(root, n))
    }
  }
  return out
}

/** Abre la carpeta en el explorador. La primera vez la crea, con un paquete de muestra que enseña el formato. */
async function openFolder(): Promise<boolean> {
  const dir = packsDir()
  try {
    const made = await fs.mkdir(dir, { recursive: true })
    if (made !== undefined) await fs.writeFile(path.join(dir, SAMPLE_NAME), `${JSON.stringify(SAMPLE_PACK, null, 2)}\n`, { flag: 'wx' })
    return (await shell.openPath(dir)) === ''
  } catch {
    return false
  }
}

export function registerCosmeticPacks(getWindow: () => BrowserWindow | null): void {
  const mine = (sender: Electron.WebContents): boolean => getWindow()?.webContents === sender
  ipcMain.handle(IpcChannel.PacksList, async (event) => (mine(event.sender) ? listPacks() : []))
  ipcMain.handle(IpcChannel.PacksOpen, async (event) => mine(event.sender) && (await openFolder()))
}
