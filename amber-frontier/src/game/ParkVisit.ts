/**
 * (L5·8) Visita a la Reserva de otra persona: el Ámbar Rover recorre los recintos de su código. Solo se mira: nada de lo que pase
 * allí toca la partida, y al volver el Parque sigue donde estaba.
 */
import { SAFARI, VISIT } from './config'
import type { ParkSystem } from './ParkSystem'
import type { ParkCard, VisitPen } from './ParkVisitCodec'
import { bondLevel } from './park/Care'
import { SafariSystem, type SafariOutcome } from './park/SafariSystem'
import { MORPH_IDS } from './sanctuary/Genome'
import { RARITIES, SPECIES, SPECIES_IDS, type SpeciesId } from './speciesCatalog'

/** Los recintos que mejor cuentan una Reserva: el Favorito, los que tienen apodo, los más unidos y los más raros. */
export function showPens(park: ParkSystem): VisitPen[] {
  const score = (id: SpeciesId): number => {
    const e = park.enclosure(id)
    if (!e) return -1
    return (park.state.favorite === id ? 1e4 : 0) + (park.nickname(id) ? 1e3 : 0) + bondLevel(e.trust) * 100 + (park.adultProfiles(id).some((p) => p.morph !== 'normal' || p.region) ? 80 : 0) + RARITIES.indexOf(SPECIES[id].rarity) * 10
  }
  return SPECIES_IDS.filter((id) => park.enclosure(id))
    .sort((a, b) => score(b) - score(a) || SPECIES_IDS.indexOf(a) - SPECIES_IDS.indexOf(b))
    .slice(0, VISIT.pens)
    .flatMap((id) => {
      const e = park.enclosure(id)
      if (!e) return []
      // De los adultos, el de aspecto menos corriente.
      const best = [...park.adultProfiles(id)].sort((a, b) => MORPH_IDS.indexOf(b.morph) - MORPH_IDS.indexOf(a.morph) || Number(b.region !== null) - Number(a.region !== null))[0]
      return [{ species: id, nickname: park.nickname(id) ?? '', morph: best?.morph ?? 'normal', region: best?.region ?? null, habitat: e.habitat, fence: e.fence }]
    })
}

export class ParkVisit {
  card: ParkCard | null = null
  /** Recorrido de la Reserva visitada (uno nuevo en cada visita). */
  safari = new SafariSystem()
  /** Visitas hechas en esta sesión: quien dibuja sabe con ella que es otro parque. */
  count = 0

  get on(): boolean {
    return this.card !== null
  }

  start(card: ParkCard, width: number): void {
    this.card = card
    this.count++
    this.safari = new SafariSystem()
    this.safari.resize(width)
    this.safari.setRoster(card.pens.map((p) => p.species), card.museum !== 0)
    // Se llega ya aparcado ante la primera isla con animales, con un momento para mirar.
    this.safari.timer = SAFARI.parkPause * 1.6
  }

  end(): void {
    this.card = null
  }

  pen(id: SpeciesId): VisitPen | null {
    return this.card?.pens.find((p) => p.species === id) ?? null
  }

  update(dt: number): readonly SafariOutcome[] {
    return this.safari.update(dt, VISIT.pace)
  }
}
