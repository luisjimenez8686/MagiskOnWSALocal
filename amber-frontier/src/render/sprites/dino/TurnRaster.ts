import type { Mat } from './palette'
import { LX, LY, LZ, Raster, skinAt, type CommitO, type Spot, type TubeO } from './Raster'

/**
 * El mismo animal, girado. Recibe las mismas órdenes de dibujo que `Raster` (en coordenadas de perfil) más lo que cada
 * pieza dice de su sitio a lo ancho (`lane`, `lean`, `girth`, `thick`, `pair`), y las proyecta con profundidad: cada
 * tubo es un cuerpo con volumen y cada lámina tiene su grueso. Así los colores salen de los materiales del propio
 * animal y no de estirar el perfil. Solo se usa al hornear.
 */

const NONE = -1e6
/** Lo que puede quedar detrás de la piel un detalle pintado encima antes de darse por tapado (px). */
const SLACK = 2.6
/** Salto de fondo a partir del cual una pieza se recorta contra lo que tiene detrás. */
const GAP = 1.3
/** Y a partir del cual una misma pieza se dobla sobre sí misma (el cuello delante del pecho). */
const FOLD = 4.5

export class TurnRaster extends Raster {
  override readonly turned = true
  private c = 1
  private n = 0
  /** Eje de giro en el perfil. */
  private ax = 0
  private readonly mid: number
  /** Luz: de lado de perfil, de frente cuando mira de frente (así el paso de un lado a otro no salta). */
  private lx = LX
  // Fondo de lo dibujado, de la pieza y del tubo en curso.
  private readonly zb: Float32Array
  private readonly pz: Float32Array
  private readonly tz: Float32Array
  private readonly tl: Float32Array
  // Costado del perfil: fondo de la piel visible y de la pieza en curso.
  private readonly sz: Float32Array
  private readonly qz: Float32Array
  private sx0 = 0
  private sy0 = 0
  private sx1 = -1
  private sy1 = -1
  private vx0 = 0
  private vy0 = 0
  private vx1 = -1
  private vy1 = -1
  private readonly a: Spot = { x: 0, y: 0, z: 0 }
  private readonly b: Spot = { x: 0, y: 0, z: 0 }

  constructor(w: number, h: number) {
    super(w, h)
    this.mid = Math.floor(w / 2)
    const k = w * h
    this.zb = new Float32Array(k)
    this.pz = new Float32Array(k)
    this.tz = new Float32Array(k)
    this.tl = new Float32Array(k)
    this.sz = new Float32Array(k)
    this.qz = new Float32Array(k)
  }

  /** Columna del lienzo en la que queda el eje de giro. */
  get axis(): number { return this.mid }

  /** Prepara un ángulo (0 = perfil, π/2 = de frente) alrededor de la columna `ax` del perfil. */
  aim(phi: number, ax: number): void {
    this.clear()
    this.c = Math.cos(phi)
    this.n = this.facing = Math.sin(phi)
    this.lx = LX * this.c
    this.ax = ax
  }

  override clear(): void {
    super.clear()
    this.zb.fill(NONE)
    this.sz.fill(NONE)
    this.qz.fill(NONE)
    this.sideOff()
    this.viewOff()
  }

  private sideOff(): void {
    this.sx0 = this.w
    this.sy0 = this.h
    this.sx1 = -1
    this.sy1 = -1
  }

  private viewOff(): void {
    this.x0 = this.w
    this.y0 = this.h
    this.x1 = -1
    this.y1 = -1
  }

  /** El recorte que lleva la clase base es el del perfil: aquí no sirve. */
  protected override grow(): void { /* ver `see` y `flank` */ }

  private see(x: number, y0: number, y1: number): void {
    if (x < this.x0) this.x0 = x
    if (x > this.x1) this.x1 = x
    if (y0 < this.y0) this.y0 = y0
    if (y1 > this.y1) this.y1 = y1
  }

  /** Apunta en el perfil hasta dónde llega la piel por el lado de quien mira. */
  private flank(xx: number, yy: number, z: number): void {
    if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return
    const i = yy * this.w + xx
    if (z > (this.qz[i] ?? NONE)) this.qz[i] = z
    if (xx < this.sx0) this.sx0 = xx
    if (xx > this.sx1) this.sx1 = xx
    if (yy < this.sy0) this.sy0 = yy
    if (yy > this.sy1) this.sy1 = yy
  }

