import { DISTRICTS, SHOAL } from '../config'
import { ParkSystem, type ParkWalker } from '../ParkSystem'
import { ALSO_IN, SPECIES, SPECIES_IDS, type SpeciesId } from '../speciesCatalog'

/** Quién forma cada banco: pececillos plateados, peces de colores, amonitas y, en las aguas hondas, peces linterna. */
export const SHOAL_KINDS = ['silver', 'reef', 'ammonite', 'lantern'] as const
export type ShoalKind = (typeof SHOAL_KINDS)[number]

const rnd = (n: number): number => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return v - Math.floor(v)
}

const SEA: readonly (readonly ShoalKind[])[] = [['silver', 'reef', 'ammonite'], ['reef', 'silver', 'ammonite'], ['silver', 'ammonite', 'reef']]
const DEEP: readonly ShoalKind[] = ['lantern', 'silver', 'ammonite']

/**
 * (L5·38) Los bancos de una laguna. La ruta de cada pez sale del reloj y de su número (nada que guardar); lo único que
 * recuerda es cuánto se ha apartado, para abrirse y cerrarse despacio. Las listas se crean una vez.
 */
export class Shoals {
  readonly count: number
  /** Sitio de cada uno (px desde el borde izquierdo de la laguna y desde arriba), hacia dónde mira (−1…1) y cuánto se ha apartado (px). */
  readonly x: Float32Array
  readonly y: Float32Array
  readonly face: Float32Array
  readonly away: Float32Array
  readonly kind: Uint8Array
  /** 1 = tras los animales, 2 = por delante. */
  readonly layer: Uint8Array
  private readonly lag: Float32Array
  private readonly ox: Float32Array
  private readonly oy: Float32Array
  private readonly dx: Float32Array
  private readonly dy: Float32Array
  private readonly school: Uint8Array
  private last = -1

  constructor(private readonly id: SpeciesId, private readonly seed = SPECIES_IDS.indexOf(id)) {
    // Uno de cada dos de los que bajan al Jardín Abisal tiene peces linterna.
    const kinds = seed % 2 === 0 && ALSO_IN.twilight_deep?.includes(id) ? DEEP : (SEA[seed % SEA.length] ?? DEEP)
    const n = kinds.reduce((a, k) => a + SHOAL.members[k], 0)
    this.count = n
    this.x = new Float32Array(n)
    this.y = new Float32Array(n)
    this.face = new Float32Array(n)
    this.away = new Float32Array(n)
    this.kind = new Uint8Array(n)
    this.layer = new Uint8Array(n)
    this.lag = new Float32Array(n)
    this.ox = new Float32Array(n)
    this.oy = new Float32Array(n)
    this.dx = new Float32Array(n)
    this.dy = new Float32Array(n)
    this.school = new Uint8Array(n)
    let i = 0
    for (const [s, k] of kinds.entries()) {
      const m = SHOAL.members[k]
      for (let j = 0; j < m; j++, i++) {
        // Reparto en espiral: ni en fila ni dos en el mismo sitio.
        const a = j * 2.4 + seed
        const r = Math.sqrt((j + 0.5) / m)
        this.kind[i] = SHOAL_KINDS.indexOf(k)
        this.school[i] = s
        this.layer[i] = s === 1 ? 2 : 1
        this.ox[i] = Math.cos(a) * r * SHOAL.spread[k][0]
        this.oy[i] = Math.sin(a) * r * SHOAL.spread[k][1]
        this.lag[i] = (this.ox[i] ?? 0) * -0.02 + rnd(i + seed * 7) * 1.4
      }
    }
  }

  /** Coloca a todos para una laguna de `w` px que empieza en `left`; solo escribe en sus listas. */
  update(left: number, w: number, time: number, walkers: readonly ParkWalker[]): void {
    const gone = this.last < 0 || time < this.last || time - this.last > 1
    const ease = gone ? 1 : Math.min(1, (time - this.last) * SHOAL.ease)
    const dash = gone ? Infinity : (time - this.last) * SHOAL.dash
    this.last = time
    const m = SHOAL.margin
    const span = Math.max(20, w - m * 2)
    const top = DISTRICTS.surface + 7
    const low = DISTRICTS.bed - 5
    for (let i = 0; i < this.count; i++) {
      const s = this.school[i] ?? 0
      const slow = this.kind[i] === 2 ? SHOAL.drift : 1
      const rate = SHOAL.rate * slow * (1 + rnd(this.seed * 3 + s) * 0.35)
      const at = (time - (this.lag[i] ?? 0) / slow) * rate + rnd(this.seed + s * 11) * 40
      const bx = m + span * (0.5 + 0.5 * Math.sin(at)) + (this.ox[i] ?? 0) * (0.86 + 0.14 * Math.sin(time * 0.21 + i))
      const by = top + (low - top) * ((SHOAL.depth[s] ?? 0.5) + 0.1 * Math.sin(at * 2.3 + s)) + (this.oy[i] ?? 0) + Math.sin(time * 0.9 + i * 1.7) * 1.4
      let gx = 0
      let gy = 0
      for (const q of walkers) {
        if (q.species !== this.id || q.crib || q.out || ParkSystem.leapProgress(q) > 0) continue
        const h = DISTRICTS.bodyH[SPECIES[q.species].size] * (q.baby ? 0.6 : 1)
        const rx = h * SHOAL.body + SHOAL.reach
        const ry = h * 0.5 + SHOAL.reach * 0.55
        const u = (bx + left - q.x) / rx
        const v = (by - ParkSystem.swimY(q, h)) / ry
        const d = Math.hypot(u, v)
        if (d >= 1) continue
        // De dentro del hueco al borde: cuanto más cerca, más se aparta, y nunca se juntan en la orilla del hueco.
        const to = SHOAL.gap + (1 - SHOAL.gap) * d
        const k = d < 0.05 ? 0 : (to - d) / d
        gx += u * k * rx * 0.6
        gy += (d < 0.05 ? (i % 2 ? 1 : -1) * SHOAL.gap : v * k) * ry
      }
      // Aprietan el paso, pero nunca más de lo que nada un pez.
      const vx = (gx - (this.dx[i] ?? 0)) * ease
      const vy = (gy - (this.dy[i] ?? 0)) * ease
      const cap = Math.min(1, dash / Math.max(0.001, Math.hypot(vx, vy)))
      this.dx[i] = (this.dx[i] ?? 0) + vx * cap
      this.dy[i] = (this.dy[i] ?? 0) + vy * cap
      const x = Math.min(w - m * 0.7, Math.max(m * 0.7, bx + (this.dx[i] ?? 0)))
      const y = Math.min(low, Math.max(top - 2, by + (this.dy[i] ?? 0)))
      this.x[i] = x
      this.y[i] = y
      this.away[i] = Math.hypot(x - bx, y - by)
      this.face[i] = Math.max(-1, Math.min(1, Math.cos(at) * 5))
    }
  }
}
