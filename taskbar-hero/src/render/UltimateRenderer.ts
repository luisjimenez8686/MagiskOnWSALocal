import type { GameWorld } from '../game/GameWorld'
import { ULTIMATE, ULTIMATES, type UltimateCast } from '../game/abilities/UltimateSystem'

/**
 * Efectos visuales de las Habilidades Definitivas.
 *
 * El canvas del juego solo mide 140 px, pero las Definitivas caen "desde el cielo": se dibujan en un
 * canvas superpuesto de altura completa (`pointer-events: none`, transparente) y solo se limpia y
 * redibuja mientras hay algo activo. Lee el estado, nunca lo muta. Pixel-art con fillRect.
 */
export class UltimateRenderer {
  private readonly ctx: CanvasRenderingContext2D
  private dpr = 1
  /** Desplazamiento vertical del canvas del juego dentro de la ventana. */
  private top = 0
  private drewLastFrame = false

  constructor(private readonly canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D no disponible')
    this.ctx = ctx
  }

  resize(width: number, height: number, gameTop: number, dpr: number): void {
    this.top = gameTop
    this.dpr = dpr
    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(height * dpr)
    this.drewLastFrame = true
  }

  render(world: GameWorld): void {
    const u = world.ultimate
    const enemy = world.combat.enemy
    const vulnerable = enemy !== null && !enemy.dead && enemy.vulnerableTime > 0
    const active = u.cast !== null || u.craterTime > 0 || vulnerable
    if (!active && !this.drewLastFrame) return
    const ctx = this.ctx
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height)
    this.drewLastFrame = active
    if (!active || world.scene.inBastion) return
    const shake = world.fx.shake
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.imageSmoothingEnabled = false
    ctx.translate(shake.offsetX, this.top + shake.offsetY)
    const ground = world.hero.feetY

