import type { SpecialistState } from '../game/SpecialistSystem'
import type { SpecialistId } from '../game/SpecialistSystem'
import { SPECIES, type SpeciesId } from '../game/speciesCatalog'
import { shownGear, type Cosmetic } from '../game/progression/Wardrobe'
import { dinoPortrait } from '../render/sprites/HdDinosaurs'
import { sheetPortrait, variantSheet } from '../render/sprites/DinoVariants'
import type { Look } from '../game/park/Lineage'
import type { Crest } from '../game/progression/Livery'
import { crestArt } from '../render/Crest'
import { doctorPortrait } from '../render/people/doctor'
import type { Face } from '../render/people/Figure'
import type { Kit } from '../render/people/kits'
import { specialistPortrait } from '../render/people/sheets'
import type { ServiceStat } from '../game/crew/SquadLife'
import { serviceMedal } from '../render/ServiceMedalArt'
import type { InspectRank } from '../game/park/Inspection'
import type { PieceId } from '../game/park/Pedestals'
import { pieceArt } from '../render/park/PedestalArt'
import type { SkeletonId } from '../game/sanctuary/Lab'
import { inclusionGem, skeletonPlate } from '../render/LabArt'
import { compareChart, scaleChart } from '../render/ScaleArt'
import { trophyArt } from '../render/TrophyArt'
import { cladeTree } from '../render/CladeArt'
import { continentMap, continentMedal, fossilMap, naturalPlate } from '../render/PlateArt'
import { plantPlate, plantThumb } from '../render/PlantPlate'
import { helixSheet } from '../render/HelixArt'
import type { PlantId } from '../game/paleoFlora'
import { CONTINENT_IDS, type ContinentId } from '../game/worldMap'
import { PALEO_FACTS } from '../game/paleoFacts'
import type { CladeTier } from '../game/progression/Cladogram'

/** Retratos para la Tableta como data URL (se hornean una vez; un <img> nuevo por pestaña es barato). */
const cache = new Map<string, string>()

function cached(key: string, make: () => HTMLCanvasElement): string {
  let url = cache.get(key)
  if (url === undefined) {
    url = make().toDataURL()
    // Caben de sobra los 108 retratos, sus variantes, las gemas y las láminas de escala.
    if (cache.size > 420) cache.clear()
    cache.set(key, url)
  }
  return url
}

export function portraitImg(url: string, cls = 'tb-portrait'): HTMLImageElement {
  const img = document.createElement('img')
  img.className = cls
  img.src = url
  img.alt = ''
  img.draggable = false
  return img
}

export function specialistPortraitUrl(id: SpecialistId, m: SpecialistState, c: Cosmetic, kit: Kit | null = null, face: Face = 'calm'): string {
  const g = shownGear(m, c)
  return cached(`s:${id}:${g.gear}:${g.outfit}:${g.gadget}:${c.palette}:${c.hideHat ? 1 : 0}:${c.pack}:${kit ?? ''}:${face}`, () => specialistPortrait(id, { ...g, ...c }, kit, face))
}

/** (L5·70) Insignia de servicio, ganada o por ganar. */
export function serviceMedalUrl(id: SpecialistId, k: ServiceStat, won: boolean): string {
  return cached(`sm:${k}:${won ? 1 : 0}`, () => serviceMedal(id, k, won))
}

/** Dra. Mar Arce: sonríe cuando el encargo está listo. */
export function doctorPortraitUrl(happy = false): string {
  return cached(`m:${happy ? 1 : 0}`, () => doctorPortrait(happy ? 'happy' : 'calm'))
}

export function dinoPortraitUrl(id: SpeciesId, rare: boolean): string {
  return cached(`d:${id}:${rare ? 1 : 0}`, () => dinoPortrait(id, rare))
}

/** (L5·4) Retrato de un individuo con su morfo y su adaptación. */
export function dinoLookUrl(id: SpeciesId, look: Look): string {
  if (look.morph === 'normal' && look.region === null) return dinoPortraitUrl(id, false)
  return cached(`l:${id}:${look.morph}:${look.region ?? ''}`, () => sheetPortrait(variantSheet(id, false, look.morph, false, 0, false, false, look.region)))
}

