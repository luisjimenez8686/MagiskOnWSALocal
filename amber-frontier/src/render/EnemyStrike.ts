import { GROUND_Y, STRIKE } from '../game/config'
import { attackStyle, type AttackStyle, type SpeciesId } from '../game/speciesCatalog'
import { bayer, Painter, ramp, rgb, tone, type RGB } from './art/Painter'
import { DINO_STEPS } from './sprites/dinoTurn'

/** Paso del giro (1–9) para un avance de 0 a 1. */
const steps = (k: number): number => Math.max(1, Math.min(DINO_STEPS - 1, Math.round(k * DINO_STEPS)))

/**
 * (L4·41) Ataques telegrafiados según el cuerpo de cada animal: qué celda toca, cuánto avanza, si se ha dado
 * la vuelta para sacudir la cola y qué levanta al golpear. Se calcula solo con los relojes del combate
 * (segundos que faltan para el golpe y segundos desde el último) sobre un objeto reutilizado.
 */
export class EnemyStrike {
  /** Hoja que toca: la normal, la de preparación o la del golpe. */
  row: 'base' | 'wind' | 'strike' = 'base'
  cell = 0
  /** Desplazamiento respecto a su puesto (px). */
  dx = 0
  dy = 0
  flip = false
  /** Dándose la vuelta: paso (1–8) entre mirar al equipo y darle la espalda; 0 = de perfil. */
  turn = 0
  /** Progreso 0–1 de lo que levanta el golpe (−1 = nada). */
  fx = -1
  big = false
  style: AttackStyle = 'bite'

  /**
   * `toHit` y `since`: segundos hasta el próximo golpe y desde el último. `wind`: cuánto dura el aviso.
   * `gap`: hueco entre el hocico y el equipo. `air`: altura de vuelo que puede perder una zambullida.
   * `reach`: px justos que hay hasta lo que va a alcanzar (si no, lo que dé su salto).
   */
  solve(id: SpeciesId, toHit: number, since: number, wind: number, charged: boolean, gap: number, air: number, time: number, reach = -1): void {
    const s = attackStyle(id)
    const m = STRIKE.move[s]
    this.style = s
    this.row = 'base'
    this.cell = 0
    this.dx = 0
    this.dy = 0
    this.flip = false
    this.turn = 0
    this.big = charged
    this.fx = since < STRIKE.fx ? since / STRIKE.fx : -1
    const far = reach >= 0 ? reach : Math.min(m.dist * (charged ? STRIKE.charged : 1), Math.max(8, gap - STRIKE.clear))
    const dive = s === 'dive'
    if (toHit < STRIKE.rush) {
      // Salida: del puesto al equipo, acelerando.
      const u = 1 - toHit / STRIKE.rush
      this.row = 'strike'
      this.cell = u < 0.55 ? 0 : 1
      this.dx = m.back * (1 - u) - far * u * u
      this.dy = dive ? air * u * (2 - u) - STRIKE.rise * (1 - u) : -Math.sin(u * Math.PI * 0.75) * m.hop
      this.flip = s === 'tail'
      return
    }
    if (since < m.recover) {
      const u = since / m.recover
      this.row = 'strike'
      if (dive) {
        // Roza el suelo, remonta por encima del equipo, da la vuelta y regresa a su altura.
        if (u < 0.16) {
          this.cell = 2
          this.dx = -far - (u / 0.16) * 14
          this.dy = air
        } else if (u < 0.42) {
          const v = (u - 0.16) / 0.26
          this.cell = 3
          this.dx = -far - 14 - Math.sin(v * Math.PI * 0.5) * 26
          this.dy = air - (air + STRIKE.rise) * v * (2 - v)
        } else {
          const v = (u - 0.42) / 0.58
          this.row = 'base'
          this.flip = v < 0.92
          this.turn = v < 0.24 ? steps(v / 0.24) : v > 0.76 ? steps((1 - v) / 0.24) : 0
          this.dx = -(far + 40) * (1 - v * v * (3 - 2 * v))
          this.dy = -STRIKE.rise * (1 - v) - Math.sin(v * Math.PI) * 6
        }
        return
      }
      this.cell = u < 0.4 ? 2 : 3
      this.dx = u < 0.3 ? -far : -far * Math.pow(1 - (u - 0.3) / 0.7, 1.6)
      this.dy = s === 'leap' && u < 0.22 ? -m.hop * 0.7 * (1 - u / 0.22) : 0
      if (s === 'tail') {
        // Acaba el barrido y vuelve a encarar al equipo.
        this.flip = u < 0.84
        if (u > 0.58) {
          this.row = 'base'
          this.turn = steps((1 - u) / 0.42)
        }
      }
      return
    }
    if (toHit >= wind) return
    // Aviso.
    const past = wind - toHit
    this.row = 'wind'
    this.cell = past < wind * 0.4 ? 0 : charged ? Math.floor(time * 6) & 1 : 1
    const k = Math.min(1, past / 0.18)
    this.dx = m.back * k
    if (dive) this.dy = -STRIKE.rise * k
    else if (charged && past > wind * 0.5) this.dx += Math.floor(time * 24) & 1
    if (s === 'tail') {
      this.flip = past > STRIKE.spin / 2
      if (past < STRIKE.spin) {
        this.row = 'base'
        this.turn = steps(past / STRIKE.spin)
      }
    }
  }
}

