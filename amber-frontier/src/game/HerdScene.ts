import { HERD_SCENE } from './config'
import type { DinoPose } from './ExpeditionSystem'
import { SPECIES, type BodySize, type SpeciesId } from './speciesCatalog'

/**
 * (L5·22) Escenas de manada: de vez en cuando, al llegar a un safari, los animales están haciendo algo que casi nunca se
 * ve. Dura unos segundos, tiene su instante bueno y siempre deja una foto de tres estrellas y un sello en el Álbum.
 *
 * Aquí solo está la puesta en escena: el reloj, a qué se parece cada instante y cuánto se aparta cada uno de su sitio.
 * Todo sale de `u` (0–1), así que no guarda nada más ni puede dar saltos. La pone en marcha `ExpeditionSystem`.
 */
export type HerdKind = 'courtship' | 'sentinel' | 'waterhole' | 'flyby'
export const HERD_KINDS: readonly HerdKind[] = ['courtship', 'sentinel', 'waterhole', 'flyby']

/** Los que tienen algo que lucir: cresta, gola, placas, vela, espinas o plumas. */
const SHOWY: ReadonlySet<SpeciesId> = new Set<SpeciesId>([
  'parasaurolophus', 'corythosaurus', 'lambeosaurus', 'edmontosaurus', 'maiasaura', 'ouranosaurus', 'iguanodon', 'muttaburrasaurus',
  'triceratops', 'styracosaurus', 'pachyrhinosaurus', 'chasmosaurus', 'protoceratops', 'psittacosaurus', 'pachycephalosaurus', 'prenocephale', 'alaskacephale',
  'stegosaurus', 'kentrosaurus', 'amargasaurus', 'edaphosaurus', 'deinocheirus', 'therizinosaurus', 'beipiaosaurus',
  'oviraptor', 'citipati', 'khaan', 'conchoraptor', 'gigantoraptor', 'caudipteryx', 'gallimimus', 'ornithomimus',
  'dilophosaurus', 'cryolophosaurus', 'dimetrodon', 'concavenator', 'spinosaurus', 'suchomimus', 'irritator', 'sinosauropteryx', 'shuvuuia', 'mononykus',
  'pteranodon', 'dimorphodon', 'tupandactylus', 'confuciusornis', 'archaeopteryx', 'jeholopterus',
])

/** Bit de una escena en el sello del Álbum. */
export const herdBit = (k: HerdKind): number => 1 << HERD_KINDS.indexOf(k)

/** Qué escenas puede protagonizar una especie. Todas tienen al menos una. */
export function canStage(id: SpeciesId, k: HerdKind): boolean {
  const d = SPECIES[id]
  switch (k) {
    case 'courtship':
      return d.diet === 'swimmer' || SHOWY.has(id)
    case 'sentinel':
      return d.diet !== 'flyer' && d.size !== 'small'
    case 'waterhole':
      return d.diet === 'herbivore' || (d.diet === 'carnivore' && d.size === 'small')
    case 'flyby':
      return d.diet === 'flyer'
  }
}

export const herdMask = (id: SpeciesId): number => HERD_KINDS.reduce((m, k) => (canStage(id, k) ? m | herdBit(k) : m), 0)

/** Medio cuerpo de cada talla (px): para que dos animales se acerquen sin pisarse. */
const HALF: Readonly<Record<BodySize, number>> = { small: 34, medium: 52, large: 74, huge: 90 }
export const halfOf = (id: SpeciesId): number => HALF[SPECIES[id].size]

/** Va de 0 a 1 mientras `u` pasa de `a` a `b`, sin tirones. */
export const ramp = (u: number, a: number, b: number): number => {
  const v = Math.max(0, Math.min(1, (u - a) / (b - a)))
  return v * v * (3 - 2 * v)
}
export const during = (u: number, a: number, b: number): boolean => u >= a && u < b

export class HerdScene {
  /** `way`: ya se sabe lo que harán, pero aún están llegando; `act`: está pasando; `part`: se acabó y el segundo vuelve a su sitio. */
  phase: 'off' | 'way' | 'act' | 'part' = 'off'
  kind: HerdKind = 'courtship'
  lead: SpeciesId = 'triceratops'
  mate: SpeciesId = 'triceratops'
  /** s en la fase en curso. */
  t = 0
  /** Ya se ha hecho la foto. */
  shot = false
  /** Px que se aparta el segundo de su puesto de espera para estar en la escena. */
  reach = 0
  /** Px que se corre todo a la izquierda en una ventana estrecha; dura lo que el primer estudio. */
  shift = 0
  /** Centro del bebedero (px de la escena), clavado en el suelo; −1e4 si no hay. */
  pool = -1e4
  poolR = 0

  get on(): boolean {
    return this.phase !== 'off'
  }

  get acting(): boolean {
    return this.phase === 'act'
  }

  /** De 0 a 1 a lo largo de la escena. */
  get u(): number {
    return this.phase === 'act' ? Math.min(1, this.t / HERD_SCENE.seconds[this.kind]) : this.phase === 'part' ? 1 : 0
  }

  /** El instante bueno: un clic ahora se lleva la mejor foto. */
  get prime(): boolean {
    const p = HERD_SCENE.prime[this.kind]
    return this.acting && !this.shot && during(this.u, p[0], p[1])
  }

  begin(kind: HerdKind, lead: SpeciesId, mate: SpeciesId): void {
    this.phase = 'way'
    this.kind = kind
    this.lead = lead
    this.mate = mate
    this.t = 0
    this.shot = false
    this.reach = this.shift = 0
    this.pool = -1e4
    this.poolR = 0
  }

