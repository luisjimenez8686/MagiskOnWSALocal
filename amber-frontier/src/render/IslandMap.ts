import { ISLAND } from '../game/config'
import { ISLAND_LENGTH, mod, type Island } from '../game/world/Island'
import { iconCanvas } from './IconArt'

/** Tamaño (px) de la isla en pequeño y de los iconos de sus guaridas. */
export const ISLE_MAP_W = 204
export const ISLE_MAP_H = 18
export const ISLE_ICON = 16

/**
 * La isla en pequeño, de punta a punta: el camino, los parajes, el embarcadero, la mina, el helipuerto y las guaridas. `now` = región a la que se
 * va (encendida; −1 = ninguna) y `cleared` = máscara de las ya exploradas (apagadas). La maravilla es un rombo dorado:
 * hueco hasta que se ve (`seen`). Con `forks`, también las vetas de ámbar y los miradores.
 */
export function paintIslandMap(canvas: HTMLCanvasElement, isle: Island, now: number, cleared: number, seen: boolean, forks: boolean): void {
  const g = canvas.getContext('2d')
  if (!g) return
  const W = ISLE_MAP_W
  const H = ISLE_MAP_H
  const at = (x: number): number => Math.round((mod(x, ISLAND_LENGTH) / ISLAND_LENGTH) * W)
  g.clearRect(0, 0, W, H)
  g.fillStyle = '#5b4a36'
  g.fillRect(0, H - 3, W, 1)
  g.fillStyle = '#c9a86a'
  for (const m of isle.marks) g.fillRect(at(m.x + m.w / 2), H - 4, 1, 2)
  if (forks) for (const f of isle.forks) {
    // La veta, una pepita en el suelo; el mirador, su tarima.
    const v = at(f.vein)
    g.fillStyle = '#f59e0b'
    g.fillRect(v - 1, H - 5, 3, 2)
    g.fillStyle = '#fff3c4'
    g.fillRect(v, H - 5, 1, 1)
    const d = at(f.lookout)
    g.fillStyle = '#d9a566'
    g.fillRect(d - 2, H - 7, 5, 1)
    g.fillStyle = '#8a5a34'
    g.fillRect(d - 1, H - 6, 1, 3)
    g.fillRect(d + 1, H - 6, 1, 3)
  }
  // El embarcadero, un banderín azul al principio de todo.
  const h = at(isle.harborX + ISLAND.harbor.w / 2)
  g.fillStyle = '#e7e5e4'
  g.fillRect(h, H - 12, 1, 10)
  g.fillStyle = '#38bdf8'
  g.fillRect(h + 1, H - 12, 5, 4)
  // La mina: el castillete sobre su boca.
  const m = at(isle.mineX)
  g.fillStyle = '#c89048'
  g.fillRect(m - 2, H - 10, 1, 8)
  g.fillRect(m + 2, H - 10, 1, 8)
  g.fillRect(m - 2, H - 7, 5, 1)
  g.fillStyle = '#e2e8f0'
  g.fillRect(m - 1, H - 12, 3, 3)
  g.fillStyle = '#0c0a14'
  g.fillRect(m, H - 11, 1, 1)
  g.fillRect(m - 1, H - 4, 3, 3)
  // El helipuerto: la diana y, encima, el rotor.
  const p = at(isle.padX)
  g.fillStyle = '#e2e8f0'
  g.fillRect(p - 3, H - 9, 7, 1)
  g.fillStyle = '#e8a33d'
  g.fillRect(p - 1, H - 8, 4, 3)
  g.fillRect(p - 3, H - 7, 2, 1)
  g.fillStyle = '#fde047'
  g.fillRect(p - 3, H - 4, 7, 1)
  // La maravilla.
  const q = at(isle.wonder.x + isle.wonder.w / 2)
  for (let j = -4; j <= 4; j++) {
    const r = 4 - Math.abs(j)
    g.fillStyle = '#3b2a10'
    g.fillRect(q - r - 1, H - 8 + j, r * 2 + 3, 1)
  }
  for (let j = -3; j <= 3; j++) {
    const r = 3 - Math.abs(j)
    g.fillStyle = '#fde047'
    g.fillRect(q - r, H - 8 + j, r * 2 + 1, 1)
    if (r < 1) continue
    g.fillStyle = seen ? '#fff7c2' : '#3b2a10'
    g.fillRect(q - r + 1, H - 8 + j, seen ? r : r * 2 - 1, 1)
  }
  for (let n = 0; n < ISLAND.regions; n++) {
    const x = Math.max(0, Math.min(W - ISLE_ICON, at(isle.lairAt(n) + 160) - ISLE_ICON / 2))
    g.globalAlpha = n === now || now < 0 ? 1 : (cleared >> n) & 1 ? 0.35 : 0.75
    g.drawImage(iconCanvas(`dest_${isle.lairKind(n)}`), x, 0)
    g.globalAlpha = 1
    if (n !== now) continue
    g.fillStyle = '#fbbf24'
    g.fillRect(x + 1, H - 2, ISLE_ICON - 2, 2)
  }
}
