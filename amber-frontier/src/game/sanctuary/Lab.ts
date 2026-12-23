import { LAB } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { isSpeciesId, type SpeciesId } from '../speciesCatalog'
import type { Rng } from '../types'
import { PLAYABLE_BIOMES, type PlayableBiomeId } from '../world/biomes'
import { isTraitId, slotsFor, type TraitId } from './Genome'

/**
 * (L3·9–16) Laboratorio Vivo: esqueletos fósiles, Ámbar Puro, Cámara Climática, Catalizador de Morfo,
 * micro-muestras de ámbar e inclusiones. Lógica pura; GameWorld decide cuándo se tira cada hallazgo.
 */

/** (9, L4·39) Diez esqueletos icónicos, cinco piezas cada uno. El orden es estable (máscara de bits): añadir solo al final. */
export const SKELETON_IDS = ['trex', 'mosasaurus', 'argentinosaurus', 'quetzalcoatlus', 'spinosaurus', 'yutyrannus', 'triceratops', 'dimetrodon', 'sarcosuchus', 'gigantoraptor'] as const
export type SkeletonId = (typeof SKELETON_IDS)[number]
export const SKELETON_PIECES = ['skull', 'spine', 'ribs', 'limbs', 'tail'] as const
export type SkeletonPiece = (typeof SKELETON_PIECES)[number]
const FULL = (1 << SKELETON_PIECES.length) - 1

/** Bono permanente de cada esqueleto completo. */
export type SkeletonBonus = 'funds' | 'atk' | 'dna' | 'hatch' | 'hp' | 'def' | 'crit'
export const SKELETON_BONUS: Readonly<Record<SkeletonId, SkeletonBonus>> = {
  trex: 'atk', spinosaurus: 'atk', mosasaurus: 'dna', yutyrannus: 'dna', argentinosaurus: 'funds', quetzalcoatlus: 'hatch',
  triceratops: 'def', dimetrodon: 'hp', sarcosuchus: 'crit', gigantoraptor: 'hatch',
}

/** (16, L4·59) Veinte inclusiones de ámbar. El orden es estable (máscara de bits): añadir solo al final. */
export const INCLUSION_IDS = [
  'scorpion', 'dragonfly', 'feather', 'fern', 'ammonite', 'spider',
  'beetle', 'gecko', 'orchid', 'seedpod', 'millipede', 'cricket',
  'queen_ant', 'butterfly', 'iridescent_scale', 'cretaceous_flower', 'mite', 'moth', 'hatchling_tooth', 'quartz',
] as const
export type InclusionId = (typeof INCLUSION_IDS)[number]

/** (15) Micro-muestras. */
export type SampleKind = 'pollen' | 'resin' | 'microfossil'
export const SAMPLE_KINDS: readonly SampleKind[] = ['pollen', 'resin', 'microfossil']

export interface LabState {
  /** Piezas de cada esqueleto (bits de SKELETON_PIECES). */
  skeletons: Record<SkeletonId, number>
  /** Inclusiones halladas (bits de INCLUSION_IDS). */
  inclusions: number
  pureAmber: number
  autoRefine: boolean
  /** El próximo huevo se prepara con catalizador. */
  catalystNext: boolean
  /** Bioma al que está sintonizada la Cámara Climática. */
  chamber: PlayableBiomeId | null
  /** Segundos activos hacia la próxima micro-muestra; la muestra lista y su espera; impulso restante. */
  sampleTimer: number
  sample: SampleKind | null
  sampleLeft: number
  boostLeft: number
  /** (L4·52) La Cámara sigue sola al huevo (Paleontóloga Nv. 15); sintonizarla a mano lo apaga. */
  chamberAuto: boolean
  /** (L4·53) Banco de Semillas: combinaciones de rasgos guardadas (null = hueco libre). */
  bank: (TraitId[] | null)[]
  /** (L4·57) Relevo automático de huevos y especie marcada como objetivo. */
  autoEgg: boolean
  target: SpeciesId | null
  /** (L4·58) Segundos que quedan de Resonancia Genética. */
  resonanceLeft: number
}

