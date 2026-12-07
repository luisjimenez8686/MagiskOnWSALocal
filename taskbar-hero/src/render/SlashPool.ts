import type { Slash, SlashFx, SlashPalette } from '../game/graphics/SlashFx'

/** Colores de los tajos: núcleo y borde. Fuego con brasas, hielo con escarcha, rayo amarillo. */
const PALETTE: Readonly<Record<SlashPalette, { core: string; edge: string }>> = {
  none: { core: '#ffffff', edge: '#e2e8f0' },
  crit: { core: '#fff7cc', edge: '#fbbf24' },
  fire: { core: '#fb923c', edge: '#ef4444' },
  ice: { core: '#e0f2fe', edge: '#38bdf8' },
  lightning: { core: '#fffbe0', edge: '#fde047' },
}
const EMBER = '#fde047'

/**
 * Dibuja los tajos del pool lógico (12 slots) con `fillRect` de píxeles enteros: arco de espada,
 * estela de flecha, estallido rúnico y aro de parada. Sin asignaciones por frame.
 */
export function drawSlashes(ctx: CanvasRenderingContext2D, fx: SlashFx): void {
  for (const s of fx.slots) {
    if (!s.active) continue
    const k = s.time / s.duration
    const alpha = k < 0.25 ? 1 : Math.max(0, 1 - (k - 0.25) / 0.75)
    const pal = PALETTE[s.palette]
    switch (s.shape) {
      case 'arc':
        drawArc(ctx, s, k, alpha, pal.core, pal.edge)
        break
      case 'streak':
        drawStreak(ctx, s, k, alpha, pal.core, pal.edge)
        break
      case 'burst':
        drawBurst(ctx, s, k, alpha, pal.core, pal.edge)
        break
      case 'parry':
        drawRing(ctx, s, k, alpha, pal.core, pal.edge)
        break
    }
    if (s.palette === 'fire') drawEmbers(ctx, s, k, alpha)
  }
  ctx.globalAlpha = 1
}

/** Media luna que se abre de arriba abajo (el tajo crece al principio y luego se apaga). */
function drawArc(ctx: CanvasRenderingContext2D, s: Slash, k: number, alpha: number, core: string, edge: string): void {
  const r = s.size
  const sweep = Math.min(1, k / 0.35)
  const start = -1.15 + s.tilt * 0.2
  const end = start + 2.3 * sweep
  const steps = Math.max(6, Math.round(r * 0.9))
  for (let i = 0; i <= steps; i++) {
    const a = start + ((end - start) * i) / steps
    // Más grueso en el centro del arco.
    const mid = 1 - Math.abs(i / steps - 0.5) * 2
    const cx = s.x - r * 0.55 + Math.cos(a) * r
    const cy = s.y + Math.sin(a) * r * 0.8
    ctx.globalAlpha = alpha * 0.85
    ctx.fillStyle = edge
    ctx.fillRect(Math.round(cx) - 1, Math.round(cy) - 1, 2 + Math.round(mid * 2), 2 + Math.round(mid))
    ctx.globalAlpha = alpha
    ctx.fillStyle = core
    ctx.fillRect(Math.round(cx), Math.round(cy), 1 + Math.round(mid), 1)
  }
}

/** Estela recta y afilada (flecha/virote) que cruza el blanco. */
function drawStreak(ctx: CanvasRenderingContext2D, s: Slash, k: number, alpha: number, core: string, edge: string): void {
  const len = Math.round(s.size * (0.8 + k * 0.6))
  const y = Math.round(s.y + s.tilt * 3)
  const x0 = Math.round(s.x - len + 4)
  ctx.globalAlpha = alpha * 0.6
  ctx.fillStyle = edge
  ctx.fillRect(x0, y - 1, len, 3)
  ctx.globalAlpha = alpha
  ctx.fillStyle = core
  ctx.fillRect(x0 + Math.round(len * 0.3), y, Math.round(len * 0.7), 1)
  // Destello en la punta.
  ctx.fillRect(x0 + len - 2, y - 2, 1, 5)
  ctx.fillRect(x0 + len - 4, y - 1, 5, 3)
}

/** Estallido rúnico: 8 rayos cortos que se alejan del impacto. */
function drawBurst(ctx: CanvasRenderingContext2D, s: Slash, k: number, alpha: number, core: string, edge: string): void {
  const inner = 2 + k * s.size * 0.5
  const outer = inner + 3 + (1 - k) * 3
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + s.tilt * 0.4
    const c = Math.cos(a)
    const sn = Math.sin(a)
    ctx.globalAlpha = alpha * 0.8
    ctx.fillStyle = edge
    ctx.fillRect(Math.round(s.x + c * outer), Math.round(s.y + sn * outer), 2, 2)
    ctx.globalAlpha = alpha
    ctx.fillStyle = core
    ctx.fillRect(Math.round(s.x + c * inner), Math.round(s.y + sn * inner), 1, 1)
  }
  if (k < 0.3) {
    ctx.fillStyle = core
    ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, 3, 3)
  }
}

/** Aro de parada: círculo de píxeles que se expande con destellos en cruz. */
function drawRing(ctx: CanvasRenderingContext2D, s: Slash, k: number, alpha: number, core: string, edge: string): void {
  const r = 4 + k * s.size
  const steps = 16
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * Math.PI * 2
    ctx.globalAlpha = alpha
    ctx.fillStyle = i % 2 === 0 ? core : edge
    ctx.fillRect(Math.round(s.x + Math.cos(a) * r), Math.round(s.y + Math.sin(a) * r * 0.9), 2, 2)
  }
  if (k < 0.5) {
    const l = Math.round(6 + k * 10)
    ctx.fillStyle = core
    ctx.fillRect(Math.round(s.x) - l, Math.round(s.y), l * 2 + 1, 1)
    ctx.fillRect(Math.round(s.x), Math.round(s.y) - l, 1, l * 2 + 1)
  }
}

/** Brasas que suben del tajo de fuego. */
function drawEmbers(ctx: CanvasRenderingContext2D, s: Slash, k: number, alpha: number): void {
  ctx.globalAlpha = alpha
  ctx.fillStyle = EMBER
  for (let i = 0; i < 4; i++) {
    const ex = s.x - 4 + i * 3 + Math.round(s.tilt * 2)
    const ey = s.y - 2 - k * (8 + i * 3)
    ctx.fillRect(Math.round(ex), Math.round(ey), 1, 1)
  }
}
