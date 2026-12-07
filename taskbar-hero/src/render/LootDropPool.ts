import type { LootDrop, LootDropFx } from '../game/graphics/LootDropFx'
import type { Rarity } from '../game/items/ItemCatalog'

/** Color del haz de cada rareza Épica o superior (las demás no caen al suelo). */
const BEAM: Partial<Record<Rarity, string>> = {
  epic: '#a855f7',
  legendary: '#f59e0b',
  mythic: '#f43f5e',
  celestial: '#22d3ee',
}

/**
 * Botín físico en el suelo: gema pixel art con contorno que rebota, haz fino de su rareza mientras
 * espera y brillo al recogerla. Solo dibujo (el hit-test vive en `LootDropFx`).
 */
export function drawLootDrops(ctx: CanvasRenderingContext2D, fx: LootDropFx, time: number): void {
  for (const d of fx.slots) {
    if (!d.active) continue
    drawDrop(ctx, d, time)
  }
  ctx.globalAlpha = 1
}

function drawDrop(ctx: CanvasRenderingContext2D, d: LootDrop, time: number): void {
  const color = BEAM[d.rarity] ?? d.color
  const collecting = d.collected >= 0
  const alpha = collecting ? Math.max(0, 1 - d.collected / 0.45) : 1
  const x = Math.round(d.x)
  const landed = d.bounces >= 3 && !collecting
  // Flotación suave en el suelo.
  const bob = landed ? Math.round(Math.sin(time * 4 + d.x) * 1) : 0
  const y = Math.round(d.y) - 3 + bob
  // Haz fino de la rareza (hasta que se recoge).
  if (!collecting) {
    const h = 40
    const flicker = Math.floor(time * 10) % 2
    ctx.globalAlpha = 0.22
    ctx.fillStyle = color
    ctx.fillRect(x - 2, y - h, 5, h)
    ctx.globalAlpha = 0.6
    ctx.fillRect(x - flicker, y - h, 1 + flicker, h)
  }
  // Sombra.
  if (!collecting) {
    ctx.globalAlpha = 0.35
    ctx.fillStyle = '#000000'
    ctx.fillRect(x - 3, Math.round(d.groundY), 7, 1)
  }
  // Gema 7x7 en rombo con contorno oscuro y brillo blanco.
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#1c1208'
  ctx.fillRect(x - 1, y - 8, 3, 1)
  ctx.fillRect(x - 2, y - 7, 5, 1)
  ctx.fillRect(x - 3, y - 6, 7, 3)
  ctx.fillRect(x - 2, y - 3, 5, 1)
  ctx.fillRect(x - 1, y - 2, 3, 1)
  ctx.fillStyle = color
  ctx.fillRect(x - 1, y - 7, 3, 1)
  ctx.fillRect(x - 2, y - 6, 5, 3)
  ctx.fillRect(x - 1, y - 3, 3, 1)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(x - 1, y - 6, 1, 1)
  // Destello en cruz que parpadea.
  if (landed && Math.floor(time * 3 + d.x) % 3 === 0) {
    ctx.fillRect(x + 3, y - 10, 1, 3)
    ctx.fillRect(x + 2, y - 9, 3, 1)
  }
}