export function newLabState(): LabState {
  return {
    skeletons: { trex: 0, mosasaurus: 0, argentinosaurus: 0, quetzalcoatlus: 0, spinosaurus: 0, yutyrannus: 0, triceratops: 0, dimetrodon: 0, sarcosuchus: 0, gigantoraptor: 0 },
    inclusions: 0, pureAmber: 0, autoRefine: false, catalystNext: false, chamber: null,
    sampleTimer: 0, sample: null, sampleLeft: 0, boostLeft: 0,
    chamberAuto: true, bank: Array.from({ length: LAB.bankSlots }, () => null), autoEgg: false, target: null, resonanceLeft: 0,
  }
}

export type PieceDrop = { skeleton: SkeletonId; piece: SkeletonPiece; complete: boolean }

function bitCount(v: number): number {
  let n = 0
  for (let x = v; x > 0; x >>= 1) n += x & 1
  return n
}

export class LabSystem {
  constructor(public state: LabState, private readonly rng: Rng) {}

  pieces(id: SkeletonId): number {
    return bitCount(this.state.skeletons[id])
  }

  hasPiece(id: SkeletonId, i: number): boolean {
    return (this.state.skeletons[id] & (1 << i)) !== 0
  }

  complete(id: SkeletonId): boolean {
    return this.state.skeletons[id] === FULL
  }

  get completeCount(): number {
    let n = 0
    for (const id of SKELETON_IDS) if (this.complete(id)) n++
    return n
  }

  /** Suma de bonos de los esqueletos completos de un tipo. */
  skeletonBonus(kind: SkeletonBonus): number {
    let n = 0
    for (const id of SKELETON_IDS) if (SKELETON_BONUS[id] === kind && this.complete(id)) n++
    return n * LAB.skeletonBonus
  }

  /** Pieza nueva al azar de un esqueleto incompleto, o null si todos están completos. */
  dropPiece(): PieceDrop | null {
    let open = 0
    for (const id of SKELETON_IDS) if (!this.complete(id)) open++
    if (open === 0) return null
    let k = Math.floor(this.rng() * open)
    for (const id of SKELETON_IDS) {
      if (this.complete(id) || k-- > 0) continue
      const mask = this.state.skeletons[id]
      const missing = SKELETON_PIECES.length - bitCount(mask)
      let j = Math.floor(this.rng() * missing)
      for (let i = 0; i < SKELETON_PIECES.length; i++) {
        if (mask & (1 << i) || j-- > 0) continue
        this.state.skeletons[id] = mask | (1 << i)
        return { skeleton: id, piece: SKELETON_PIECES[i] ?? 'skull', complete: this.complete(id) }
      }
    }
    return null
  }

  // ------------------------------------------------------------ (16) inclusiones

  hasInclusion(i: number): boolean {
    return (this.state.inclusions & (1 << i)) !== 0
  }

  get inclusionCount(): number {
    return bitCount(this.state.inclusions)
  }

  /** Inclusión nueva al azar, o null si ya están todas. */
  dropInclusion(): InclusionId | null {
    const missing = INCLUSION_IDS.length - this.inclusionCount
    if (missing <= 0) return null
    let j = Math.floor(this.rng() * missing)
    for (let i = 0; i < INCLUSION_IDS.length; i++) {
      if (this.hasInclusion(i) || j-- > 0) continue
      this.state.inclusions |= 1 << i
      return INCLUSION_IDS[i] ?? null
    }
    return null
  }

  // ------------------------------------------------------------ (13) Ámbar Puro

  /** Convierte el ADN sobrante en Ámbar Puro; devuelve el ADN gastado. */
  refine(dna: number): number {
    const amber = Math.floor(dna / LAB.dnaPerAmber)
    if (amber <= 0) return 0
    this.state.pureAmber = Math.min(99999, this.state.pureAmber + amber)
    return amber * LAB.dnaPerAmber
  }

  spendAmber(n: number): boolean {
    if (this.state.pureAmber < n) return false
    this.state.pureAmber -= n
    return true
  }

  // ------------------------------------------------------------ (15) micro-ámbar

