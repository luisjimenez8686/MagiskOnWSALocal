import { CLADE_IDS, type CladeId, type CladeTier } from '../game/progression/Cladogram'
import { Painter, rgb, type RGB } from './art/Painter'

/**
 * (L4·55) Árbol del cladograma: las ocho ramas de la vida salen de un tronco común y se abren en sus nudos. La rama
 * estudiada a medias reverdece y la completa da flor de ámbar; el resto sigue en madera seca.
 */
export const TREE_W = 328
export const TREE_H = 58
/** Orden de las puntas, de la rama más antigua a la más reciente: es el que deja el árbol sin cruces. */
export const TREE_ORDER: readonly CladeId[] = ['permian', 'marine', 'pterosaur', 'sauropod', 'theropod', 'thyreophoran', 'ornithopod', 'ceratopsian']
/** Centro de la punta `i`, en px del árbol. */
export const tipX = (i: number): number => Math.round((TREE_W / CLADE_IDS.length) * (i + 0.5))

interface Joint {
  /** Puntas que cuelgan de él (de la primera a la última, contiguas). */
  a: number
  b: number
  y: number
}
/** Nudos, de la punta al tronco: ornitisquios, saurisquios, dinosaurios, arcosaurios, diápsidos y raíz común. */
const JOINTS: readonly Joint[] = [
  { a: 6, b: 7, y: 14 },
  { a: 5, b: 7, y: 21 },
  { a: 3, b: 4, y: 17 },
  { a: 3, b: 7, y: 28 },
  { a: 2, b: 7, y: 35 },
  { a: 1, b: 7, y: 42 },
  { a: 0, b: 7, y: 49 },
]

const DRY: readonly RGB[] = [rgb('#3a3430'), rgb('#5d534a'), rgb('#7d7064')]
const LIVE: readonly RGB[] = [rgb('#3f2a16'), rgb('#7a5228'), rgb('#b07c3e')]
const GILT: readonly RGB[] = [rgb('#6b3d08'), rgb('#d08a1c'), rgb('#ffd976')]
const DRY_MID = rgb('#5d534a')
const WHITE = rgb('#fffbea')
const LEAF = [rgb('#2f6b2f'), rgb('#4f9a3a'), rgb('#9bd15a')] as const
const BLOOM = [rgb('#b45309'), rgb('#fbbf24'), rgb('#fff3c4')] as const

/** Rama curva: sale casi tumbada del nudo y se endereza hacia la punta. Se afina de `r0` a `r1`. */
function limb(p: Painter, x0: number, y0: number, x1: number, y1: number, r0: number, r1: number, c: readonly RGB[]): void {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3))
  for (let pass = 0; pass < 3; pass++) for (let i = 0; i <= n; i++) {
    const f = i / n
    const x = Math.round(x0 + (x1 - x0) * Math.sin((f * Math.PI) / 2))
    const y = Math.round(y0 + (y1 - y0) * (1 - Math.cos((f * Math.PI) / 2)))
    const w = r0 + (r1 - r0) * f
    // Primero la sombra por debajo, luego el cuerpo y al final la luz de arriba.
    const col = c[pass] ?? c[0] ?? DRY_MID
    if (pass === 0) for (let d = -Math.floor(w); d <= Math.floor(w) + 1; d++) p.put(x, y + d, col)
    else if (pass === 1) for (let d = -Math.floor(w); d <= Math.floor(w); d++) p.put(x + d, y, col)
    else p.put(x - Math.floor(w), y - Math.floor(w * 0.6), col, 0.85)
  }
}

/** Copa de la punta: hojas si la rama va por la mitad y flor de ámbar si está completa. */
function crown(p: Painter, x: number, y: number, tier: CladeTier, s: number): void {
  if (tier === 0) {
    // Ramitas secas.
    for (const [dx, dy] of [[-1, -1], [-2, -2], [-3, -2], [1, 0], [2, -1], [3, -2], [4, -2]] as const) p.put(x + dx, y + dy, DRY_MID)
    return
  }
  const leaf = tier === 2 ? BLOOM : LEAF
  for (const [dx, dy, r] of [[-7, 1, 3], [7, 0, 3], [-3, -2, 3.4], [4, -2, 3.4], [0, 1, 3]] as const) {
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const d = Math.hypot(i, j * 1.25)
      if (d > r) continue
      const v = (dx + i) * 0.22 + dy + j
      const k = v < -2.4 ? 2 : v > 1.6 ? 0 : 1
      p.put(x + dx + i, y + dy + j, leaf[k])
    }
  }
  for (let i = 0; i < 5; i++) p.put(x - 8 + ((i * 5 + s * 3) % 17), y - 4 + ((i * 3 + s) % 7), tier === 2 ? WHITE : leaf[2])
}

export function cladeTree(tiers: readonly CladeTier[], selected: number): HTMLCanvasElement {
  const p = new Painter(TREE_W, TREE_H)
  const woodOf = (t: number): readonly RGB[] => (t >= 2 ? GILT : t >= 1 ? LIVE : DRY)
  const best = (a: number, b: number): number => {
    let m = 0
    for (let i = a; i <= b; i++) m = Math.max(m, tiers[i] ?? 0)
    return m
  }
  const mid = (j: Joint): number => (tipX(j.a) + tipX(j.b)) / 2
  // Suelo y raíces.
  const root = JOINTS[JOINTS.length - 1]!
  const rx = Math.round(mid(root))
  for (let x = rx - 46; x <= rx + 46; x++) {
    const h = Math.round(4 * Math.sqrt(Math.max(0, 1 - ((x - rx) / 46) ** 2)))
    for (let y = 0; y < h; y++) p.put(x, TREE_H - 1 - y, y === h - 1 ? rgb('#5d7a35') : rgb('#4a3a28'))
  }
  // Ramas, de la más honda a la punta: cada nudo une su grupo con el siguiente.
  limb(p, rx, TREE_H - 2, rx, root.y, 3, 2, woodOf(best(0, 7)))
  for (let j = JOINTS.length - 1; j >= 0; j--) {
    const joint = JOINTS[j]!
    const x = mid(joint)
    for (let i = joint.a; i <= joint.b; i++) {
      // ¿Cuelga de un nudo más alto? Entonces hasta ese nudo; si no, hasta la punta.
      let up: Joint | null = null
      for (let k = j - 1; k >= 0; k--) {
        const o = JOINTS[k]!
        if (o.a <= i && i <= o.b && o.a >= joint.a && o.b <= joint.b) {
          up = o
          break
        }
      }
      if (up) {
        if (i === up.a) limb(p, x, joint.y, mid(up), up.y, 2, 1.4, woodOf(best(up.a, up.b)))
      } else limb(p, x, joint.y, tipX(i), 6, 1.2, 0, woodOf(tiers[i] ?? 0))
    }
  }
  for (const j of JOINTS) {
    const c = woodOf(best(j.a, j.b))
    const x = Math.round(mid(j))
    for (let y = -2; y <= 2; y++) for (let k = -2; k <= 2; k++) if (Math.abs(k) + Math.abs(y) < 4) p.put(x + k, j.y + y, k + y < 0 ? c[2]! : c[1]!)
  }
  tiers.forEach((t, i) => crown(p, tipX(i), 6, t, i))
  // Punta elegida: un trazo de luz que la une con su retrato.
  if (selected >= 0) {
    const x = tipX(selected)
    for (let k = -8; k <= 8; k++) p.put(x + k, 0, BLOOM[Math.abs(k) < 5 ? 2 : 1])
    for (let y = 1; y < 5; y++) p.put(x, y, BLOOM[2])
  }
  return p.canvas()
}
