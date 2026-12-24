import { REPUTATION } from '../config'
import type { AlbumState } from '../AlbumSystem'
import type { ParkSystem } from '../ParkSystem'
import { SPECIES_IDS } from '../speciesCatalog'

/**
 * (7) Reputación del santuario: 0–5 estrellas. Cada factor (diversidad, bienestar medio, seguridad,
 * calidad del álbum e infraestructura) aporta hasta 1 estrella. Cada estrella alcanzada da una
 * subvención (una vez por reserva), más visitantes (+6 % por estrella) y abre biomas (la Laguna a 3).
 */
export interface ReputationFactors {
  diversity: number
  welfare: number
  security: number
  album: number
  infra: number
  /** Suma 0..5 y estrellas enteras. */
  score: number
  stars: number
  /** (L4·79) Puntos que ponen las patentes de Santuario y Visitantes (solo cuentan con alguna especie en el Parque). */
  patents: number
}

export function newReputation(): ReputationFactors {
  return { diversity: 0, welfare: 0, security: 0, album: 0, infra: 0, score: 0, stars: 0, patents: 0 }
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v))

/** Recalcula los factores en `out` (sin asignar). `bonus` = puntos de la rama Santuario y Visitantes (L4·79). */
export function computeReputation(park: ParkSystem, album: AlbumState, out: ReputationFactors, bonus = 0): ReputationFactors {
  out.diversity = clamp01(park.speciesCount / REPUTATION.diversityFull)
  out.welfare = park.speciesCount === 0 ? 0 : clamp01((park.averageWelfare() - 40) / 55)
  out.security = clamp01(park.securityRatio() * 0.6 + (park.state.goodwill / REPUTATION.goodwillFull) * 0.4)
  // Calidad del álbum: especies con foto y momentos distintos fotografiados.
  let photographed = 0
  let moments = 0
  for (const id of SPECIES_IDS) {
    const e = album.entries[id]
    if (e.photos > 0) photographed++
    // Solo los bits de PHOTO_MOMENTS y desplazamiento sin signo: nunca un bucle infinito con máscaras negativas.
    let m = e.moments & 0xf
    while (m !== 0) {
      moments += m & 1
      m >>>= 1
    }
  }
  out.album = clamp01((photographed / SPECIES_IDS.length) * 0.7 + (moments / (SPECIES_IDS.length * 4)) * 0.6)
  out.infra = clamp01((park.state.level - 1) / (REPUTATION.infraFull - 1))
  out.patents = park.speciesCount === 0 ? 0 : bonus
  out.score = Math.min(5, out.diversity + out.welfare + out.security + out.album + out.infra + out.patents)
  const earned = Math.min(5, Math.floor(out.score + 1e-6))
  // Las estrellas suben al momento y solo bajan cuando la nota cae con claridad (sin parpadeo).
  out.stars = Math.max(earned, Math.min(out.stars, Math.floor(out.score + REPUTATION.slack)))
  return out
}
