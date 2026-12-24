import type { ShotKind } from '../game/combat/Combat'
import type { SpecialistId } from '../game/SpecialistSystem'
import { Painter, rgb, type RGB } from './art/Painter'

/**
 * (L4·42) Arte de los disparos: proyectiles, haces, estelas, fogonazos de cada instrumento e impactos. Cada
 * pieza es una tira horneada la primera vez que se dispara; el dibujo solo elige celda.
 */
export interface Strip {
  readonly img: HTMLCanvasElement
  readonly w: number
  readonly h: number
  readonly n: number
}

function strip(w: number, h: number, n: number, paint: (p: Painter, f: number, t: number) => void): Strip {
  const all = new Painter(w * n, h)
  for (let f = 0; f < n; f++) {
    const p = new Painter(w, h)
    paint(p, f, n > 1 ? f / (n - 1) : 0)
    all.paste(p.canvas(), f * w, 0)
  }
  return { img: all.canvas(), w, h, n }
}

/** Paleta de luz: borde, cuerpo, claro y núcleo. */
type Glow = readonly [RGB, RGB, RGB, RGB]
const g = (a: string, b: string, c: string, d: string): Glow => [rgb(a), rgb(b), rgb(c), rgb(d)]
const MINT = g('#0f766e', '#2dd4bf', '#99f6e4', '#f0fdfa')
const VOLT = g('#1d4ed8', '#38bdf8', '#bae6fd', '#ffffff')
const VIOLET = g('#6d28d9', '#a78bfa', '#ddd6fe', '#faf5ff')
const LEAF = g('#047857', '#34d399', '#a7f3d0', '#f0fdf4')
const AMBER = g('#c2410c', '#f59e0b', '#fde68a', '#fffbeb')
const LIGHT = g('#d97706', '#fde68a', '#fef9c3', '#ffffff')
const ICE = g('#0369a1', '#7dd3fc', '#e0f2fe', '#ffffff')
const CYAN = g('#0e7490', '#22d3ee', '#a5f3fc', '#f0fdff')

const STEEL: readonly RGB[] = [rgb('#1f2937'), rgb('#4b5563'), rgb('#9ca3af'), rgb('#e5e7eb'), rgb('#ffffff')]
const st = (i: number): RGB => STEEL[i] ?? [156, 163, 175]

/** Rayo quebrado con halo entre dos puntos. */
function zap(p: Painter, x0: number, y0: number, x1: number, y1: number, amp: number, seed: number, c: Glow, core = true): void {
  const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 4))
  let ax = x0
  let ay = y0
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const j = i === n ? 0 : (((Math.sin(seed * 12.9 + i * 78.2) * 43758.5) % 1) * 2) * amp * Math.sin(t * Math.PI)
    const bx = x0 + (x1 - x0) * t
    const by = y0 + (y1 - y0) * t + j
    p.line(ax, ay, bx, by, 3, c[1], 0.4)
    ax = bx
    ay = by
  }
  if (!core) return
  ax = x0
  ay = y0
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const j = i === n ? 0 : (((Math.sin(seed * 12.9 + i * 78.2) * 43758.5) % 1) * 2) * amp * Math.sin(t * Math.PI)
    const bx = x0 + (x1 - x0) * t
    const by = y0 + (y1 - y0) * t + j
    p.line(ax, ay, bx, by, 1, c[3])
    ax = bx
    ay = by
  }
}

function ring(p: Painter, cx: number, cy: number, rx: number, ry: number, w: number, c: Glow, a = 1, from = 0, to = Math.PI * 2): void {
  const step = 0.7 / Math.max(rx, ry, 2)
  for (let q = from; q <= to; q += step) {
    const x = Math.cos(q)
    const y = Math.sin(q)
    for (let j = 0; j < w; j++) p.put(cx + x * (rx - j), cy + y * (ry - j), c[w === 1 ? 2 : j === 0 ? 1 : j === w - 1 ? 1 : 3], a)
  }
}

function disc(p: Painter, cx: number, cy: number, r: number, c: Glow): void {
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const d = Math.hypot(x - cx, y - cy) / r
    if (d <= 1) p.put(x, y, c[d < 0.45 ? 3 : d < 0.75 ? 2 : 1])
  }
}