  /** Lado (−1 o 1) y distancia al plano central del punto (x, y) de la pieza en curso. */
  private outward(x: number, y: number): number {
    const l = this.lean
    return Math.abs(this.lane) + (l ? l(x, y) : 0)
  }

  // ---------------------------------------------------------------- tubos

  protected override ball(id: number, x0: number, y0: number, r: number, tx: number, ty: number, u: number, arc: number): void {
    const w = this.girth
    const { c, n, warp } = this
    let x = x0
    let y = y0
    let side = this.lane < 0 ? -1 : 1
    let out = this.outward(x0, y0)
    if (warp) {
      const p = this.a
      warp(x0, y0, p)
      x = p.x
      y = p.y
      side = p.z < 0 ? -1 : 1
      out = Math.abs(p.z)
    }
    // Costado (para lo que se pinta encima).
    const near = side > 0 || this.pair ? out : -out
    const sy0 = Math.max(0, Math.ceil(y - r))
    const sy1 = Math.min(this.floor, Math.floor(y + r))
    for (let yy = sy0; yy <= sy1; yy++) {
      const h = r * r - (yy - y) * (yy - y)
      if (h < 0) continue
      const e = Math.sqrt(h)
      for (let xx = Math.ceil(x - e); xx <= x + e; xx++) this.flank(xx, yy, near + w * Math.sqrt(Math.max(0, h - (xx - x) * (xx - x))))
    }
    const k = Math.sqrt(c * c + w * w * n * n)
    const lx = this.lx
    // Un cuello erguido da el vientre a quien lo mira de frente: se estrecha a una franja para que no se coma el color.
    const slim = 1 + 5 * Math.min(1, Math.abs(ty) * n * 1.2)
    for (let m = 0; m < (this.pair ? 2 : 1); m++) {
      const z = (m === 0 ? side : -side) * out
      const cx = this.mid + (x - this.ax) * c + z * n
      const cz = -(x - this.ax) * n + z * c
      for (let yy = sy0; yy <= sy1; yy++) {
        const b = yy - y
        const h = r * r - b * b
        if (h < 0) continue
        const rho = Math.sqrt(h)
        const hw = Math.max(0.5, rho * k)
        const xa = Math.max(0, Math.ceil(cx - hw))
        const xb = Math.min(this.w - 1, Math.floor(cx + hw))
        for (let xx = xa; xx <= xb; xx++) {
          const v = (xx - cx) / hw
          const s = Math.sqrt(Math.max(0, 1 - v * v))
          // Punto de la piel que da a quien mira: `a` a lo largo del perfil y `q` a lo ancho (sin el factor de anchura).
          const a = (rho * (v * c - s * w * n)) / k
          const q = (rho * (v * w * n + s * c)) / k
          const zz = cz - a * n + w * q * c
          const i = yy * this.w + xx
          if (this.stampId[i] === id && (this.tz[i] ?? 0) >= zz) continue
          this.stampId[i] = id
          this.tz[i] = zz
          this.bu[i] = u
          const side0 = (a * -ty + b * tx) / r
          this.bn[i] = side0 < 0 ? -Math.pow(-side0, slim) : side0
          this.ba[i] = arc
          this.bx[i] = x0 + a + (z + w * q) * n
          const nq = q / w
          const len = Math.sqrt(a * a + b * b + nq * nq) || 1
          this.tl[i] = (((a * c + nq * n) * lx + b * LY + (nq * c - a * n) * LZ)) / len
        }
        if (xb >= xa) {
          if (xa < this.vx0) this.vx0 = xa
          if (xb > this.vx1) this.vx1 = xb
          if (yy < this.vy0) this.vy0 = yy
          if (yy > this.vy1) this.vy1 = yy
        }
      }
    }
  }

  protected override skin(id: number, m: Mat, o: TubeO): void {
    const openTo = o.openTo ?? -1
    const openFrom = o.openFrom ?? 2
    for (let yy = this.vy0; yy <= this.vy1; yy++) {
      for (let xx = this.vx0; xx <= this.vx1; xx++) {
        const i = yy * this.w + xx
        if (this.stampId[i] !== id) continue
        const z = this.tz[i] ?? 0
        // Lo que se añade después a la misma pieza va encima mientras no quede claramente detrás.
        if (this.mark[i] !== 0 && z + 0.8 + this.over < (this.pz[i] ?? 0)) continue
        const u = this.bu[i] ?? 0
        const k = skinAt(m, o, u, this.bn[i] ?? 0, this.ba[i] ?? 0, this.tl[i] ?? 0, Math.round(this.bx[i] ?? 0), yy)
        this.mark[i] = u <= openTo || u >= openFrom ? 2 : 1
        this.pm[i] = k >> 3
        this.pt[i] = k & 7
        this.pz[i] = z
        this.see(xx, yy, yy)
      }
    }
    this.vx0 = this.w
    this.vy0 = this.h
    this.vx1 = -1
    this.vy1 = -1
  }

