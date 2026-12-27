import type { SpeciesId } from './speciesCatalog'

/**
 * (L5·27) Fauna que también anda de noche, y por qué se cree:
 * - `eyes`: sus propios ojos lo dicen (anillo óseo muy abierto u órbitas enormes: Schmitz y Motani 2011, Angielczyk y Schmitz 2014, Choi y otros 2021).
 * - `kin`: lo eran o lo son sus parientes cercanos (raptores y mosasaurios pequeños, cocodrilos y anfibios de hoy).
 * - `polar`: vivía donde la noche del invierno duraba semanas.
 * - `spells`: activo a ratos, de día y de noche, como los grandes herbívoros medidos en esos mismos estudios.
 */
export const NIGHT_REASONS = ['eyes', 'kin', 'polar', 'spells'] as const
export type NightReason = (typeof NIGHT_REASONS)[number]

export const NOCTURNAL: Readonly<Partial<Record<SpeciesId, NightReason>>> = {
  velociraptor: 'eyes', microraptor: 'eyes', shuvuuia: 'eyes', troodon: 'eyes', jeholopterus: 'eyes', dimetrodon: 'eyes', ichthyosaurus: 'eyes',
  deinonychus: 'kin', utahraptor: 'kin', austroraptor: 'kin', mononykus: 'kin', compsognathus: 'kin',
  sarcosuchus: 'kin', deinosuchus: 'kin', koolasuchus: 'kin', eryops: 'kin', diplocaulus: 'kin', mosasaurus: 'kin', tylosaurus: 'kin',
  leaellynasaura: 'polar', nanuqsaurus: 'polar', ugrunaaluk: 'polar',
  diplodocus: 'spells', apatosaurus: 'spells', amargasaurus: 'spells', dreadnoughtus: 'spells', argentinosaurus: 'spells',
  corythosaurus: 'spells', protoceratops: 'spells', psittacosaurus: 'spells',
}