function ray(p: Painter, cx: number, cy: number, a: number, r0: number, r1: number, w: number, c: Glow, al = 1): void {
  for (let r = r0; r <= r1; r += 0.6) {
    const k = 1 - (r - r0) / Math.max(1, r1 - r0)
    const h = Math.round(w * k)
    for (let j = -h; j <= h; j++) p.put(cx + Math.cos(a) * r - Math.sin(a) * j, cy + Math.sin(a) * r + Math.cos(a) * j, c[Math.abs(j) === h && h > 0 ? 1 : k > 0.4 ? 3 : 2], al)
  }
}

function bubble(p: Painter, x: number, y: number, r: number): void {
  for (let q = 0; q < 12; q++) p.put(x + Math.cos((q / 12) * Math.PI * 2) * r, y + Math.sin((q / 12) * Math.PI * 2) * r, rgb(q > 6 && q < 11 ? '#ffffff' : '#a5d8ee'), 0.95)
}

function flake(p: Painter, x: number, y: number, r: number): void {
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI
    p.line(x - Math.cos(a) * r, y - Math.sin(a) * r, x + Math.cos(a) * r, y + Math.sin(a) * r, 1, ICE[3])
  }
}

// ---------------------------------------------------------------- proyectiles

const SHOTS: Readonly<Record<ShotKind, () => Strip>> = {
  // Dardo sedante: aguja, ampolla de cristal con líquido menta y penacho naranja.
  tranq_dart: () => strip(24, 11, 2, (p, f) => {
    p.begin()
    for (let i = 0; i < 5; i++) {
      const h = [4, 4, 3, 3, 2][i] ?? 2
      for (let j = -h; j <= h; j++) if ((i + j + f) % 3 !== 0 || Math.abs(j) < 2) p.put(1 + i, 5 + j, rgb(j < -1 ? '#ffc46b' : j > 1 ? '#c2410c' : '#f97316'))
    }
    p.rect(6, 3, 2, 5, st(2))
    p.rect(6, 3, 2, 1, st(4))
    p.rect(8, 3, 8, 5, MINT[1])
    p.rect(8, 3, 8, 1, MINT[3])
    p.rect(8, 7, 8, 1, MINT[0])
    p.rect(9 + f * 2, 5, 2, 1, MINT[2])
    p.rect(16, 4, 2, 3, st(3))
    p.end({ shadow: 0 })
    p.rect(18, 5, 5, 1, st(4))
  }),
  // Descarga: dos bornes unidos por arcos vivos.
  shock_arc: () => strip(28, 17, 3, (p, f) => {
    p.glow(14, 8, 14, 8, VOLT[1], 0.4, true)
    zap(p, 5, 8, 23, 8, 5, f + 1, VOLT)
    zap(p, 5, 8, 23, 8, 6, f + 5, VOLT)
    disc(p, 5, 8, 2.6, VOLT)
    disc(p, 23, 8, 3.2, VOLT)
  }),
  // Red eléctrica: malla hexagonal que se abre en vuelo, con descargas de nudo a nudo.
  net_bolas: () => strip(46, 46, 5, (p, f) => {
    const R = [7, 12, 17, 20, 21][f] ?? 20
    const pt = (i: number, r: number): [number, number] => {
      const a = (i / 6) * Math.PI * 2 + 0.26 + f * 0.1
      return [23 + Math.cos(a) * r * 0.82, 23 + Math.sin(a) * r]
    }
    p.glow(23, 23, R * 1.05, R * 1.1, VOLT[1], 0.3, true)
    for (let k = 1; k <= 3; k++) for (let i = 0; i < 6; i++) {
      const [ax, ay] = pt(i, (R * k) / 3)
      const [bx, by] = pt(i + 1, (R * k) / 3)
      // El hilo se comba hacia dentro.
      const mx = (ax + bx) / 2 + (23 - (ax + bx) / 2) * 0.12
      const my = (ay + by) / 2 + (23 - (ay + by) / 2) * 0.12
      p.line(ax, ay, mx, my, 1, VOLT[k === 3 ? 2 : 1])
      p.line(mx, my, bx, by, 1, VOLT[k === 3 ? 2 : 1])
    }
    for (let i = 0; i < 6; i++) {
      const [ax, ay] = pt(i, R)
      p.line(23, 23, ax, ay, 1, VOLT[2])
    }
    for (let i = 0; i < 3; i++) {
      const [ax, ay] = pt(i * 2 + f, R * 0.95)
      const [bx, by] = pt(i * 2 + f + 2, R * 0.6)
      zap(p, ax, ay, bx, by, 3, i + f * 3, VOLT)
    }
    for (let i = 0; i < 6; i++) {
      const [ax, ay] = pt(i, R)
      disc(p, ax, ay, 2.3, VOLT)
    }
  }),
  // Onda sónica: frentes curvos que se abren hacia el rival.
  sonic_pulse: () => strip(34, 42, 5, (p, f, t) => {
    for (let k = 0; k < 4; k++) {
      const r = 6 + k * 4.4 + t * 5
      ring(p, 13 - k * 0.4, 21, r, r * 1.02, k === 3 ? 3 : 2, VIOLET, 1 - (3 - k) * 0.2, -0.95, 0.95)
    }
    if (f < 3) disc(p, 13, 21, 2.4 - f * 0.6, VIOLET)
  }),
  // Anillos bio-sónicos concéntricos, en perspectiva.
  sonic_ring: () => strip(38, 44, 5, (p, _f, t) => {
    for (let k = 0; k < 4; k++) {
      const r = 5 + k * 3.6 + t * 6
      ring(p, 8 + k * 6 + t * 2, 22, r * 0.42, r, k > 1 ? 2 : 1, LEAF, 0.6 + k * 0.13)
    }
  }),
  turret_pulse: () => strip(30, 34, 5, (p, _f, t) => {
    for (let k = 0; k < 3; k++) {
      const r = 5 + k * 3.4 + t * 4
      ring(p, 7 + k * 6 + t, 17, r * 0.44, r, k === 2 ? 2 : 1, k === 2 ? LIGHT : LEAF, 0.65 + k * 0.17)
    }
  }),
  // Destello de cámara: disco, ocho rayos y reflejos de lente.
  camera_flash: () => strip(62, 62, 5, (p, f, t) => {
    const k = [0.8, 1, 0.85, 0.6, 0.35][f] ?? 0.5
    p.glow(31, 31, 29 * k, 29 * k, LIGHT[2], 0.6 * k, true)
    for (let i = 0; i < 8; i++) ray(p, 31, 31, (i / 8) * Math.PI * 2, 3, (i % 2 ? 17 : 29) * k, i % 2 ? 1 : 2.4 * k, LIGHT)
    disc(p, 31, 31, 9 * k, LIGHT)
    ring(p, 31, 31, 12 + t * 15, 12 + t * 15, 1, LIGHT, 0.9 - t * 0.6)
    for (let i = 0; i < 3; i++) ring(p, 31 - 9 - i * 6, 31 + 8 + i * 5, 2 + i, 2 + i, 1, i % 2 ? CYAN : LIGHT, 0.7 * k)
  }),
  // Arpón con cabo y burbujas.
  harpoon_tranq: () => strip(36, 13, 2, (p, f) => {
    for (let i = 0; i < 9; i++) p.put(i, 6 + Math.round(Math.sin(i * 0.9 + f * 2) * 1.4), rgb(i % 2 ? '#e8d3a2' : '#a9875a'))
    p.begin()
    p.rect(9, 5, 17, 2, st(2))
    p.rect(9, 5, 17, 1, st(4))
    p.rect(9, 4, 3, 4, rgb('#ea580c'))
    for (let i = 0; i < 6; i++) {
      const h = Math.round((5 - i) * 0.7)
      p.rect(27 + i, 6 - h, 1, h * 2 + 1, st(i < 2 ? 2 : 4))
    }
    p.put(26, 2, st(3))
    p.put(26, 10, st(1))
    p.put(25, 1, st(3))
    p.put(25, 11, st(1))
    p.end({ shadow: 0 })
    bubble(p, 12 + f * 4, 10, 1.6)
    bubble(p, 20 - f * 3, 2, 1.2)
  }),
  // Crioterapia: nube fría que crece con copos dentro.
  cryo_mist: () => strip(42, 34, 5, (p, _f, t) => {
    const k = 0.5 + t * 0.6
    for (let i = 0; i < 8; i++) {
      const a = i * 2.4
      const r = (3.6 + (i % 3) * 1.8) * k
      const cx = 21 + Math.cos(a) * (4 + i * 1.1) * k
      const cy = 17 + Math.sin(a) * (3 + i * 0.8) * k
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
        const dx = (x - cx) / r
        const dy = (y - cy) / r
        if (Math.hypot(dx, dy) < 1) p.put(x, y, dy < -0.35 ? ICE[3] : dy < 0.3 ? ICE[2] : ICE[1], 0.72 - t * 0.18)
      }
    }
    flake(p, 21 + t * 6, 12, 3.2)
    flake(p, 12 - t * 2, 20 - t * 3, 2.3)
    flake(p, 28 + t * 5, 22 + t * 3, 2.6)
    for (let i = 0; i < 7; i++) p.put(21 + Math.cos(i * 1.7) * (10 + t * 9), 17 + Math.sin(i * 1.7) * (7 + t * 7), ICE[3])
  }),
  // Retícula del escáner sobre el objetivo.
  scanner_beam: () => strip(40, 40, 3, (p, f) => {
    const r = 17 - f
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      p.line(20 + sx * r, 20 + sy * r, 20 + sx * (r - 7), 20 + sy * r, 2, CYAN[1])
      p.line(20 + sx * r, 20 + sy * r, 20 + sx * r, 20 + sy * (r - 7), 2, CYAN[1])
      p.line(20 + sx * r, 20 + sy * r, 20 + sx * (r - 5), 20 + sy * r, 1, CYAN[3])
    }
    ring(p, 20, 20, 7 + f, 7 + f, 1, CYAN, 0.9)
    p.rect(14 - f, 20, 4, 1, CYAN[3])
    p.rect(23 + f, 20, 4, 1, CYAN[3])
    p.rect(20, 14 - f, 1, 4, CYAN[3])
    p.rect(20, 23 + f, 1, 4, CYAN[3])
    p.rect(19, 19, 3, 3, CYAN[3])
  }),
  // Foco del haz térmico: la quemadura de luz donde llega.
  thermal_flare: () => strip(38, 38, 3, (p, f) => {
    p.glow(19, 19, 18, 18, AMBER[1], 0.55, true)
    for (let i = 0; i < 9; i++) ray(p, 19, 19, i * 0.698 + f * 0.24, 4, 10 + ((i * 5 + f * 3) % 8), 1, AMBER)
    disc(p, 19, 19, 6.5 - (f % 2), AMBER)
  }),
  // Descarga estática: rayo en zigzag con cabeza.
  static_bolt: () => strip(34, 19, 3, (p, f) => {
    p.glow(24, 9, 10, 9, LIGHT[1], 0.45, true)
    zap(p, 1, 9, 26, 9, 7, f + 2, LIGHT)
    zap(p, 8, 9, 26, 9, 8, f + 9, AMBER)
    disc(p, 26, 9, 3.6, LIGHT)
    for (let i = 0; i < 4; i++) ray(p, 26, 9, i * 1.57 + f * 0.5, 3, 7, 0, LIGHT)
  }),
  // Bola de plasma al final del arco.
  plasma_arc: () => strip(36, 36, 3, (p, f) => {
    p.glow(18, 18, 17, 17, LEAF[1], 0.5, true)
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + f * 0.4
      zap(p, 18, 18, 18 + Math.cos(a) * 15, 18 + Math.sin(a) * 15, 3, i + f * 7, LEAF)
    }
    disc(p, 18, 18, 5.4, LEAF)
  }),
  // ---- trabajo de campo
  // Golpe de pico o cincel: chispa corta y esquirlas de roca que saltan y caen.
  pick_chip: () => strip(46, 40, 6, (p, f, t) => {
    if (f < 2) {
      for (let i = 0; i < 5; i++) ray(p, 20, 24, -2.5 + i * 0.62, 1, 9 - f * 3, 0, LIGHT)
      disc(p, 20, 24, 2.4 - f, LIGHT)
    }
    for (let i = 0; i < 6; i++) p.glow(20 + Math.cos(i * 1.1 - 2.6) * (3 + t * 11), 25 - t * 5 + Math.sin(i * 2.1) * 3, 3.4 + t * 2.4, 2.6 + t * 1.8, rgb('#d6c3a1'), 0.42 * (1 - t))
    for (let i = 0; i < 9; i++) {
      const a = -2.75 + i * 0.3
      const v = 13 + ((i * 7) % 10)
      const x = 20 + Math.cos(a) * v * t * 1.5
      const y = 24 + Math.sin(a) * v * t * 1.5 + t * t * 20
      const big = i % 3 === 0
      p.rect(x, y, big ? 3 : 2, big ? 2 : 1, rgb(i % 2 ? '#8b7355' : '#6b5844'), 1 - t * 0.5)
      p.rect(x, y, big ? 2 : 1, 1, rgb('#e7d7b8'), 1 - t * 0.4)
    }
  }),
  // Bio-escaneo: ondas concéntricas finas que recorren al animal sin tocarlo.
  scan_wave: () => strip(84, 84, 7, (p, _f, t) => {
    for (let k = 0; k < 3; k++) {
      const r = 8 + ((t + k / 3) % 1) * 32
      ring(p, 42, 42, r, r, 1, MINT, 0.75 * (1 - (r - 8) / 34))
    }
    for (let i = 0; i < 6; i++) p.rect(42 + Math.cos(i * 1.047 + t * 2) * 13, 42 + Math.sin(i * 1.047 + t * 2) * 13, 2, 2, MINT[2], 0.8 * (1 - t))
  }),
  // Pulso médico: halo verde suave con cruces que suben.
  med_pulse: () => strip(56, 60, 7, (p, _f, t) => {
    p.glow(28, 34, 14 + t * 10, 12 + t * 9, LEAF[1], 0.4 * (1 - t), true)
    ring(p, 28, 34, 9 + t * 15, 7 + t * 12, 1, LEAF, 0.8 * (1 - t))
    for (let i = 0; i < 4; i++) {
      const x = 14 + i * 9 + Math.round(Math.sin(i * 2 + t * 4))
      const y = 44 - t * 26 - ((i * 5) % 9)
      p.rect(x - 1, y - 3, 3, 7, LEAF[0], 0.7 * (1 - t))
      p.rect(x - 3, y - 1, 7, 3, LEAF[0], 0.7 * (1 - t))
      p.rect(x, y - 2, 1, 5, LEAF[2], 1 - t * 0.7)
      p.rect(x - 2, y, 5, 1, LEAF[2], 1 - t * 0.7)
    }
  }),
}