// ---------------------------------------------------------------- lo que levanta cada golpe

const FW = 84
const FH = 52
const FRAMES = 6
/** Punto de contacto dentro de la celda (los de suelo apoyan en el borde inferior). */
const CX = 42

type Burst = 'jaws' | 'slash' | 'sweep' | 'slam' | 'bump' | 'gust' | 'surge' | 'swirl'
const BURST: Readonly<Record<AttackStyle, Burst>> = {
  bite: 'jaws', snap: 'surge', wave: 'swirl', leap: 'slash', claw: 'slash', kick: 'bump', butt: 'bump', charge: 'bump', stomp: 'slam', tail: 'sweep', dive: 'gust',
}
/** Los que nacen en el suelo; el resto, a la altura del pecho del equipo. */
const GROUNDED: ReadonlySet<Burst> = new Set<Burst>(['sweep', 'slam', 'gust', 'surge'])

/** Tiras de 6 celdas horneadas la primera vez que se ve cada golpe. */
export class StrikeBursts {
  private readonly strips = new Map<Burst, HTMLCanvasElement>()

  draw(ctx: CanvasRenderingContext2D, s: EnemyStrike, x: number): void {
    if (s.fx < 0) return
    const b = BURST[s.style]
    let strip = this.strips.get(b)
    if (!strip) {
      strip = bake(b)
      this.strips.set(b, strip)
    }
    const f = Math.min(FRAMES - 1, Math.floor(s.fx * FRAMES))
    const k = s.big ? STRIKE.bigFx : 1
    const w = Math.round(FW * k)
    const h = Math.round(FH * k)
    const y = GROUNDED.has(b) ? GROUND_Y + 4 - h : GROUND_Y - 34 - Math.round(h / 2)
    ctx.drawImage(strip, f * FW, 0, FW, FH, Math.round(x - CX * k), y, w, h)
  }
}

const DUST = ramp('#cdb189', 0.85, '#5a3f2c')
const FOAM: readonly RGB[] = [rgb('#1c5f8f'), rgb('#2f8fc0'), rgb('#63bfe0'), rgb('#a9e2f2'), rgb('#f2fdff')]
const HOT: readonly RGB[] = [rgb('#c2410c'), rgb('#f59e0b'), rgb('#fde68a'), rgb('#fffbeb')]

/** Bocanada redonda con volumen; al deshacerse (`fade` 0–1) mengua y se aclara. */
function puff(p: Painter, cx: number, cy: number, r: number, fade: number): void {
  if (fade >= 0.95) return
  r *= 1 - fade * 0.45
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const dx = (x - cx) / r
    const dy = (y - cy) / r
    if (Math.hypot(dx, dy) >= 1 || y > FH - 2) continue
    p.put(x, y, tone(DUST, -dx * 0.4 - dy * 0.75 + 0.1 + fade * 0.4), Math.round((1 - fade) * 5) / 5.4)
  }
}

