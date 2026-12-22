import { AFFINITY } from '../config'
import { vocalFamily, type SpeciesId } from '../speciesCatalog'
import { SPECIALIST_IDS, type SpecialistId } from '../SpecialistSystem'

/**
 * (L4·1–2) Afinidades tácticas y modos de disparo. Cada herramienta emite uno de cuatro pulsos no letales
 * y cada familia de dinosaurios es vulnerable a uno y resiste otro. El modo táctico de cada especialista
 * cambia su forma de atacar y, en algunos, el pulso que emite: elegir modo es elegir afinidad.
 */
export type PulseKind = 'acoustic' | 'sedative' | 'light' | 'thermal'
export const PULSE_KINDS: readonly PulseKind[] = ['acoustic', 'sedative', 'light', 'thermal']
export function isPulseKind(v: unknown): v is PulseKind {
  return typeof v === 'string' && (PULSE_KINDS as readonly string[]).includes(v)
}

export type DinoFamily = ReturnType<typeof vocalFamily>
export const DINO_FAMILIES: readonly DinoFamily[] = ['theropod', 'raptor', 'hadrosaur', 'sauropod', 'ceratopsian', 'thyreophoran', 'pterosaur', 'marine', 'crocodilian', 'glider', 'synapsid', 'fish']

/**
 * [vulnerable, resistente] por familia. Cada pulso es bueno contra tres familias y malo contra otras tres:
 * grandes terópodos y hadrosaurios oyen muy bien los graves; raptores, pterosaurios y planeadores se
 * deslumbran; a saurópodos, reptiles marinos y cocodrilos les cuesta regular el calor; los acorazados tienen
 * metabolismo lento. (L4·31) Los cocodrilos cierran los oídos con un pliegue (resisten lo acústico), los
 * planeadores queman el sedante muy deprisa, los sinápsidos ya regulaban su temperatura (resisten lo térmico)
 * y los peces sienten cada vibración del agua con la línea lateral.
 */
export const FAMILY_AFFINITY: Readonly<Record<DinoFamily, readonly [PulseKind, PulseKind]>> = {
  theropod: ['acoustic', 'sedative'],
  raptor: ['light', 'thermal'],
  hadrosaur: ['acoustic', 'light'],
  sauropod: ['thermal', 'sedative'],
  ceratopsian: ['sedative', 'acoustic'],
  thyreophoran: ['sedative', 'thermal'],
  pterosaur: ['light', 'acoustic'],
  marine: ['thermal', 'light'],
  crocodilian: ['thermal', 'acoustic'],
  glider: ['light', 'sedative'],
  synapsid: ['sedative', 'thermal'],
  fish: ['acoustic', 'light'],
}

export function vulnerableTo(id: SpeciesId): PulseKind {
  return FAMILY_AFFINITY[vocalFamily(id)][0]
}

export function resistantTo(id: SpeciesId): PulseKind {
  return FAMILY_AFFINITY[vocalFamily(id)][1]
}

/** Efecto de un pulso contra una especie: 1 vulnerable, −1 resistente, 0 normal. */
export type AffinityEffect = -1 | 0 | 1
export function affinityOf(id: SpeciesId, pulse: PulseKind): AffinityEffect {
  const row = FAMILY_AFFINITY[vocalFamily(id)]
  return row[0] === pulse ? 1 : row[1] === pulse ? -1 : 0
}

export function affinityMult(effect: AffinityEffect): number {
  return effect > 0 ? 1 + AFFINITY.vulnerable : effect < 0 ? 1 - AFFINITY.resistant : 1
}

/** Modo de disparo: estándar o táctico. */
export type Stance = 'standard' | 'tactical'
export const STANCES: readonly Stance[] = ['standard', 'tactical']
export type StanceState = Record<SpecialistId, Stance>

export function newStances(): StanceState {
  return { tracker: 'standard', vet: 'standard', photographer: 'standard', paleontologist: 'standard', ranger: 'standard', engineer: 'standard' }
}

export function parseStances(v: unknown): StanceState {
  const out = newStances()
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return out
  const o = v as Record<string, unknown>
  for (const id of SPECIALIST_IDS) if (o[id] === 'tactical') out[id] = 'tactical'
  return out
}

/** Pulso de cada especialista en cada modo. */
const PULSE_OF: Readonly<Record<SpecialistId, Readonly<Record<Stance, PulseKind>>>> = {
  /** Ráfaga de dardos / Red Pesada criogénica. */
  tracker: { standard: 'sedative', tactical: 'thermal' },
  /** Dardo sedante / Crioterapia. */
  vet: { standard: 'sedative', tactical: 'thermal' },
  /** Flash Documental / Estrobo. */
  photographer: { standard: 'light', tactical: 'light' },
  /** Pulso de Área / Escáner Focalizado (láser). */
  paleontologist: { standard: 'acoustic', tactical: 'light' },
  /** Bengala térmica / Bastón Estático (chasquido sónico). */
  ranger: { standard: 'thermal', tactical: 'acoustic' },
  /** Pulso Biosónico / Arco de Plasma. */
  engineer: { standard: 'acoustic', tactical: 'thermal' },
}

export function pulseOf(id: SpecialistId, stance: Stance): PulseKind {
  return PULSE_OF[id][stance]
}
