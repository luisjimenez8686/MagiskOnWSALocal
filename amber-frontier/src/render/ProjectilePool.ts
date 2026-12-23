import { GROUND_Y, TURRET } from '../game/config'
import type { Shot, ShotKind } from '../game/combat/Combat'
import type { GameWorld } from '../game/GameWorld'
import { SPECIALIST_IDS } from '../game/SpecialistSystem'
import { MUZZLE } from './people/moves'
import { fill, ooval, oval } from './sprites/hdDraw'
import { createCanvas, ctx2d, px } from './sprites/pixelArt'

/**
 * Pool de proyectiles del combate (24, preasignados en `Squad.shots`): dardo tranquilizante, arco de
 * choque, onda sónica, flash de cámara, burbuja de arpón (Laguna) y los de los modos tácticos (red,
 * crioterapia, escáner, bengala y descarga estática). Los sprites se hornean una vez; el
 * dibujo solo lee el estado de cada proyectil (sin `new` ni cierres en el bucle de 30 FPS).
 */
const SHOT_KINDS: readonly ShotKind[] = ['dart', 'shock_arc', 'sonic_wave', 'camera_flash', 'harpoon_bubble', 'heavy_net', 'cryo_mist', 'scan_beam', 'thermal_flare', 'static_bolt', 'sonic_ring', 'plasma_arc', 'turret_pulse']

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
      // (L4·12) Los pulsos de la torreta salen de su bocina.
      const turret = s.kind === 'turret_pulse'
      const x0 = turret ? w.specialistX(0) + TURRET.ahead + 14 : w.specialistX(slot < 0 ? 0 : slot) + MUZZLE[id][0]
      const y0 = GROUND_Y + (turret ? -27 : MUZZLE[id][1])
      this.drawShot(ctx, s, x0, y0, s.to - 18, targetY)
    }
  }

  private drawShot(ctx: CanvasRenderingContext2D, s: Shot, x0: number, y0: number, x1: number, y1: number): void {
    const t = s.t
    const img = this.sprites[SHOT_KINDS.indexOf(s.kind)]
    if (!img) return
    // Trayectoria: el dardo y el arpón van en arco suave; la onda y el arco, rectos.
    const arc = s.kind === 'dart' || s.kind === 'harpoon_bubble' || s.kind === 'heavy_net' || s.kind === 'thermal_flare' ? Math.sin(t * Math.PI) * 10 : 0
    const x = Math.round(x0 + (x1 - x0) * t)
    const y = Math.round(y0 + (y1 - y0) * t - arc)
    if (s.kind === 'camera_flash') {
      // El flash aparece sobre el objetivo y se desvanece.
      ctx.globalAlpha = Math.max(0, 1 - t)
      ctx.drawImage(img, Math.round(x1 - img.width / 2), Math.round(y1 - img.height / 2))
      ctx.globalAlpha = 1
      return
    }
    if (s.kind === 'scan_beam') {
      // Haz de escáner: línea continua que barre al objetivo y se apaga.
      const a = Math.max(0, 1 - t)
      const n = Math.max(1, Math.ceil((x1 - x0) / 4))
      const sweep = Math.sin(t * Math.PI * 2) * 9
      for (let i = 0; i <= n; i++) {
        const bx = Math.round(x0 + ((x1 - x0) * i) / n)
        const by = Math.round(y0 + ((y1 + sweep - y0) * i) / n)
        ctx.globalAlpha = a * 0.35
        fill(ctx, bx, by - 1, 4, 4, '#22d3ee')
        ctx.globalAlpha = a
        fill(ctx, bx, by, 4, 2, '#cffafe')
      }
      ctx.drawImage(img, Math.round(x1 - img.width / 2), Math.round(y1 + sweep - img.height / 2))
      ctx.globalAlpha = 1
      return
    }
    if (s.kind === 'plasma_arc') {
      // (L4·11) Arco de plasma: rayo quebrado continuo que se apaga.
      ctx.globalAlpha = Math.max(0, 1 - t)
      const n = Math.max(1, Math.ceil((x1 - x0) / 6))
      for (let i = 0; i <= n; i++) {
        const j = i === 0 || i === n ? 0 : Math.round(Math.sin(i * 2.6 + Math.floor(t * 8) * 1.9) * 4)
        const bx = Math.round(x0 + ((x1 - x0) * i) / n)
        const by = Math.round(y0 + ((y1 - y0) * i) / n) + j
        fill(ctx, bx - 1, by - 1, 8, 4, '#34d399')
        fill(ctx, bx, by, 6, 2, '#ecfdf5')
      }
      ctx.drawImage(img, Math.round(x1 - img.width / 2), Math.round(y1 - img.height / 2))
      ctx.globalAlpha = 1
      return
    }
    if (s.kind === 'heavy_net') {
      // La red se abre en vuelo hasta unos 1,3 m y envuelve al objetivo.
      const k = 0.7 + t * 1.4
      const nw = Math.round(img.width * k)
      const nh = Math.round(img.height * k)
      ctx.drawImage(img, Math.round(x - nw / 2), Math.round(y - nh / 2), nw, nh)
      return
    }
    if (s.kind === 'cryo_mist') ctx.globalAlpha = Math.max(0.25, 1 - t * 0.5)
    if (s.kind === 'thermal_flare') {
      // Estela de humo cálido.
      for (let i = 1; i <= 4; i++) {
        ctx.globalAlpha = 0.5 - i * 0.1
        fill(ctx, x - i * 6, y + Math.round(Math.sin(t * 9 + i)), 3, 3, i < 3 ? '#fdba74' : '#a8a29e')
      }
      ctx.globalAlpha = 1
    }
    if (s.kind === 'sonic_wave' || s.kind === 'sonic_ring' || s.kind === 'turret_pulse') ctx.globalAlpha = Math.max(0.2, 1 - t * 0.6)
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
  const c = kind === 'heavy_net' ? createCanvas(22, 22) : createCanvas(14, 12)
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
    case 'heavy_net':
      // Malla con contrapesos en las esquinas.
      for (let i = 2; i < 21; i += 4) {
        fill(ctx, i, 2, 1, 18, '#cbd5e1')
        fill(ctx, 2, i, 18, 1, '#cbd5e1')
        for (let j = 2; j < 21; j += 4) px(ctx, i, j, '#7dd3fc')
      }
      for (const [x, y] of [[0, 0], [18, 0], [0, 18], [18, 18]] as const) {
        fill(ctx, x, y, 4, 4, '#1a2421')
        fill(ctx, x + 1, y + 1, 2, 2, '#64748b')
      }
      break
    case 'cryo_mist':
      oval(ctx, 5, 6, 4, 3, '#bae6fd')
      oval(ctx, 9, 5, 3, 2, '#e0f2fe')
      for (const [x, y] of [[2, 3], [7, 2], [11, 8], [5, 9]] as const) px(ctx, x, y, '#ffffff')
      fill(ctx, 11, 4, 1, 3, '#7dd3fc')
      fill(ctx, 10, 5, 3, 1, '#7dd3fc')
      break
    case 'scan_beam':
      // Cruz de medición del escáner.
      fill(ctx, 1, 5, 12, 2, '#22d3ee')
      fill(ctx, 6, 0, 2, 12, '#22d3ee')
      fill(ctx, 5, 4, 4, 4, '#ecfeff')
      break
    case 'thermal_flare':
      oval(ctx, 7, 6, 4, 4, '#ea580c')
      oval(ctx, 8, 6, 3, 3, '#fb923c')
      oval(ctx, 9, 6, 1, 1, '#fef3c7')
      fill(ctx, 1, 5, 4, 1, '#fdba74')
      fill(ctx, 2, 7, 3, 1, '#fdba74')
      break
    case 'static_bolt':
      for (const [x, y] of [[0, 3], [2, 5], [4, 7], [6, 5], [8, 3], [10, 5], [12, 7]] as const) fill(ctx, x, y, 2, 2, '#fde047')
      fill(ctx, 3, 6, 8, 1, '#fefce8')
      px(ctx, 5, 1, '#fde047')
      px(ctx, 9, 10, '#fde047')
      break
    case 'sonic_ring':
      // Anillo biosónico: dos óvalos verdes con brillo.
      ooval(ctx, 5, 6, 2, 4, '#34d399')
      oval(ctx, 5, 6, 1, 2, '#065f46')
      ooval(ctx, 10, 6, 1, 3, '#a7f3d0')
      px(ctx, 5, 2, '#ecfdf5')
      break
    case 'plasma_arc':
      oval(ctx, 7, 6, 5, 4, '#34d399')
      oval(ctx, 7, 6, 3, 2, '#ecfdf5')
      for (const [x, y] of [[1, 1], [12, 2], [2, 10], [12, 10]] as const) px(ctx, x, y, '#a7f3d0')
      break
    case 'turret_pulse':
      // Tres frentes de onda cortos que se abren.
      for (let r = 0; r < 3; r++) fill(ctx, 2 + r * 4, 4 - r, 2, 4 + r * 2, r === 2 ? '#fde047' : '#6ee7b7')
      break
  }
  return c
}
