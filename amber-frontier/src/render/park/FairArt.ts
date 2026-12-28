import { ball } from '../art/build'
import { Painter, ramp, tone } from '../art/Painter'
import { setGlow } from '../Emissive'
import type { SceneLight } from '../SceneLight'
import { hash } from '../sprites/dino/Raster'
import { fill } from '../sprites/hdDraw'

/**
 * (L5·50) Puertas Abiertas: una guirnalda de banderines y farolillos recorre todo el parque colgada de racimos de globos
 * (así pasa por igual sobre los recintos, la plaza y las lagunas) y cae un poco de confeti. Una sola lámina que se repite;
 * por fotograma, unas pocas copias y un número fijo de papelillos.
 */
const SPAN = 160
const TILE_H = 50
/** Altura de los nudos, desde arriba de la lámina, y dónde se pinta la lámina. */
const KNOT = 27
const TOP = 17
const FRAMES = 4
/** Papelillos a la vez en pantalla: siempre los mismos. */
const CONFETTI = 22
const COLORS = ['#f2729a', '#f5b942', '#3fb8a8', '#7a8cf0', '#f4845a', '#9ad05a'] as const
const CORD = ramp('#8a6a4a')
const BULB = ramp('#ffe9a0', 0.8, '#d08a3a', '#ffffff')

/** Un vano completo, de nudo a nudo, con el racimo de globos repartido entre los dos bordes; de noche lucen los farolillos. */
function garland(f: number): HTMLCanvasElement {
  const p = new Painter(SPAN, TILE_H)
  const glow = new Painter(SPAN, TILE_H)
  const cols = COLORS.map((c) => ramp(c, 0.95))
  const sway = Math.sin((f / FRAMES) * Math.PI * 2)
  const at = (x: number): number => KNOT + Math.sin((x / SPAN) * Math.PI) * 8
  for (let x = 0; x < SPAN; x++) p.put(x, Math.round(at(x)), tone(CORD, 0.1))
  for (let k = 0; k < 13; k++) {
    const x = 8 + k * 12
    const y = Math.round(at(x)) + 1
    if (k % 3 === 1) {
      // Farolillo de papel.
      const r = cols[Math.floor(k * 1.67) % cols.length] ?? BULB
      const lean = Math.round(sway * 0.8)
      ball(p, x + lean, y + 5, 3.6, 4.2, r, { gloss: 0.5, end: { ink: 0.55, shadow: 0.12 } })
      p.rect(x + lean - 2, y, 4, 1, tone(CORD, 0.6))
      p.rect(x + lean - 1, y + 4, 2, 2, tone(BULB, 0.9))
      p.rect(x + lean, y + 10, 1, 2, tone(r, 0.8))
      ball(glow, x + lean, y + 5, 3.2, 3.8, r, { gloss: 1, end: { ink: 0, shadow: 0 } })
      ball(glow, x + lean, y + 5, 1.8, 2.4, BULB, { gloss: 1, end: { ink: 0, shadow: 0 } })
      continue
    }
    const r = cols[k % cols.length] ?? BULB
    p.begin()
    for (let j = 0; j < 9; j++) {
      const hw = 4.2 * (1 - j / 9)
      const lean = sway * Math.sin(k * 1.9 + 0.6) * 2.2 * Math.pow(j / 9, 2)
      for (let i = -Math.round(hw); i <= Math.round(hw); i++) p.put(Math.round(x + i + lean), y + j, tone(r, 0.65 - j * 0.05 - i * 0.05 + (j === 0 ? 0.3 : 0)))
    }
    p.end({ ink: 0.55, shadow: 0.1 })
  }
  // Racimo de tres globos sobre cada nudo: la mitad derecha en este borde y la izquierda en el otro.
  for (const edge of [0, SPAN]) for (const [dx, dy, c] of [[-7, -14, 0], [7, -15, 2], [0, -20, 1]] as const) {
    const lean = sway * (1 + dy * -0.04)
    p.line(edge, KNOT, edge + dx + lean, KNOT + dy + 5, 1, tone(CORD, 0.8))
    ball(p, edge + dx + lean, KNOT + dy, 5, 5.8, cols[c] ?? BULB, { gloss: 1, end: { ink: 0.55, shadow: 0.1 } })
  }
  const sheet = p.canvas()
  setGlow(sheet, glow.canvas())
  return sheet
}

export class FairArt {
  private readonly tiles: HTMLCanvasElement[] = []

  constructor(private readonly light: SceneLight) {}

  /** La guirnalda, en coordenadas del parque. `level` = 0–1 al empezar y al acabar: sube con los globos y se desvanece. */
  garlands(ctx: CanvasRenderingContext2D, cam: number, width: number, time: number, level: number): void {
    if (level <= 0) return
    const f = Math.floor(time * 2.2) % FRAMES
    const img = this.light.of(this.tiles[f] ??= garland(f))
    const y = TOP + Math.round((1 - level) * 14 + Math.sin(time * 0.8) * 1.2)
    ctx.globalAlpha = level
    for (let k = Math.floor(cam / SPAN); k * SPAN < cam + width; k++) ctx.drawImage(img, k * SPAN, y)
    ctx.globalAlpha = 1
  }

  /** Confeti sobre la vista, en px de pantalla lógica: cae despacio, meciéndose. */
  confetti(ctx: CanvasRenderingContext2D, width: number, time: number, level: number): void {
    if (level <= 0) return
    for (let i = 0; i < CONFETTI; i++) {
      const life = 7 + hash(i, 3, 9) * 5
      const u = (time / life + hash(i, 1, 9)) % 1
      const x = Math.round(hash(i, 2, 9) * width + Math.sin(time * 1.1 + i * 1.7) * 7)
      const y = Math.round(28 + u * 92)
      const flat = Math.sin(time * 2.4 + i * 2.1) > 0
      ctx.globalAlpha = level * Math.min(1, u * 6, (1 - u) * 5) * 0.9
      fill(ctx, x, y, flat ? 3 : 2, flat ? 1 : 2, COLORS[i % COLORS.length] ?? '#ffffff')
    }
    ctx.globalAlpha = 1
  }
}
