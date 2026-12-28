import { DISTRICTS, GROUND_Y } from '../game/config'
import { Painter, rgb, type RGB } from './art/Painter'

/**
 * (L5·39) Halo nocturno: de noche, quien lleva el rasgo Bioluminiscente, el Tinte Bioluminiscente o el morfo Ámbar
 * Cristalino alumbra lo que tiene debajo. En tierra, una mancha de luz bajo las patas; en el aire, la misma mancha en el
 * suelo, más ancha y tenue cuanto más alto; en el agua, un resplandor alrededor, reflejos en la superficie y cáusticas
 * en el fondo. Se hornea una vez por color y talla y se suma a lo que ya hay: la hierba y la arena se siguen viendo.
 */
export type HaloKind = 'amber' | 'tint' | 'trait'

const TINT: Readonly<Record<HaloKind, { readonly mid: RGB; readonly core: RGB; readonly glint: string; readonly k: number; readonly at: number }>> = {
  amber: { mid: rgb('#c87a1e'), core: rgb('#ffd98a'), glint: '#ffe2a0', k: 1, at: 0 },
  tint: { mid: rgb('#1688a8'), core: rgb('#8ff8ee'), glint: '#b8fff6', k: 1, at: 1 },
  trait: { mid: rgb('#1f8a6e'), core: rgb('#a6f7c4'), glint: '#d0ffdc', k: 0.8, at: 2 },
}

/** Quién alumbra: manda lo que se ve en su piel antes que el rasgo de la especie. */
export const haloOf = (morph: string, region: string | null, trait: boolean): HaloKind | null =>
  morph === 'amber_crystal' ? 'amber' : region === 'luminous' ? 'tint' : trait ? 'trait' : null

const STEP = 16
const cache = new Map<number, HTMLCanvasElement>()

/** Mancha elíptica en el suelo (`flat`) o nube de luz en el agua, con bordes en escalones y motas. */
function pool(kind: HaloKind, w: number, shape: 'floor' | 'water'): HTMLCanvasElement {
  const n = Math.max(3, Math.ceil(w / STEP))
  const key = (n * 3 + TINT[kind].at) * 2 + (shape === 'floor' ? 1 : 0)
  let c = cache.get(key)
  if (c) return c
  const t = TINT[kind]
  const W = n * STEP
  const H = shape === 'floor' ? Math.max(12, Math.round(W * 0.17)) : Math.round(W * 0.62)
  const p = new Painter(W, H)
  const [x, y] = [W / 2, H / 2]
  p.glow(x, y, W / 2, H / 2, t.mid, shape === 'floor' ? 0.85 : 0.5, true)
  p.glow(x, y, W * 0.34, H * 0.36, t.core, shape === 'floor' ? 0.5 : 0.24, true)
  if (shape === 'floor') {
    // Chispas de luz en las briznas y los granos de arena.
    for (let i = 0; i < n * 5; i++) {
      const a = i * 2.4
      const r = Math.sqrt((i + 0.5) / (n * 5)) * 0.86
      p.put(Math.round(x + Math.cos(a) * r * W * 0.5), Math.round(y + Math.sin(a) * r * H * 0.5), t.core, 0.7 * (1 - r * 0.7))
    }
  }
  c = p.canvas()
  cache.set(key, c)
  return c
}

/**
 * Se llama antes de pintar al animal. `mid` y `bottom`: centro y pies (px desde arriba); `k`: cuánta noche hay (0–1);
 * `where`: pisa tierra, vuela o nada (de `x0` a `x1` si el agua acaba en algún sitio).
 */
export function drawNightHalo(ctx: CanvasRenderingContext2D, kind: HaloKind, cx: number, mid: number, bottom: number, w: number, k: number, where: 'land' | 'air' | 'water', time: number, x0: number, x1: number): void {
  const t = TINT[kind]
  const a = k * t.k * (0.84 + 0.16 * Math.sin(time * 0.8 + cx * 0.02))
  if (a <= 0.01) return
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  if (where === 'water') {
    ctx.beginPath()
    ctx.rect(x0, DISTRICTS.surface, x1 - x0, DISTRICTS.bed + 4 - DISTRICTS.surface)
    ctx.clip()
    const cloud = pool(kind, w * 1.36, 'water')
    ctx.globalAlpha = a * 0.95
    ctx.drawImage(cloud, Math.round(cx - cloud.width / 2), Math.round(mid - cloud.height / 2))
    // En el fondo, más ancha y tenue cuanto más arriba nada.
    const high = Math.min(1, Math.max(0, (DISTRICTS.bed - bottom) / 46))
    const floor = pool(kind, w * (0.95 + high * 0.35), 'floor')
    ctx.globalAlpha = a * (0.85 - high * 0.4)
    ctx.drawImage(floor, Math.round(cx - floor.width / 2), DISTRICTS.bed - (floor.height >> 1))
    // Cáusticas en la superficie: trazos que se mecen sobre él.
    ctx.fillStyle = t.glint
    const near = 1 - Math.min(1, Math.max(0, (mid - DISTRICTS.surface) / 74))
    for (let i = 0; i < 9; i++) {
      const u = (i - 4) / 4.6
      const s = Math.sin(time * 1.1 + i * 1.9)
      const len = 3 + Math.round((1 - Math.abs(u)) * 9 * (0.6 + 0.4 * s))
      ctx.globalAlpha = a * (0.22 + near * 0.6) * (1 - Math.abs(u) * 0.8)
      ctx.fillRect(Math.round(cx + u * w * 0.5 + s * 3 - len / 2), DISTRICTS.surface + 1 + (i % 3), len, 1)
    }
  } else {
    const ground = where === 'air' ? DISTRICTS.floor + 3 : GROUND_Y + 3
    const high = where === 'air' ? Math.min(1, Math.max(0, (ground - bottom) / 90)) : 0
    const img = pool(kind, w * (1.3 + high * 0.3), 'floor')
    ctx.globalAlpha = Math.min(1, a * (1 - high * 0.55))
    ctx.drawImage(img, Math.round(cx - img.width / 2), ground - (img.height >> 1))
    if (where === 'air') {
      // Una claridad tenue alrededor, para que se le siga con la vista.
      const cloud = pool(kind, w * 0.9, 'water')
      ctx.globalAlpha = a * 0.3
      ctx.drawImage(cloud, Math.round(cx - cloud.width / 2), Math.round(mid - cloud.height / 2))
    }
  }
  ctx.restore()
}