/** Tramos de los haces continuos: se repiten del instrumento al objetivo. */
export type BeamId = 'thermal' | 'scan' | 'plasma'
const BEAMS: Readonly<Record<BeamId, () => Strip>> = {
  // Ámbar ardiente: núcleo blanco, cuerpo dorado y bordes que ondulan con el calor.
  thermal: () => strip(12, 17, 4, (p, f) => {
    for (let x = 0; x < 12; x++) {
      const w = Math.sin(((x + f * 3) / 12) * Math.PI * 2)
      for (let y = 0; y < 17; y++) {
        const d = Math.abs(y - 8 - w * 0.4)
        const edge = 5.4 + w * 1.5
        if (d < 1.2) p.put(x, y, AMBER[3])
        else if (d < 2.6) p.put(x, y, AMBER[2], 0.95)
        else if (d < 3.9) p.put(x, y, AMBER[1], 0.85)
        else if (d < edge) p.put(x, y, AMBER[0], 0.42)
      }
    }
  }),
  scan: () => strip(8, 13, 2, (p, f) => {
    for (let x = 0; x < 8; x++) for (let y = 0; y < 13; y++) {
      const d = Math.abs(y - 6)
      if (d < 1) p.put(x, y, CYAN[3])
      else if (d < 2) p.put(x, y, CYAN[1], 0.8)
      else if (d < 5.5 && (x + f * 4) % 8 < 2) p.put(x, y, CYAN[1], 0.5)
      else if (d < 5) p.put(x, y, CYAN[0], 0.2)
    }
  }),
  plasma: () => strip(20, 25, 4, (p, f) => {
    zap(p, 0, 12, 19, 12, 9, f + 3, LEAF)
    zap(p, 0, 12, 19, 12, 7, f + 11, LEAF)
  }),
}