  // ---------------------------------------------------------------- láminas

  protected override cell(xx: number, yy: number, m: Mat, t: number, open: boolean): void {
    const { c, n, warp } = this
    const th = typeof this.thick === 'number' ? this.thick : this.thick(xx, yy)
    let x = xx
    let y0 = yy
    let y1 = yy
    let side = this.lane < 0 ? -1 : 1
    let out = this.outward(xx, yy)
    // Lo que cambian el avance y el fondo hasta el píxel de al lado: se rellena para que no queden huecos.
    let dx = 1
    let dz = this.lean ? Math.max(Math.abs(this.outward(xx + 1, yy) - out), Math.abs(this.outward(xx, yy + 1) - out)) : 0
    if (warp) {
      const p = this.a
      const q = this.b
      warp(xx, yy, p)
      side = p.z < 0 ? -1 : 1
      out = Math.abs(p.z)
      x = p.x
      y0 = y1 = Math.round(p.y)
      warp(xx + 1, yy, q)
      dx = Math.abs(q.x - p.x)
      dz = Math.abs(q.z - p.z)
      let dy = q.y - p.y
      warp(xx, yy + 1, q)
      dx = Math.max(dx, Math.abs(q.x - p.x))
      dz = Math.max(dz, Math.abs(q.z - p.z))
      if (Math.abs(q.y - p.y) > Math.abs(dy)) dy = q.y - p.y
      y0 = Math.round(p.y - Math.abs(dy) * 0.5)
      y1 = Math.round(p.y + Math.abs(dy) * 0.5)
    }
    y0 = Math.max(0, y0)
    y1 = Math.min(this.floor, y1)
    if (y1 < y0) return
    const near = side > 0 || this.pair ? out : -out
    for (let yo = y0; yo <= y1; yo++) this.flank(Math.round(x), yo, near + th)
    const half = Math.min(9, 0.5 * dx * c + (th + 0.5 * dz) * n)
    for (let k = 0; k < (this.pair ? 2 : 1); k++) {
      const z = (k === 0 ? side : -side) * out
      const cx = this.mid + (x - this.ax) * c + z * n
      const cz = -(x - this.ax) * n + z * c
      let xa = Math.ceil(cx - half)
      let xb = Math.floor(cx + half)
      if (xb < xa) xa = xb = Math.round(cx)
      xa = Math.max(0, xa)
      xb = Math.min(this.w - 1, xb)
      for (let px = xa; px <= xb; px++) {
        const zz = cz + th * c
        for (let yo = y0; yo <= y1; yo++) {
          const i = yo * this.w + px
          if (this.mark[i] !== 0 && zz + 0.4 + this.over < (this.pz[i] ?? 0)) continue
          this.mark[i] = open ? 2 : 1
          this.pm[i] = m
          this.pt[i] = t
          this.pz[i] = zz
        }
        this.see(px, y0, y1)
      }
    }
  }

  // ---------------------------------------------------------------- detalles pintados encima

  /** Fondo de la piel del costado en (x, y), o la más cercana a unos píxeles; `NONE` si no hay. */
  private skinZ(x: number, y: number, reach = 3): number {
    for (let d = 0; d <= reach; d++) {
      let best = NONE
      for (let yy = y - d; yy <= y + d; yy++) for (let xx = x - d; xx <= x + d; xx++) {
        if (Math.max(Math.abs(xx - x), Math.abs(yy - y)) !== d || xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) continue
        const z = this.sz[yy * this.w + xx] ?? NONE
        if (z > best) best = z
      }
      if (best > NONE) return best
    }
    return NONE
  }

  /** Sitios (a uno o a los dos lados) en los que cae algo pintado en (x, y); devuelve cuántos y los deja en `spots`. */
  private readonly spots: [number, number] = [0, 0]
  private sides(x: number, y: number): number {
    const s = this.spots
    if (this.pair) {
      s[0] = this.outward(x, y)
      s[1] = -s[0]
      return s[0] === 0 ? 1 : 2
    }
    const z = this.skinZ(x, y)
    if (this.lane !== 0) {
      s[0] = z === NONE ? this.lane : z
      return 1
    }
    s[0] = z === NONE ? 0 : z
    s[1] = -s[0]
    return Math.abs(s[0]) < 0.5 ? 1 : 2
  }