/** (L3·9/16) Placa de esqueleto y gema de inclusión del Laboratorio Vivo. */
export function skeletonPlateUrl(id: SkeletonId, mask: number): string {
  return cached(`k:${id}:${mask}`, () => skeletonPlate(id, mask))
}

export function inclusionGemUrl(i: number, found: boolean): string {
  return cached(`i:${i}:${found ? 1 : 0}`, () => inclusionGem(i, found))
}

/** (L4·65) Trofeo de los Inspectores: copa del rango o su hueco en la vitrina. */
/** (L5·10) Pieza de los pedestales de la plaza. */
export function pieceUrl(id: PieceId): string {
  return cached(`q:${id}`, () => pieceArt(id))
}

export function trophyUrl(rank: InspectRank, won: boolean): string {
  return cached(`t:${rank}:${won ? 1 : 0}`, () => trophyArt(rank, won))
}

/** (L4·36) Lámina de escala de la ficha: silueta real junto a una persona de 1,7 m. */
export function scaleChartUrl(id: SpeciesId, metres: number): string {
  return cached(`e:${id}`, () => scaleChart(id, metres))
}

/** (Extra·1) Lámina de naturalista de la especie y mapamundi de sus hallazgos. */
export function naturalPlateUrl(id: SpeciesId): string {
  return cached(`n:${id}`, () => naturalPlate(id))
}

export function fossilMapUrl(id: SpeciesId): string {
  const at = PALEO_FACTS[id].at
  return cached(`w:${at.join('')}`, () => fossilMap(at))
}

/** (L4·56) Dos especies y una persona a la misma escala. */
export function compareChartUrl(a: SpeciesId, ma: number, b: SpeciesId, mb: number): string {
  return cached(`c:${a}:${b}`, () => compareChart(a, ma, b, mb))
}

/** (L4·55) Árbol del cladograma con el estado de sus ocho ramas. */
export function cladeTreeUrl(tiers: readonly CladeTier[], selected: number): string {
  return cached(`t:${tiers.join('')}:${selected}`, () => cladeTree(tiers, selected))
}

/** (L5·8) Emblema suelto de cualquier Reserva. */
export function crestImg(c: Crest, r: number): HTMLImageElement {
  return portraitImg(cached(`e:${c.shield}:${c.icon}:${c.field}:${c.mark}:${c.art ? `${c.art.field}${c.art.mark}${c.art.figure?.join('') ?? ''}` : ''}:${r}`, () => crestArt(r, c)), 'crest-img')
}

/** (L5·51) Fotogramas de la doble hélice de una especie: la parte leída o la que falta. */
export function helixUrl(id: SpeciesId, lit: boolean): string {
  return cached(lit ? `h:${SPECIES[id].biome}` : 'h', () => helixSheet(id, lit))
}

/** (L5·56) Mapamundi con cada continente encendido: [parte conocida, escalón] en el orden de CONTINENT_IDS. */
export function continentMapUrl(known: readonly (readonly [number, number])[]): string {
  return cached(`w:${known.map(([k, r]) => `${Math.round(k * 1000)}.${r}`).join()}`, () => {
    const of = (i: 0 | 1): Record<ContinentId, number> => {
      const out: Record<ContinentId, number> = { america: 0, europe: 0, asia: 0, africa: 0, oceania: 0 }
      CONTINENT_IDS.forEach((c, n) => { out[c] = known[n]?.[i] ?? 0 })
      return out
    }
    return continentMap(of(0), of(1))
  })
}
export function continentMedalUrl(rank: number): string {
  return cached(`wm:${rank}`, () => continentMedal(rank))
}

/** (L5·60) Láminas y miniaturas de la Paleobotánica. */
export function plantPlateUrl(id: PlantId): string {
  return cached(`fp:${id}`, () => plantPlate(id))
}
export function plantThumbUrl(id: PlantId): string {
  return cached(`ft:${id}`, () => plantThumb(id))
}