/** Color de pulso de cada disparo (impactos). */
const PULSE: Readonly<Record<ShotKind, Glow>> = {
  tranq_dart: MINT, cryo_mist: ICE, shock_arc: VOLT, net_bolas: VOLT, harpoon_tranq: ICE, sonic_pulse: VIOLET, sonic_ring: LEAF, turret_pulse: LEAF,
  plasma_arc: LEAF, camera_flash: LIGHT, scanner_beam: CYAN, thermal_flare: AMBER, static_bolt: LIGHT,
  pick_chip: AMBER, scan_wave: MINT, med_pulse: LEAF,
}

function impact(c: Glow, crit: boolean): Strip {
  const S = crit ? 52 : 36
  return strip(S, S, 5, (p, f, t) => {
    const m = S / 2
    const R = m - 2
    if (f < 3) for (let i = 0; i < (crit ? 8 : 6); i++) ray(p, m, m, i * (crit ? 0.785 : 1.047) + 0.2, 2, R * (0.55 + t * 0.6) * (i % 2 ? 0.7 : 1), crit ? 2 : 1, crit ? LIGHT : c)
    if (f < 3) disc(p, m, m, (crit ? 7 : 4.6) - f * 1.3, c)
    ring(p, m, m, R * (0.3 + t * 0.66), R * (0.3 + t * 0.66), f < 2 ? 3 : f < 4 ? 2 : 1, c, 1 - t * 0.55)
    for (let i = 0; i < (crit ? 12 : 8); i++) {
      const a = i * 2.4
      const r = R * (0.35 + t * 0.62) * (0.75 + (i % 3) * 0.14)
      if (f < 4 || i % 2) p.rect(m + Math.cos(a) * r, m + Math.sin(a) * r + t * t * 4, f < 3 ? 2 : 1, f < 3 ? 2 : 1, crit && i % 2 ? LIGHT[3] : c[2])
    }
  })
}