  override put(x: number, y: number, m: Mat, tone = 2, only = false): void {
    let xx = Math.round(x)
    let yy = Math.round(y)
    if (this.warp) {
      const p = this.a
      this.warp(x, y, p)
      xx = Math.round(p.x)
      yy = Math.round(p.y)
      if (yy >= 0 && yy < this.h) this.plot(p.x, yy, p.z, m, tone, only, 0)
      return
    }
    if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return
    if (only && (this.sz[yy * this.w + xx] ?? NONE) === NONE) return
    const count = this.sides(xx, yy)
    // En la piel que mira de frente, un píxel del perfil abarca varios.
    let wide = 0
    if (only && !this.pair) {
      const l = this.sz[yy * this.w + xx - 1] ?? NONE
      const z = this.sz[yy * this.w + xx] ?? NONE
      if (l !== NONE && z !== NONE) wide = Math.min(1.5, Math.abs(z - l) * this.n * 0.5)
    }
    for (let k = 0; k < count; k++) this.plot(xx, yy, this.spots[k] ?? 0, m, tone, only, wide)
  }

  private plot(x: number, yy: number, z: number, m: Mat, tone: number, only: boolean, wide: number): void {
    const px = this.mid + (x - this.ax) * this.c + z * this.n
    const zz = -(x - this.ax) * this.n + z * this.c
    for (let xx = Math.round(px - wide); xx <= Math.round(px + wide); xx++) {
      if (xx < 0 || xx >= this.w) continue
      const i = yy * this.w + xx
      const empty = this.mat[i] === 0 || this.tone[i] === 5
      if (empty ? only : zz + SLACK + this.over < (this.zb[i] ?? 0)) continue
      this.mat[i] = m
      this.tone[i] = tone
      if (empty) this.zb[i] = zz
    }
  }

  override matAt(x: number, y: number): number {
    const xx = Math.round(x)
    const yy = Math.round(y)
    if (xx < 0 || yy < 0 || xx >= this.w || yy >= this.h) return 0
    return (this.sz[yy * this.w + xx] ?? NONE) === NONE ? 0 : 1
  }

  override shade(x: number, y: number, d: number): void {
    const x1 = Math.round(x)
    const yy = Math.round(y)
    if (this.warp || this.matAt(x1, yy) === 0) return
    const count = this.sides(x1, yy)
    for (let k = 0; k < count; k++) {
      const z = this.spots[k] ?? 0
      const xx = Math.round(this.mid + (x1 - this.ax) * this.c + z * this.n)
      if (xx < 0 || xx >= this.w) continue
      const i = yy * this.w + xx
      const t = this.tone[i] ?? 0
      if (this.mat[i] === 0 || t > 4 || -(x1 - this.ax) * this.n + z * this.c + SLACK < (this.zb[i] ?? 0)) continue
      this.tone[i] = Math.max(0, Math.min(4, t + d))
    }
  }

  /** Los ojos: siempre redondos, a los dos lados de la cabeza; el del otro lado asoma cuando ya casi mira de frente. */
  override decal(x0: number, y0: number, w: number, h: number, at: (x: number, y: number) => number): void {
    const ex = x0 + w / 2 - 0.5
    const ey = Math.min(this.h - 1, Math.max(0, Math.round(y0 + h / 2 - 0.5)))
    const skin = this.pair ? this.outward(ex, ey) : this.skinZ(Math.round(ex), ey, 4)
    const out = skin === NONE ? 0 : skin * 0.86
    for (const side of [-1, 1]) {
      const face = 0.5 * this.n + side * 0.87 * this.c
      if (face < 0.16) continue
      const z = side * out
      const wide = Math.max(2, Math.round(w * Math.min(1, 0.6 + face * 0.5)))
      const left = Math.round(this.mid + (ex - this.ax) * this.c + z * this.n - wide / 2 + 0.5)
      const zz = -(ex - this.ax) * this.n + z * this.c
      for (let y = 0; y < h; y++) for (let x = 0; x < wide; x++) {
        const k = at(Math.min(w - 1, Math.floor(((x + 0.5) * w) / wide)), y)
        const px = left + x
        const py = y0 + y
        if (k === 0 || px < 0 || py < 0 || px >= this.w || py >= this.h) continue
        const i = py * this.w + px
        if (this.mat[i] === 0 || zz + 4.5 < (this.zb[i] ?? 0)) continue
        this.mat[i] = k >> 3
        this.tone[i] = k & 7
      }
    }
  }

