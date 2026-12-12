import { app, screen, type Display } from 'electron'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Preferencia de monitor del overlay (proceso principal). Se guarda en userData/display.json:
 * un solo número, leído al arrancar y escrito solo cuando el usuario cambia de monitor.
 */
let preferredId: number | null = null

function prefsPath(): string {
  return path.join(app.getPath('userData'), 'display.json')
}

export function loadDisplayPreference(): void {
  try {
    const raw: unknown = JSON.parse(fs.readFileSync(prefsPath(), 'utf8'))
    const id = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>)['displayId'] : null
    preferredId = typeof id === 'number' && Number.isFinite(id) ? id : null
  } catch {
    preferredId = null
  }
}

export function setDisplayPreference(id: number): void {
  preferredId = id
  try {
    fs.writeFileSync(prefsPath(), JSON.stringify({ displayId: id }))
  } catch {
    /* sin permisos de escritura: la preferencia dura hasta cerrar */
  }
}

/** Monitor elegido; si se desconectó, el principal. */
export function targetDisplay(): Display {
  const all = screen.getAllDisplays()
  return all.find((d) => d.id === preferredId) ?? screen.getPrimaryDisplay()
}

export function displayLabel(d: Display, index: number): string {
  const primary = d.id === screen.getPrimaryDisplay().id ? ' · principal' : ''
  return `Monitor ${index + 1} (${d.size.width}x${d.size.height})${primary}`
}