  /**
   * Un segundo de juego. `active`: hubo actividad o Pomodoro. Devuelve 'ready' al aparecer una
   * muestra y 'auto' si se recogió sola al vencer su espera.
   */
  second(active: boolean): 'ready' | 'auto' | null {
    const s = this.state
    if (s.boostLeft > 0) s.boostLeft--
    if (s.resonanceLeft > 0) s.resonanceLeft--
    if (s.sample !== null) {
      s.sampleLeft--
      if (s.sampleLeft > 0) return null
      this.collect()
      return 'auto'
    }
    if (!active) return null
    s.sampleTimer++
    if (s.sampleTimer < LAB.sampleEvery) return null
    s.sampleTimer = 0
    s.sample = SAMPLE_KINDS[Math.floor(this.rng() * SAMPLE_KINDS.length)] ?? 'resin'
    s.sampleLeft = LAB.sampleWait
    return 'ready'
  }

  /** Recoge la micro-muestra lista: impulso de ADN. */
  collect(): boolean {
    const s = this.state
    if (s.sample === null) return false
    s.sample = null
    s.sampleLeft = 0
    s.boostLeft = LAB.sampleBoostSeconds
    return true
  }

  // ------------------------------------------------------------ (L4·58) Resonancia Genética

  get resonating(): boolean {
    return this.state.resonanceLeft > 0
  }

  /** Sobrecarga el laboratorio; repetirla suma tiempo hasta el tope. */
  resonate(): boolean {
    const s = this.state
    if (s.resonanceLeft >= LAB.resonanceMax || !this.spendAmber(LAB.resonanceCost)) return false
    s.resonanceLeft = Math.min(LAB.resonanceMax, s.resonanceLeft + LAB.resonanceSeconds)
    return true
  }

  // ------------------------------------------------------------ (L4·53) Banco de Semillas

  /** Guarda una combinación en un hueco (vacía o fuera de rango, no hace nada). */
  store(slot: number, traits: readonly TraitId[]): boolean {
    if (slot < 0 || slot >= LAB.bankSlots || traits.length === 0) return false
    this.state.bank[slot] = traits.slice(0, slotsFor(100))
    return true
  }

  /** Bono de ADN del impulso activo. */
  get sampleDna(): number {
    return this.state.boostLeft > 0 ? LAB.sampleBoost : 0
  }
}

export function isPlayableBiome(v: unknown): v is PlayableBiomeId {
  return typeof v === 'string' && (PLAYABLE_BIOMES as readonly string[]).includes(v)
}

export function parseLab(v: unknown): LabState {
  const base = newLabState()
  const o = asRec(v)
  const sk = asRec(o['skeletons'])
  for (const id of SKELETON_IDS) base.skeletons[id] = posInt(sk[id], 0, 0, FULL)
  base.inclusions = posInt(o['inclusions'], 0, 0, (1 << INCLUSION_IDS.length) - 1)
  base.pureAmber = posInt(o['pureAmber'], 0, 0, 99999)
  base.autoRefine = o['autoRefine'] === true
  base.catalystNext = o['catalystNext'] === true
  base.chamber = isPlayableBiome(o['chamber']) ? o['chamber'] : null
  base.sampleTimer = posInt(o['sampleTimer'], 0, 0, LAB.sampleEvery)
  const sample = o['sample']
  base.sample = typeof sample === 'string' && (SAMPLE_KINDS as readonly string[]).includes(sample) ? (sample as SampleKind) : null
  base.sampleLeft = base.sample ? posInt(o['sampleLeft'], LAB.sampleWait, 1, LAB.sampleWait) : 0
  base.boostLeft = posInt(o['boostLeft'], 0, 0, LAB.sampleBoostSeconds)
  // L4·52–58: las partidas anteriores empiezan con la sintonía automática y el banco vacío.
  base.chamberAuto = o['chamberAuto'] !== false
  base.autoEgg = o['autoEgg'] === true
  base.target = isSpeciesId(o['target']) ? o['target'] : null
  base.resonanceLeft = posInt(o['resonanceLeft'], 0, 0, LAB.resonanceMax)
  const bank = Array.isArray(o['bank']) ? o['bank'] : []
  for (let i = 0; i < LAB.bankSlots; i++) {
    const raw: unknown = bank[i]
    if (!Array.isArray(raw)) continue
    const list: TraitId[] = []
    for (const x of raw) if (isTraitId(x) && !list.includes(x) && list.length < slotsFor(100)) list.push(x)
    if (list.length > 0) base.bank[i] = list
  }
  return base
}