/** Fogonazo de cada instrumento; el origen queda en (6, centro). */
export const FLASH_X = 6
const FLASHES: Readonly<Record<SpecialistId, () => Strip>> = {
  // Rifle de dardos: aire comprimido con chispa cálida.
  tracker: () => strip(34, 26, 3, (p, f, t) => {
    if (f < 2) {
      ray(p, FLASH_X, 13, 0, 0, 22 - f * 6, 3 - f, LIGHT)
      for (const a of [-0.7, 0.7]) ray(p, FLASH_X, 13, a, 0, 11 - f * 2, 1.4, AMBER)
      disc(p, FLASH_X + 1, 13, 4 - f, LIGHT)
    }
    for (let i = 0; i < 4; i++) ring(p, FLASH_X + 6 + i * 5 + t * 3, 13 - ((i * 5) % 7) + 2 - t * 3, 2 + t * 1.6, 2 + t * 1.6, 2, [rgb('#9aa3a0'), rgb('#cfd6d2'), rgb('#eef2ef'), rgb('#ffffff')], f === 0 ? 0 : 0.7 - t * 0.25)
  }),
  // Pistola veterinaria: vaho menta y gotas.
  vet: () => strip(34, 26, 3, (p, f, t) => {
    for (let i = 0; i < 6; i++) p.glow(FLASH_X + 3 + i * 4 + t * 3, 13 + Math.sin(i * 2) * (1 + t * 3), 4 + t * 2, 4 + t * 2, MINT[i % 2 ? 1 : 2], 0.6 - t * 0.25, true)
    if (f < 2) disc(p, FLASH_X, 13, 3.6 - f, MINT)
    for (let i = 0; i < 6; i++) p.rect(FLASH_X + 6 + i * 3 + t * 5, 13 + ((i * 5) % 9) - 4 + t * 3, 2, 2, MINT[2 + (i & 1)] ?? MINT[2])
  }),
  // Cámara: estrella de flash con anillo.
  photographer: () => strip(48, 44, 3, (p, f, t) => {
    const k = 1 - t * 0.55
    p.glow(FLASH_X + 14, 22, 20 * k, 20 * k, LIGHT[2], 0.55, true)
    for (let i = 0; i < 8; i++) ray(p, FLASH_X + 14, 22, i * 0.785, 1, (i % 2 ? 11 : 20) * k, i % 2 ? 1 : 2 * k, LIGHT)
    disc(p, FLASH_X + 14, 22, 5.5 * k, LIGHT)
    if (f > 0) ring(p, FLASH_X + 14, 22, 9 + t * 9, 9 + t * 9, 1, LIGHT, 0.7)
  }),
  // Emisor sónico: arcos violeta que salen del plato.
  paleontologist: () => strip(34, 34, 3, (p, _f, t) => {
    for (let k = 0; k < 3; k++) ring(p, FLASH_X - 2, 17, 6 + k * 5 + t * 6, 6 + k * 5 + t * 6, k === 0 ? 3 : 2, VIOLET, 1 - k * 0.2 - t * 0.3, -0.8, 0.8)
    if (t < 0.6) disc(p, FLASH_X, 17, 3, VIOLET)
  }),
  // Lanzador térmico: lengua de fuego ámbar.
  ranger: () => strip(38, 28, 3, (p, f, t) => {
    p.glow(FLASH_X + 8, 14, 16, 12, AMBER[1], 0.5 - t * 0.2, true)
    for (const [a, l, w] of [[0, 27, 4], [-0.45, 16, 2.4], [0.45, 16, 2.4], [-0.95, 9, 1.6], [0.95, 9, 1.6]] as const) ray(p, FLASH_X, 14, a + Math.sin(f * 2 + a) * 0.08, 0, l * (1 - t * 0.5), w * (1 - t * 0.5), AMBER)
    disc(p, FLASH_X + 1, 14, 4.6 - f, AMBER)
  }),
  // Bio-emisor: anillos verdes y chispa de plasma.
  engineer: () => strip(34, 34, 3, (p, f, t) => {
    for (let k = 0; k < 3; k++) ring(p, FLASH_X + 2 + k * 7 + t * 2, 17, 2 + k * 1.3 + t, 5 + k * 3 + t * 3, 2, LEAF, 1 - k * 0.2 - t * 0.25)
    if (f < 2) for (let i = 0; i < 3; i++) zap(p, FLASH_X, 17, FLASH_X + 14 + i * 3, 10 + i * 7, 3, i + f * 5, LEAF)
    disc(p, FLASH_X, 17, 3.4 - f * 0.8, LEAF)
  }),
}