  start(): void {
    this.phase = 'act'
    this.t = 0
  }

  /** Avanza. Devuelve `true` en el paso en el que toca hacer la foto si nadie la ha pedido antes. */
  step(dt: number): boolean {
    if (this.phase === 'off' || this.phase === 'way') return false
    this.t += dt
    if (this.phase === 'part') {
      // Ya en su sitio, le queda darse la vuelta.
      if (this.reach === 0) {
        if (this.t >= HERD_SCENE.settle) this.phase = 'off'
        return false
      }
      const back = Math.sign(this.reach) * HERD_SCENE.part * dt
      this.reach = Math.abs(back) >= Math.abs(this.reach) ? 0 : this.reach - back
      this.t = 0
      return false
    }
    const due = !this.shot && this.u >= HERD_SCENE.prime[this.kind][1]
    if (this.u >= 1) {
      this.phase = 'part'
      this.t = 0
    }
    return due
  }

  stop(): void {
    this.phase = 'off'
    this.reach = this.shift = 0
  }

  // ---------------------------------------------------------------- qué hace cada uno (0: el primero; 1: el segundo)

  pose(who: 0 | 1): DinoPose {
    const u = this.u
    const wet = SPECIES[who === 0 ? this.lead : this.mate].diet === 'swimmer'
    const show: DinoPose = wet ? 'breach' : 'roar'
    if (this.phase === 'part') return who === 1 && this.reach !== 0 ? 'walk' : 'idle'
    switch (this.kind) {
      case 'courtship':
        if (during(u, 0.42, 0.52) || during(u, 0.9, 1)) return 'walk'
        if (during(u, 0.56, 0.82)) return show
        return who === 0 ? (during(u, 0.08, 0.22) ? show : 'idle') : during(u, 0.25, 0.39) ? show : 'idle'
      case 'sentinel':
        if (who === 1) return during(u, 0.5, 0.66) ? 'idle' : 'eat'
        if (during(u, 0.22, 0.38) || during(u, 0.86, 1)) return 'walk'
        return during(u, 0.44, 0.58) || during(u, 0.62, 0.76) ? show : 'idle'
      case 'waterhole':
        return who === 0 ? (during(u, 0.06, 0.34) || during(u, 0.46, 0.84) ? 'eat' : 'idle') : during(u, 0.14, 0.42) || during(u, 0.5, 0.9) ? 'eat' : 'idle'
      case 'flyby':
        return 'walk'
    }
  }

  /** Hacia dónde mira: 1, al equipo (izquierda); −1, camino adelante. */
  face(who: 0 | 1): 1 | -1 {
    const u = this.u
    if (this.phase !== 'act') return who === 1 && this.reach < 0 && this.phase === 'part' ? -1 : 1
    switch (this.kind) {
      case 'courtship':
      case 'waterhole':
        return who === 0 ? -1 : 1
      case 'sentinel':
        return who === 0 && (during(u, 0.05, 0.2) || u >= 0.82) ? -1 : 1
      case 'flyby':
        return this.lap(who) < 0.5 ? 1 : -1
    }
  }

  /** Px que se mueve sobre su sitio, a lo largo (derecha, positivo). En el vuelo, `span` es lo que hay hasta donde da la vuelta. */
  dx(who: 0 | 1, span = 0): number {
    const u = this.u
    switch (this.kind) {
      case 'courtship': {
        const near = HERD_SCENE.lean * (ramp(u, 0.42, 0.52) - ramp(u, 0.9, 1))
        return who === 0 ? near : -near
      }
      case 'sentinel':
        return who === 0 ? -HERD_SCENE.stride * (ramp(u, 0.22, 0.38) - ramp(u, 0.86, 1)) : 0
      case 'waterhole':
        return 0
      case 'flyby': {
        const v = this.lap(who)
        return -span * (ramp(v, 0, 0.5) - ramp(v, 0.5, 1))
      }
    }
  }

  /** Px que baja (positivo) o sube sobre su altura. En el vuelo, `low` es lo que hay hasta el suelo y `high`, hasta el borde del cielo. */
  dy(who: 0 | 1, low = 0, high = 0): number {
    const u = this.u
    if (this.kind === 'flyby') {
      // Baja hasta rozar el suelo delante del equipo, se levanta justo al pasar por encima y vuelve por arriba.
      const v = this.lap(who)
      const s = HERD_SCENE.swoop
      return Math.max(0, low - s.clear) * (ramp(v, 0.02, 0.17) - ramp(v, 0.19, 0.32)) - Math.max(0, Math.min(s.rise, high)) * (ramp(v, 0.19, 0.34) - ramp(v, 0.72, 1))
    }
    if (this.kind === 'courtship' && SPECIES[who === 0 ? this.lead : this.mate].diet === 'swimmer') {
      // Bajo el agua no se saludan: dan vueltas el uno alrededor del otro.
      return HERD_SCENE.waltz * Math.sin(u * Math.PI * 4) * ramp(u, 0, 0.1) * (1 - ramp(u, 0.9, 1)) * (who === 0 ? 1 : -1)
    }
    return 0
  }

  /** Por dónde va su vuelo (0–1): el segundo sale un poco después. */
  private lap(who: 0 | 1): number {
    const s = HERD_SCENE.swoop
    return Math.max(0, Math.min(1, (this.u - s.wait - who * s.lag) / (1 - s.wait - s.lag)))
  }
}