  // ---------------------------------------------------------------- cierre

  override commit(o: CommitO = {}): void {
    this.settle()
    if (this.x1 < this.x0) return
    const w = this.w
    const { mark, mat, tone, zb, pz, pm, pt } = this
    const x0 = Math.max(0, this.x0 - 2)
    const y0 = Math.max(0, this.y0 - 2)
    const x1 = Math.min(w - 1, this.x1 + 2)
    const y1 = Math.min(this.h - 1, this.y1 + 3)
    const bias = 0.6 + this.over
    // Lo que queda detrás de algo ya dibujado no se ve (marca 3): el contorno de lo de delante pasa a ser línea interior.
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x
      if (mark[i] === 0 || mat[i] === 0 || (pz[i] ?? 0) + bias >= (zb[i] ?? 0)) continue
      mark[i] = 3
      if (tone[i] === 5) tone[i] = 6
    }
    const seen = (i: number): boolean => mark[i] === 1 || mark[i] === 2
    if (o.ao) {
      for (let y = y1; y > y0 + 1; y--) for (let x = x0; x <= x1; x++) {
        const i = y * w + x
        if (seen(i) || mat[i] === 0) continue
        const k = mark[i - w] === 1 ? i - w : mark[i - 2 * w] === 1 ? i - 2 * w : y > y0 + 3 && mark[i - 3 * w] === 1 ? i - 3 * w : -1
        if (k < 0 || (pz[k] ?? 0) < (zb[i] ?? 0) + GAP) continue
        const t = tone[i] ?? 0
        if (t > 0 && t < 5) tone[i] = t - 1
      }
    }
    if (!o.bare) {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * w + x
        if (seen(i)) continue
        let k = -1
        let closed = false
        if (y > 0 && seen(i - w)) { k = i - w; closed ||= mark[k] === 1 }
        if (y < this.h - 1 && seen(i + w)) { k = i + w; closed ||= mark[k] === 1 }
        if (x > 0 && seen(i - 1)) { k = i - 1; closed ||= mark[k] === 1 }
        if (x < w - 1 && seen(i + 1)) { k = i + 1; closed ||= mark[k] === 1 }
        if (k < 0) continue
        if (mat[i] !== 0) {
          if (!closed || (pz[k] ?? 0) < (zb[i] ?? 0) + GAP) continue
          tone[i] = tone[i] === 5 ? 5 : 6
        } else tone[i] = 5
        mat[i] = pm[k] ?? 0
        zb[i] = pz[k] ?? 0
      }
    }
    // Un salto de fondo brusco; el de una piel muy inclinada crece poco a poco y no cuenta.
    const folds = (i: number, d: number): boolean => {
      if (!seen(i + d)) return false
      const z = pz[i] ?? 0
      const jump = (pz[i + d] ?? 0) - z
      if (jump <= FOLD) return false
      return seen(i - d) ? jump > 2.2 * Math.abs(z - (pz[i - d] ?? 0)) : seen(i + 2 * d) && jump > 4 * Math.abs((pz[i + 2 * d] ?? 0) - (pz[i + d] ?? 0))
    }
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const i = y * w + x
      if (!seen(i)) continue
      const z = pz[i] ?? 0
      // Doblez de la propia pieza: el borde de lo que queda delante, sobre lo de detrás.
      const fold = !o.bare && ((x > 0 && folds(i, -1)) || (x < w - 1 && folds(i, 1)) || (y > 0 && folds(i, -w)) || (y < this.h - 1 && folds(i, w)))
      mat[i] = pm[i] ?? 0
      tone[i] = fold ? 6 : pt[i] ?? 0
      zb[i] = z
    }
    for (let y = y0; y <= y1; y++) mark.fill(0, y * w + x0, y * w + x1 + 1)
    this.viewOff()
  }

  /** La pieza pasa a ser la piel visible del perfil. */
  private settle(): void {
    for (let y = this.sy0; y <= this.sy1; y++) for (let x = this.sx0; x <= this.sx1; x++) {
      const i = y * this.w + x
      const z = this.qz[i] ?? NONE
      if (z === NONE) continue
      this.sz[i] = z
      this.qz[i] = NONE
    }
    this.sideOff()
  }
}