/** Trazo curvo que se afila en las puntas (tajo, colmillo, estela). */
function crescent(p: Painter, cx: number, cy: number, r: number, a0: number, a1: number, w: number, c: readonly RGB[]): void {
  const n = Math.ceil(Math.abs(a1 - a0) * r * 1.4)
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const a = a0 + (a1 - a0) * t
    const k = Math.sin(t * Math.PI) * w
    for (let j = 0; j <= k; j++) {
      const q = Math.min(c.length - 1, Math.floor((1 - j / Math.max(1, k)) * c.length))
      p.put(cx + Math.cos(a) * (r - j), cy + Math.sin(a) * (r - j), c[q] ?? c[0] ?? DUST[4])
    }
  }
}

function spark(p: Painter, cx: number, cy: number, r: number, c: RGB): void {
  for (let i = -r; i <= r; i++) {
    const w = Math.max(0, Math.round((1 - Math.abs(i) / r) * 1.4))
    for (let j = -w; j <= w; j++) {
      p.put(cx + i, cy + j, c)
      p.put(cx + j, cy + i, c)
    }
  }
}

function bake(b: Burst): HTMLCanvasElement {
  const all = new Painter(FW * FRAMES, FH)
  for (let f = 0; f < FRAMES; f++) {
    const p = new Painter(FW, FH)
    BAKE[b](p, f / (FRAMES - 1), f)
    all.paste(p.canvas(), f * FW, 0)
  }
  return all.canvas()
}

