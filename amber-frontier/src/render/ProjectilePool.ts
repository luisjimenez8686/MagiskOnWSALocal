import { GROUND_Y } from '../game/config'
import type { Shot, ShotKind } from '../game/combat/Combat'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import { fill, ooval, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'

/**
 * Pool de proyectiles del combate (24, preasignados en `Squad.shots`): dardo tranquilizante, arco de
 * choque, onda sónica, flash de cámara y burbuja de arpón (Laguna). Los sprites se hornean una vez; el
 * dibujo solo lee el estado de cada proyectil (sin `new` ni cierres en el bucle de 30 FPS).
 */
const SHOT_KINDS: readonly ShotKind[] = ['dart', 'shock_arc', 'sonic_wave', 'camera_flash', 'harpoon_bubble']

export class ProjectilePool {
  private readonly sprites: readonly HTMLCanvasElement[]

  constructor() {
    this.sprites = SHOT_KINDS.map((k) => bake(k))
  }

  draw(ctx: CanvasRenderingContext2D, w: GameWorld, targetY: number): void {
    const shots = w.expedition.squad.shots
    const order = w.formation()
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i]
      if (!s || !s.active) continue
      const id = SPECIALIST_IDS[s.from]
      if (!id) continue
      const slot = order.indexOf(id)
      const x0 = w.specialistX(slot < 0 ? 0 : slot) + 10
      const y0 = GROUND_Y - 30
      this.drawShot(ctx, s, x0, y0, s.to - 18, targetY)
    }
  }

  private drawShot(ctx: CanvasRenderingContext2D, s: Shot, x0: number, y0: number, x1: number, y1: number): void {
    const t = s.t
    const img = this.sprites[SHOT_KINDS.indexOf(s.kind)]
    if (!img) return
    // Trayectoria: el dardo y el arpón van en arco suave; la onda y el arco, rectos.
    const arc = s.kind === 'dart' || s.kind === 'harpoon_bubble' ? Math.sin(t * Math.PI) * 10 : 0
    const x = Math.round(x0 + (x1 - x0) * t)
    const y = Math.round(y0 + (y1 - y0) * t - arc)
    if (s.kind === 'camera_flash') {
      // El flash aparece sobre el objetivo y se desvanece.
      ctx.globalAlpha = Math.max(0, 1 - t)
      ctx.drawImage(img, Math.round(x1 - img.width / 2), Math.round(y1 - img.height / 2))
      ctx.globalAlpha = 1
      return
    }
    if (s.kind === 'sonic_wave') ctx.globalAlpha = Math.max(0.2, 1 - t * 0.6)
    ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height / 2))
    if (s.crit) {
      fill(ctx, x - 1, y - 4, 2, 1, '#fde047')
      fill(ctx, x + 3, y + 2, 1, 1, '#fde047')
    }
    ctx.globalAlpha = 1
    // Chispas de impacto al llegar (estrella de 4 puntas que se abre).
    if (t > 0.78) {
      const k = (t - 0.78) / 0.22
      const r = Math.round(2 + k * (s.crit ? 9 : 6))
      const col = s.crit ? '#fde047' : '#fef3c7'
      const ix = Math.round(x1)
      const iy = Math.round(y1)
      ctx.globalAlpha = 1 - k * 0.7
      fill(ctx, ix - r, iy, r * 2 + 1, 1, col)
      fill(ctx, ix, iy - r, 1, r * 2 + 1, col)
      const d = Math.round(r * 0.6)
      fill(ctx, ix - d, iy - d, 2, 2, col)
      fill(ctx, ix + d - 1, iy - d, 2, 2, col)
      fill(ctx, ix - d, iy + d - 1, 2, 2, col)
      fill(ctx, ix + d - 1, iy + d - 1, 2, 2, col)
      ctx.globalAlpha = 1
    }
  }
}

function bake(kind: ShotKind): HTMLCanvasElement {
  const c = createCanvas(14, 12)
  const ctx = ctx2d(c)
  switch (kind) {
    case 'dart':
      fill(ctx, 1, 5, 9, 2, '#e2e8f0')
      fill(ctx, 10, 5, 3, 2, '#94a3b8')
      fill(ctx, 0, 4, 2, 4, '#f59e0b')
      px(ctx, 13, 5, '#1a2421')
      break
    case 'shock_arc':
      for (const [x, y] of [[0, 6], [2, 4], [4, 7], [6, 3], [8, 7], [10, 4], [12, 6]] as const) fill(ctx, x, y, 2, 2, '#7dd3fc')
      fill(ctx, 5, 5, 4, 1, '#f0f9ff')
      break
    case 'sonic_wave':
      for (let r = 0; r < 3; r++) {
        fill(ctx, 4 + r * 3, 2 + r, 1, 8 - r * 2, r === 0 ? '#c4b5fd' : '#a78bfa')
        px(ctx, 3 + r * 3, 3 + r, '#ede9fe')
      }
      break
    case 'camera_flash':
      oval(ctx, 7, 6, 5, 5, '#fef9c3')
      oval(ctx, 7, 6, 3, 3, '#ffffff')
      fill(ctx, 0, 6, 14, 1, '#fde68a')
      fill(ctx, 7, 0, 1, 12, '#fde68a')
      break
    case 'harpoon_bubble':
      fill(ctx, 0, 5, 8, 1, '#94a3b8')
      fill(ctx, 8, 4, 3, 3, '#e2e8f0')
      ooval(ctx, 3, 3, 1, 1, '#bae6fd')
      ooval(ctx, 11, 9, 1, 1, '#bae6fd')
      break
  }
  return c
}