/** Estela del dardo: hilo menta que se deshace en gotas. */
const dartTrail = (): Strip => strip(40, 11, 3, (p, f) => {
  for (let x = 0; x < 40; x++) {
    const k = x / 40
    const y = 5 + Math.sin(x * 0.5 + f * 2.1) * (1 - k) * 1.6
    p.put(x, y, MINT[k > 0.6 ? 3 : 2], k)
    if (k > 0.35) {
      p.put(x, y - 1, MINT[1], k * 0.55)
      p.put(x, y + 1, MINT[1], k * 0.55)
    }
  }
  for (let i = 0; i < 6; i++) p.rect(3 + i * 6 + f, 5 + ((i * 5 + f * 2) % 7) - 3, i % 3 === 0 ? 2 : 1, i % 3 === 0 ? 2 : 1, MINT[i & 1 ? 2 : 1], 0.85)
})

/** Horneado perezoso: cada pieza, la primera vez que se dispara. */
export class ShotArt {
  private readonly shots = new Map<ShotKind, Strip>()
  private readonly beams = new Map<BeamId, Strip>()
  private readonly flashes = new Map<SpecialistId, Strip>()
  private readonly impacts = new Map<Glow, Strip>()
  private readonly crits = new Map<Glow, Strip>()
  private trailStrip: Strip | null = null

  shot(k: ShotKind): Strip {
    let s = this.shots.get(k)
    if (!s) this.shots.set(k, (s = SHOTS[k]()))
    return s
  }

  beam(k: BeamId): Strip {
    let s = this.beams.get(k)
    if (!s) this.beams.set(k, (s = BEAMS[k]()))
    return s
  }

  flash(id: SpecialistId): Strip {
    let s = this.flashes.get(id)
    if (!s) this.flashes.set(id, (s = FLASHES[id]()))
    return s
  }

  impact(k: ShotKind, crit: boolean): Strip {
    const c = PULSE[k]
    const m = crit ? this.crits : this.impacts
    let s = m.get(c)
    if (!s) m.set(c, (s = impact(c, crit)))
    return s
  }

  trail(): Strip {
    return (this.trailStrip ??= dartTrail())
  }
}