const G = FH - 3
const BAKE: Readonly<Record<Burst, (p: Painter, t: number, f: number) => void>> = {
  // Dentellada: dos estelas que se cierran de golpe y chispas al chocar.
  jaws(p, t, f) {
    const y = FH / 2
    if (f < 3) {
      const open = [15, 6, 1][f] ?? 0
      const c = [rgb('#c9b48c'), rgb('#f3e6c8'), rgb('#ffffff')]
      crescent(p, CX + 6, y + 14 - open, 24, Math.PI * 1.02, Math.PI * 1.62, 4.4 - f, c)
      crescent(p, CX + 6, y - 14 + open, 24, Math.PI * 0.98, Math.PI * 0.38, 4.4 - f, c)
    }
    if (f === 1 || f === 2) spark(p, CX - 6, y, 9 - f * 2, HOT[3] ?? DUST[6])
    if (f >= 1) for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + 0.3
      const r = 7 + t * 17
      const l = Math.max(1, 6 * (1 - t))
      p.line(CX - 6 + Math.cos(a) * r, y + Math.sin(a) * r * 0.7, CX - 6 + Math.cos(a) * (r + l), y + Math.sin(a) * (r + l) * 0.7, 1, HOT[t < 0.5 ? 3 : 1] ?? DUST[5])
    }
  },
  // Tres tajos curvos en paralelo.
  slash(p, t, f) {
    const grow = Math.min(1, (f + 1) / 2)
    const thin = f < 2 ? 1 : 1 - (f - 1) / 5
    for (let i = 0; i < 3; i++) {
      const cx = CX + 16 + i * 8
      const cy = FH / 2 - 8 - i * 7
      const end = Math.PI * (1.02 - 0.44 * grow)
      crescent(p, cx, cy, 32 - Math.abs(i - 1) * 3, Math.PI * 1.06, end, 4.4 * thin, f < 3 ? [rgb('#b45309'), rgb('#f59e0b'), rgb('#fde68a'), rgb('#ffffff')] : [rgb('#d97706'), rgb('#fde68a')])
    }
    if (f > 1) for (let i = 0; i < 7; i++) p.put(CX - 6 + i * 3 - t * 8, FH / 2 + 8 + ((i * 7) % 9) + t * 8, HOT[1 + (i & 1)] ?? DUST[5])
  },
  // Coletazo: estela en media luna que baja del aire al suelo y ola de polvo.
  sweep(p, t, f) {
    if (f < 3) {
      const a0 = Math.PI * ([1.46, 1.3, 1.02][f] ?? 1)
      const a1 = Math.PI * ([0.98, 0.62, 0.56][f] ?? 0.6)
      crescent(p, CX + 26, G - 27, 36, a0, a1, 10 - f * 2.8, [rgb('#a98556'), rgb('#cdb189'), rgb('#ecdcb8'), rgb('#fffaf0')])
    }
    for (let i = 0; i < 9; i++) {
      const s = (i / 8) * 2 - 1
      const x = CX + 4 + s * (16 + t * 22)
      const y = G - 2 - (1 - Math.abs(s)) * (5 + t * 9) - (i % 3) * 2
      const r = (3.2 + ((i * 5) % 4)) * (0.7 + t * 0.9)
      if (f > 0) puff(p, x, y - t * 3, r, Math.max(0, t * 1.25 - 0.45))
    }
    if (f > 0) for (let i = 0; i < 8; i++) p.rect(CX - 12 + ((i * 11) % 34) - t * 12, G - 6 - ((i * 7) % 12) - Math.sin(t * Math.PI) * 12, 2, 2, tone(DUST, i & 1 ? -0.6 : 0.5))
  },
  // Pisotón: anillo de choque a ras de suelo y terrones que saltan.
  slam(p, t, f) {
    const rx = 8 + t * 32
    for (let a = 0; a < Math.PI * 2; a += 0.02) {
      const w = Math.max(1, Math.round((1 - t) * 3))
      for (let j = 0; j < w; j++) p.put(CX + Math.cos(a) * (rx - j), G - 1 + Math.sin(a) * (rx - j) * 0.13, j === 0 ? tone(DUST, 0.9) : tone(DUST, 0.2), 1 - t * 0.5)
    }
    for (let i = 0; i < 8; i++) {
      const s = i < 4 ? -1 : 1
      const q = (i % 4) / 4
      puff(p, CX + s * (6 + q * 12 + t * 20), G - 3 - q * 3 - t * 6, 3 + q * 3 + t * 3, Math.max(0, t * 1.3 - 0.4))
    }
    if (f < 5) for (let i = 0; i < 9; i++) {
      const s = (i / 8) * 2 - 1
      const y = G - 3 - Math.sin(Math.min(1, t * 1.15) * Math.PI) * (12 + ((i * 7) % 5) * 4)
      p.rect(CX + s * (6 + t * 26), y, 2 + (i & 1), 2, tone(DUST, -0.75 + (i % 3) * 0.3))
    }
  },
  // Topetazo: destello, anillo de choque y polvo por detrás de las patas.
  bump(p, t, f) {
    const y = FH / 2
    if (f < 3) spark(p, CX, y, [9, 13, 8][f] ?? 6, HOT[f === 1 ? 3 : 2] ?? DUST[6])
    if (f < 2) spark(p, CX, y, 5, rgb('#ffffff'))
    const r = 6 + t * 20
    const w = Math.max(1, Math.round((1 - t) * 3))
    if (f < 5) for (let a = 0; a < Math.PI * 2; a += 0.03) for (let j = 0; j < w; j++) p.put(CX + Math.cos(a) * (r - j) * 0.72, y + Math.sin(a) * (r - j), HOT[j === 0 ? 3 : 1] ?? DUST[5], 1 - t * 0.55)
    for (let i = 0; i < 6; i++) puff(p, CX + 14 + i * 5 + t * 6, G - 3 - ((i * 5) % 4) - t * 4, 3 + (i % 3) + t * 2, Math.max(0, t * 1.3 - 0.35))
  },
  // Zambullida: ráfaga rasante que levanta polvo y hojas.
  gust(p, t, f) {
    for (let i = 0; i < 5; i++) {
      const y = G - 6 - i * 6
      const x0 = CX + 34 - t * 40 - (i % 2) * 8
      const l = (26 - i * 3) * (1 - t * 0.6)
      for (let j = 0; j < l; j++) if (f < 5) p.put(x0 - j, y - Math.sin((j / Math.max(1, l)) * Math.PI) * 2.4, rgb(j < 3 || j > l - 4 ? '#b8c9cf' : '#f4fbff'), 0.9 - t * 0.5)
    }
    for (let i = 0; i < 9; i++) puff(p, CX + 26 - i * 7 - t * 8, G - 2 - ((i * 5) % 4) - t * 5, 2.4 + (i % 3) + t * 3.4, Math.max(0, t * 1.3 - 0.4))
    for (let i = 0; i < 6; i++) p.rect(CX + 20 - i * 8 - t * 14, G - 8 - ((i * 9) % 14) - t * 14, 2, 1, rgb(i % 2 ? '#7fae4a' : '#c98f3a'))
  },
  // Ola: cresta de agua que rompe hacia el equipo y se deshace en gotas.
  surge(p, t, f) {
    const h = [15, 27, 32, 26, 14, 6][f] ?? 0
    const xc = CX + 6 - t * 20
    const lip = [4, 11, 17, 19, 12, 4][f] ?? 0
    for (let y = G - h; y <= G + 1; y++) {
      const v = (y - G + h) / Math.max(1, h + 1)
      // Frente cóncavo que se vuelca por arriba y lomo largo por detrás.
      const front = xc + h * 0.34 * Math.sin(Math.PI * Math.min(1, v * 1.05)) - lip * Math.pow(1 - v, 1.7) - v * v * 9
      const back = xc + 5 + 34 * Math.pow(v, 1.25)
      for (let x = Math.round(front); x <= back; x++) {
        const d = x - front
        const top = (y - G + h) + (back - x) * 0.16
        const c = d < 1.6 || top < 2.4 ? 4 : top < 5 ? 3 : d < 5 && v > 0.2 && v < 0.85 ? 0 : (x + y * 2 + f * 3) % 9 < 2 ? 3 : v < 0.55 ? 2 : 1
        if (f > 3 && bayer(x, y) < t - 0.5) continue
        p.put(x, y, FOAM[c] ?? DUST[5], 0.95)
      }
    }
    // Espuma del labio y del pie, y gotas.
    const lx = xc - lip
    if (f > 0 && f < 5) for (let i = 0; i < 9; i++) p.rect(lx - 2 + ((i * 5) % 9), G - h - 2 + ((i * 3) % 5), 2, 2, FOAM[4 - (i % 3 === 0 ? 1 : 0)] ?? DUST[6])
    if (f > 1) for (let i = 0; i < 14; i++) p.rect(xc - 16 - t * 6 + i * 3, G - 1 - ((i * 7) % 4), 3, 2, FOAM[3 + (i & 1)] ?? DUST[6])
    for (let i = 0; i < 12; i++) {
      const q = (i / 11) * 2 - 1
      const y = G - h - Math.sin(Math.min(1, t * 1.1 + 0.15) * Math.PI) * (6 + ((i * 7) % 11)) + t * 14
      if (y < G) p.rect(lx + q * (10 + t * 22), y, 1 + (i % 3 === 0 ? 1 : 0), 2, FOAM[3 + (i & 1)] ?? DUST[6])
    }
  },
  // Bajo el agua: ondas de presión que se abren hacia el equipo y un reguero de burbujas.
  swirl(p, t, f) {
    const y = FH / 2
    for (let k = 0; k < 3; k++) {
      const r = 10 + k * 7 + t * 14
      const w = (3.4 - k * 0.7) * (1 - t * 0.75)
      if (w > 0.4 && f < 5) crescent(p, CX + 14 - k * 2, y, r, Math.PI * (1.38 - k * 0.05), Math.PI * (0.62 + k * 0.05), w, [FOAM[1] ?? DUST[2], FOAM[3] ?? DUST[4], FOAM[4] ?? DUST[6]])
    }
    if (f > 0) for (let i = 0; i < 13; i++) {
      const a = Math.PI * (0.55 + ((i * 0.618) % 1) * 0.9)
      const d = 8 + ((i * 7) % 15) + t * 22
      const r = 1 + (i % 3)
      const cx = CX + 12 + Math.cos(a) * d
      const cy = y + Math.sin(a) * d * 0.8 - t * t * 12
      if (f === 5 && i % 2) continue
      for (let q = 0; q < 12; q++) p.put(cx + Math.cos((q / 12) * Math.PI * 2) * r, cy + Math.sin((q / 12) * Math.PI * 2) * r, FOAM[q > 6 && q < 11 ? 4 : 3] ?? DUST[6], 0.95)
    }
  },
}
