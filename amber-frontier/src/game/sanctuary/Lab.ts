import { LAB, PIECE_GUIDE, SPARES } from '../config'
import { asRec, posInt } from '../ExpeditionSystem'
import { isSpeciesId, livesIn, SPECIES, type SpeciesId } from '../speciesCatalog'
import type { Rng } from '../types'
import { mulberry } from '../world/AtlasSystem'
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
  /** (L4·52) La Cámara sigue sola al huevo (Paleontólogo Nv. 15); sintonizarla a mano lo apaga. */
  chamberAuto: boolean
  /** (L4·53) Banco de Semillas: combinaciones de rasgos guardadas (null = hueco libre). */
  bank: (TraitId[] | null)[]
  /** (L4·57) Relevo automático de huevos y especie marcada como objetivo. */
  autoEgg: boolean
  target: SpeciesId | null
  /** (L4·58) Segundos que quedan de Resonancia Genética. */
  resonanceLeft: number
  /** (L5·52) Repetidos por aprovechar, Sueros de Adaptación preparados y tiradas de repetido hechas (su suerte va aparte). */
  spareAmber: number
  spareBones: number
  serum: number
  rolls: number
}

export function newLabState(): LabState {
  return {
    skeletons: { trex: 0, mosasaurus: 0, argentinosaurus: 0, quetzalcoatlus: 0, spinosaurus: 0, yutyrannus: 0, triceratops: 0, dimetrodon: 0, sarcosuchus: 0, gigantoraptor: 0 },
    inclusions: 0, pureAmber: 0, autoRefine: false, catalystNext: false, chamber: null,
    sampleTimer: 0, sample: null, sampleLeft: 0, boostLeft: 0,
    chamberAuto: true, bank: Array.from({ length: LAB.bankSlots }, () => null), autoEgg: false, target: null, resonanceLeft: 0,
    spareAmber: 0, spareBones: 0, serum: 0, rolls: 0,
  }
}

/** (L5·52) Lo que se puede repetir. */
export type SpareKind = 'bones' | 'amber'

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

  /** (L5·53) Papeletas de un esqueleto al buscar en una isla: más si su especie vivió allí, ninguna si ya está entero. */
  pieceWeight(id: SkeletonId, biome: PlayableBiomeId | null): number {
    return this.complete(id) ? 0 : biome !== null && livesIn(SPECIES[id], biome) ? PIECE_GUIDE.home : 1
  }

  /** (L5·53) Parte de las piezas que salen en una isla que son de este esqueleto (0–1). */
  pieceShare(id: SkeletonId, biome: PlayableBiomeId | null): number {
    let all = 0
    for (const s of SKELETON_IDS) all += this.pieceWeight(s, biome)
    return all === 0 ? 0 : this.pieceWeight(id, biome) / all
  }

  /**
   * Pieza nueva al azar de un esqueleto incompleto, o null si todos están completos. En una isla salen más a menudo los de
   * las especies de allí; `sure`: el que se acaba de desenterrar, si aún le falta algo.
   */
  dropPiece(biome: PlayableBiomeId | null = null, sure: SkeletonId | null = null): PieceDrop | null {
    let open = 0
    for (const id of SKELETON_IDS) open += this.pieceWeight(id, biome)
    if (open === 0) return null
    let k = Math.floor(this.rng() * open)
    const only = sure !== null && !this.complete(sure) ? sure : null
    for (const id of SKELETON_IDS) {
      const w = this.pieceWeight(id, biome)
      if (only !== null) {
        if (id !== only) continue
      } else {
        if (w === 0) continue
        k -= w
        if (k >= 0) continue
      }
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

  // ------------------------------------------------------------ (L5·52) repetidos

  /** Parte reunida de cada colección (0–1). */
  private owned(kind: SpareKind): number {
    if (kind === 'amber') return this.inclusionCount / INCLUSION_IDS.length
    let n = 0
    for (const id of SKELETON_IDS) n += this.pieces(id)
    return n / (SKELETON_IDS.length * SKELETON_PIECES.length)
  }

  /** Probabilidad de que un hallazgo traiga además algo que ya se tenía. */
  spareChance(kind: SpareKind): number {
    return this.owned(kind) >= 1 ? 1 : this.owned(kind) * SPARES.chance
  }

  /** Tras un hallazgo: ¿vino también un repetido? Con la colección entera, siempre. La suerte es propia: no mueve las demás. */
  repeat(kind: SpareKind, seed: number): boolean {
    const s = this.state
    const u = mulberry((seed ^ Math.imul(++s.rolls, 0x9e3779b1) ^ SPARES.salt) >>> 0)()
    if (u >= this.spareChance(kind)) return false
    if (kind === 'amber') s.spareAmber = Math.min(SPARES.max, s.spareAmber + 1)
    else s.spareBones = Math.min(SPARES.max, s.spareBones + 1)
    return true
  }

  get spares(): number {
    return this.state.spareAmber + this.state.spareBones
  }

  /** Gasta repetidos, primero de `first` y luego de lo otro. */
  private spend(n: number, first: SpareKind): boolean {
    const s = this.state
    if (this.spares < n) return false
    const amber = first === 'amber' ? Math.min(n, s.spareAmber) : Math.max(0, n - s.spareBones)
    s.spareAmber -= amber
    s.spareBones -= n - amber
    return true
  }

  /** Talla un repetido (antes, una inclusión): GameWorld suma las esquirlas. */
  carve(): boolean {
    return this.spend(1, 'amber')
  }

  get canBrew(): boolean {
    return this.spares >= SPARES.serum && this.state.serum < SPARES.serumMax
  }

  /** Prepara un Suero de Adaptación con varios repetidos (antes, huesos). */
  brew(): boolean {
    if (!this.canBrew || !this.spend(SPARES.serum, 'bones')) return false
    this.state.serum++
    return true
  }

  /** Lo usa un huevo que puede adaptarse. */
  takeSerum(): boolean {
    if (this.state.serum <= 0) return false
    this.state.serum--
    return true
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
  base.spareAmber = posInt(o['spareAmber'], 0, 0, SPARES.max)
  base.spareBones = posInt(o['spareBones'], 0, 0, SPARES.max)
  base.serum = posInt(o['serum'], 0, 0, SPARES.serumMax)
  base.rolls = posInt(o['rolls'], 0, 0, 1e9)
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