    if (u.craterTime > 0) this.drawCrater(u.craterX, ground, u.craterTime / ULTIMATE.meteor.craterSeconds)
    const c = u.cast
    if (c) {
      if (c.kind === 'holy') this.drawHoly(c, ground)
      else if (c.kind === 'arrowRain') this.drawArrowRain(c, ground)
      else if (c.kind === 'meteor') this.drawMeteor(c, ground)
      else if (c.kind === 'banner') this.drawBanner(c, ground)
      else if (c.kind === 'hunterShot') this.drawHunterShot(c, ground)
      else this.drawTimeRift(c, ground)
    }
    if (vulnerable && enemy) this.drawTargetMark(enemy.centerX, enemy.feetY - enemy.height - 22, enemy.vulnerableTime)
  }

  // ---------- Estandarte del Rey (Paladín B) ----------
  private drawBanner(c: UltimateCast, ground: number): void {
    const ctx = this.ctx
    const t = c.time
    const def = ULTIMATES.banner
    const impact = def.impacts[0] ?? 0.55
    const hx = Math.round(c.heroX) - 14
    // El estandarte se clava detrás del héroe: asta de madera y paño carmesí con ribete dorado.
    const rise = Math.min(1, t / impact)
    const top = ground - Math.round(70 * rise)
    ctx.fillStyle = '#1a1c2c'
    ctx.fillRect(hx - 2, top - 1, 4, ground - top + 1)
    ctx.fillStyle = '#92400e'
    ctx.fillRect(hx - 1, top, 2, ground - top)
    if (rise > 0.3) {
      const wave = Math.round(Math.sin(t * 14) * 2)
      ctx.fillStyle = '#1a1c2c'
      ctx.fillRect(hx + 1, top + 1, 22, 18 + wave)
      ctx.fillStyle = '#b91c1c'
      ctx.fillRect(hx + 2, top + 2, 20, 16 + wave)
      ctx.fillStyle = '#facc15'
      ctx.fillRect(hx + 2, top + 2, 20, 2)
      ctx.fillRect(hx + 10, top + 6, 4, 8)
      ctx.fillRect(hx + 8, top + 8, 8, 3)
      ctx.fillStyle = '#fde68a'
      ctx.fillRect(hx - 2, top - 3, 4, 3)
    }
    if (t >= impact) {
      const p = Math.min(1, (t - impact) / (def.duration - impact))
      const fade = 1 - p
      const r = Math.round(12 + p * 60)
      this.ring(Math.round(c.heroX), ground - 2, r, Math.max(2, Math.round(r * 0.18)), `rgba(250, 204, 21, ${fade})`)
      this.ring(Math.round(c.targetX), ground - 2, Math.round(r * 0.6), 3, `rgba(255, 255, 255, ${fade * 0.8})`)
    }
  }

  // ---------- Disparo del Cazador (Montaraz B) ----------
  private drawHunterShot(c: UltimateCast, ground: number): void {
    const ctx = this.ctx
    const t = c.time
    const def = ULTIMATES.hunterShot
    const impact = def.impacts[0] ?? 0.75
    const y = ground - 26
    const hx = Math.round(c.heroX) + 10
    const tx = Math.round(c.targetX)
    if (t < impact * 0.7) {
      // Carga: la mira se cierra sobre el objetivo.
      const p = t / (impact * 0.7)
      const gap = Math.round(18 * (1 - p)) + 3
      ctx.fillStyle = `rgba(163, 230, 53, ${0.5 + p * 0.5})`
      ctx.fillRect(tx - gap - 6, y, 6, 2)
      ctx.fillRect(tx + gap, y, 6, 2)
      ctx.fillRect(tx, y - gap - 6, 2, 6)
      ctx.fillRect(tx, y + gap, 2, 6)
      ctx.fillStyle = 'rgba(236, 252, 203, 0.6)'
      ctx.fillRect(hx - 2, y - 2, 5, 5)
    } else if (t < impact) {
      // El virote cruza la pantalla dejando una estela.
      const p = (t - impact * 0.7) / (impact * 0.3)
      const x = Math.round(hx + (tx - hx) * p)
      ctx.fillStyle = 'rgba(163, 230, 53, 0.35)'
      ctx.fillRect(hx, y - 2, x - hx, 5)
      ctx.fillStyle = '#ecfccb'
      ctx.fillRect(hx, y, x - hx, 1)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - 6, y - 1, 8, 3)
    } else {
      const p = Math.min(1, (t - impact) / (def.duration - impact))
      const fade = 1 - p
      ctx.fillStyle = `rgba(236, 252, 203, ${0.5 * fade})`
      ctx.fillRect(hx, y, tx - hx, 1)
      this.ring(tx, y, Math.round(6 + p * 26), 2, `rgba(163, 230, 53, ${fade})`)
    }
  }

  // ---------- Grieta Temporal (Archimago B) ----------
  private drawTimeRift(c: UltimateCast, ground: number): void {
    const ctx = this.ctx
    const t = c.time
    const def = ULTIMATES.timeRift
    const x = Math.round(c.targetX)
    const open = Math.min(1, t / 0.4) * Math.min(1, (def.duration - t) / 0.4)
    const h = Math.round(56 * open)
    const w = Math.max(2, Math.round(10 * open))
    const cy = ground - 34
    // Grieta vertical violeta con borde cian y destellos que giran (reloj).
    ctx.fillStyle = 'rgba(76, 29, 149, 0.45)'
    ctx.fillRect(x - w - 4, cy - h / 2 - 2, (w + 4) * 2, h + 4)
    ctx.fillStyle = '#a78bfa'
    ctx.fillRect(x - w, cy - h / 2, w * 2, h)
    ctx.fillStyle = '#1e1b4b'
    ctx.fillRect(x - Math.max(1, w - 3), cy - h / 2 + 3, Math.max(2, (w - 3) * 2), Math.max(0, h - 6))
    ctx.fillStyle = '#22d3ee'
    ctx.fillRect(x - w, cy - h / 2, 1, h)
    ctx.fillRect(x + w - 1, cy - h / 2, 1, h)
    for (let i = 0; i < 8; i++) {
      const a = -t * 1.6 + (i * Math.PI) / 4
      const rx = x + Math.round(Math.cos(a) * 26 * open)
      const ry = cy + Math.round(Math.sin(a) * 18 * open)
      ctx.fillStyle = i % 2 === 0 ? '#e0e7ff' : '#c4b5fd'
      ctx.fillRect(rx - 1, ry - 1, 2, 2)
    }
    // Pulso al llegar cada impacto.
    for (const at of def.impacts) {
      const d = t - at
      if (d >= 0 && d < 0.35) {
        const p = d / 0.35
        this.ring(x, cy, Math.round(8 + p * 34), 2, `rgba(196, 181, 253, ${1 - p})`)
      }
    }
  }

  // ---------- Golpe Sagrado ----------
  private drawHoly(c: UltimateCast, ground: number): void {
    const ctx = this.ctx
    const t = c.time
    const impact = ULTIMATES.holy.impacts[0] ?? 0.5
    const x = Math.round(c.targetX)
    // Resplandor dorado alrededor del héroe.
    const glow = Math.max(0, 1 - t / ULTIMATES.holy.duration)
    ctx.fillStyle = `rgba(253, 224, 71, ${0.18 * glow})`
    ctx.fillRect(Math.round(c.heroX) - 18, ground - 44, 36, 44)
    ctx.fillStyle = `rgba(255, 255, 255, ${0.12 * glow})`
    ctx.fillRect(Math.round(c.heroX) - 10, ground - 40, 20, 40)

    if (t < impact) {
      // El pilar baja desde 220 px por encima del suelo.
      const p = t / impact
      const topY = ground - 220
      const bottom = topY + Math.round(220 * p)
      ctx.fillStyle = 'rgba(253, 230, 138, 0.35)'
      ctx.fillRect(x - 9, topY, 18, bottom - topY)
      ctx.fillStyle = 'rgba(255, 251, 235, 0.85)'
      ctx.fillRect(x - 3, topY, 6, bottom - topY)
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(x - 6, bottom - 4, 12, 4)
      // Runas orbitando.
      for (let i = 0; i < 6; i++) {
        const a = t * 6 + (i * Math.PI) / 3
        const rx = x + Math.round(Math.cos(a) * 22)
        const ry = ground - 30 + Math.round(Math.sin(a) * 8)
        ctx.fillStyle = i % 2 === 0 ? '#fde68a' : '#facc15'
        ctx.fillRect(rx - 1, ry - 2, 3, 5)
      }
    } else {
      // Onda expansiva y pilar que se desvanece.
      const p = Math.min(1, (t - impact) / (ULTIMATES.holy.duration - impact))
      const fade = 1 - p
      ctx.fillStyle = `rgba(255, 251, 235, ${0.7 * fade})`
      ctx.fillRect(x - 4, ground - 220, 8, 220)
      const r = Math.round(10 + p * 70)
      this.ring(x, ground - 2, r, Math.max(2, Math.round(r * 0.22)), `rgba(253, 224, 71, ${fade})`)
      this.ring(x, ground - 2, Math.round(r * 0.7), Math.max(2, Math.round(r * 0.15)), `rgba(255, 255, 255, ${fade * 0.8})`)
    }
  }

  // ---------- Lluvia de Flechas ----------
  private drawArrowRain(c: UltimateCast, ground: number): void {
    const ctx = this.ctx
    const t = c.time
    // Flecha bengala hacia el cielo.
    if (t < 0.4) {
      const p = t / 0.4
      const fx = Math.round(c.heroX + p * 20)
      const fy = Math.round(ground - 30 - p * 190)
      ctx.fillStyle = 'rgba(52, 211, 153, 0.4)'
      ctx.fillRect(fx - 1, fy, 3, 26)
      ctx.fillStyle = '#ecfdf5'
      ctx.fillRect(fx - 1, fy - 3, 3, 4)
      ctx.fillStyle = '#34d399'
      ctx.fillRect(fx, fy + 1, 1, 12)
    }
    // 14 flechas diagonales con estela esmeralda que se clavan 350 ms.
    const fall = 0.16
    for (let i = 0; i < 14; i++) {
      const start = 0.3 + i * 0.065
      const local = t - start
      if (local < 0) continue
      const landX = Math.round(c.targetX - 30 + ((i * 37) % 60))
      if (local < fall) {
        const p = local / fall
        const ax = Math.round(landX - 70 * (1 - p))
        const ay = Math.round(ground - 210 * (1 - p))
        // Estela.
        for (let k = 1; k <= 5; k++) {
          ctx.fillStyle = `rgba(52, 211, 153, ${0.7 - k * 0.12})`
          ctx.fillRect(ax - 6 - k * 6, ay - 20 - k * 16, 3, 12)
        }
        this.arrow(ax, ay, 1)
      } else if (local < fall + 0.35) {
        const a = 1 - (local - fall) / 0.35
        this.arrow(landX, ground - 2, a)
      }
    }
  }

  /** Flecha pixel-art al doble de tamaño (punta abajo a la derecha). */
  private arrow(x: number, y: number, alpha: number): void {
    const ctx = this.ctx
    ctx.globalAlpha = alpha
    ctx.fillStyle = '#92400e'
    ctx.fillRect(x - 6, y - 20, 3, 18)
    ctx.fillRect(x - 4, y - 12, 2, 8)
    ctx.fillStyle = '#e5e7eb'
    ctx.fillRect(x - 3, y - 4, 4, 6)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x - 2, y - 3, 2, 2)
    ctx.fillStyle = '#34d399'
    ctx.fillRect(x - 10, y - 24, 4, 6)
    ctx.fillRect(x - 6, y - 26, 4, 4)
    ctx.globalAlpha = 1
  }

  private drawTargetMark(x: number, y: number, remaining: number): void {
    const ctx = this.ctx
    const blink = remaining < 1 && Math.floor(remaining * 8) % 2 === 0
    if (blink) return
    const cx = Math.round(x)
    const cy = Math.round(y)
    ctx.fillStyle = '#34d399'
    // Diana de 9x9: anillo con mira.
    ctx.fillRect(cx - 3, cy - 5, 7, 1)
    ctx.fillRect(cx - 3, cy + 5, 7, 1)
    ctx.fillRect(cx - 5, cy - 3, 1, 7)
    ctx.fillRect(cx + 5, cy - 3, 1, 7)
    ctx.fillRect(cx - 4, cy - 4, 1, 1)
    ctx.fillRect(cx + 4, cy - 4, 1, 1)
    ctx.fillRect(cx - 4, cy + 4, 1, 1)
    ctx.fillRect(cx + 4, cy + 4, 1, 1)
    ctx.fillStyle = '#ecfdf5'
    ctx.fillRect(cx, cy - 1, 1, 3)
    ctx.fillRect(cx - 1, cy, 3, 1)
  }

  // ---------- Meteorito ----------
  private drawMeteor(c: UltimateCast, ground: number): void {
    const ctx = this.ctx
    const t = c.time
    const impact = ULTIMATES.meteor.impacts[0] ?? 0.8
    const x = Math.round(c.targetX)
    if (t < impact) {
      // Círculo rúnico giratorio bajo el objetivo.
      const grow = Math.min(1, t / 0.25)
      const rx = Math.round(30 * grow)
      for (let i = 0; i < 16; i++) {
        const a = t * 4 + (i * Math.PI) / 8
        const px = x + Math.round(Math.cos(a) * rx)
        const py = ground - 3 + Math.round(Math.sin(a) * rx * 0.25)
        ctx.fillStyle = i % 2 === 0 ? '#fb923c' : '#a855f7'
        ctx.fillRect(px - 1, py - 1, 2, 2)
      }
      ctx.fillStyle = 'rgba(168, 85, 247, 0.18)'
      ctx.fillRect(x - rx, ground - 5, rx * 2, 4)
      // Meteoro diagonal desde arriba a la izquierda.
      const fallStart = 0.3
      if (t >= fallStart) {
        const p = (t - fallStart) / (impact - fallStart)
        const mx = Math.round(x - 170 * (1 - p))
        const my = Math.round(ground - 12 - 240 * (1 - p))
        for (let k = 1; k <= 6; k++) {
          ctx.fillStyle = k < 3 ? `rgba(251, 146, 60, ${0.6 - k * 0.15})` : `rgba(68, 64, 60, ${0.5 - k * 0.06})`
          const s = 14 - k
          ctx.fillRect(mx - k * 12 - s / 2, my - k * 17 - s / 2, s, s)
        }
        this.meteorSprite(mx, my, t)
      }
    } else {
      // Explosión.
      const p = Math.min(1, (t - impact) / (ULTIMATES.meteor.duration - impact))
      const fade = 1 - p
      const r = Math.round(12 + p * 50)
      ctx.fillStyle = `rgba(253, 224, 71, ${fade * 0.8})`
      ctx.fillRect(x - Math.round(r * 0.5), ground - Math.round(r * 0.9), Math.round(r), Math.round(r * 0.9))
      ctx.fillStyle = `rgba(249, 115, 22, ${fade * 0.7})`
      ctx.fillRect(x - r, ground - Math.round(r * 0.6), r * 2, Math.round(r * 0.6))
      this.ring(x, ground - 4, r + 8, 3, `rgba(124, 45, 18, ${fade})`)
    }
  }

  /** Meteoro de 24x24 dibujado al doble (48 px), pixel-art procedural. */
  private meteorSprite(cx: number, cy: number, t: number): void {
    const ctx = this.ctx
    const S = 2
    const flick = Math.floor(t * 20) % 2
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 24; x++) {
        const dx = x - 11.5
        const dy = y - 11.5
        const d = Math.sqrt(dx * dx + dy * dy)
        if (d > 10.5) continue
        let color: string
        if (d > 9) color = '#7c2d12'
        else if (dx + dy > 6) color = '#44403c'
        else if (d < 4 + flick) color = '#fde047'
        else if (d < 7) color = '#f97316'
        else color = '#c2410c'
        ctx.fillStyle = color
        ctx.fillRect(cx - 24 + x * S, cy - 24 + y * S, S, S)
      }
    }
  }

  private drawCrater(x: number, ground: number, ratio: number): void {
    const ctx = this.ctx
    const cx = Math.round(x)
    ctx.fillStyle = `rgba(28, 25, 23, ${0.75 * ratio})`
    ctx.fillRect(cx - 22, ground - 2, 44, 4)
    ctx.fillRect(cx - 16, ground - 4, 32, 2)
    const pulse = 0.6 + 0.4 * Math.sin(ratio * 30)
    ctx.fillStyle = `rgba(249, 115, 22, ${0.8 * ratio * pulse})`
    ctx.fillRect(cx - 12, ground - 2, 24, 2)
    ctx.fillStyle = `rgba(253, 224, 71, ${0.7 * ratio})`
    ctx.fillRect(cx - 5, ground - 2, 10, 1)
  }

  /** Anillo elíptico pixelado (segmentos de rectángulos). */
  private ring(cx: number, cy: number, r: number, size: number, color: string): void {
    const ctx = this.ctx
    ctx.fillStyle = color
    const steps = Math.max(12, Math.round(r * 0.8))
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2
      const px = Math.round(cx + Math.cos(a) * r)
      const py = Math.round(cy + Math.sin(a) * r * 0.28)
      ctx.fillRect(px - (size >> 1), py - (size >> 1), size, size)
    }
  }
}
