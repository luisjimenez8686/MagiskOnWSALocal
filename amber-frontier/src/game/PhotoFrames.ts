import { COSMETICS, GRANTS } from './config'
import type { ArchiveState } from './endgame/Endgame'
import { framePrize, type GrantFrame } from './endgame/Grants'
import { isPioneer } from './progression/Pioneer'

/**
 * (L3·42 y L4·47) Doce marcos del Modo Fotografía que se desbloquean con el archivo histórico (toda la cuenta) y
 * (L4·73) cinco más, uno por cada subvención que los da al terminarla. (L5·93) El de Pionero solo lo tiene quien vino de la demo.
 */
export const PHOTO_FRAME_IDS = ['amber', 'polaroid', 'timber', 'fern', 'bone', 'gold', 'aurora', 'field', 'dossier', 'submarine', 'volcanic', 'permian', ...GRANTS.frames, 'pioneer'] as const
export type PhotoFrameId = (typeof PHOTO_FRAME_IDS)[number]

export function isPhotoFrame(v: unknown): v is PhotoFrameId {
  return (PHOTO_FRAME_IDS as readonly unknown[]).includes(v)
}

/** (L4·47) Pegatinas que se pueden sumar a la fotografía: matasellos, emblema de la Reserva y ficha de campo. */
export const PHOTO_STICKERS = ['stamp', 'crest', 'tag'] as const
export type PhotoSticker = (typeof PHOTO_STICKERS)[number]

export function parseStickers(raw: unknown, d: readonly PhotoSticker[]): readonly PhotoSticker[] {
  return Array.isArray(raw) ? PHOTO_STICKERS.filter((s) => (raw as readonly unknown[]).includes(s)) : d
}

export interface FrameGoal {
  /** Progreso actual y meta, en la unidad del texto `photo.need.<id>`. */
  have: number
  need: number
}

const G = COSMETICS.frame
const isGrantFrame = (id: PhotoFrameId): id is GrantFrame => (GRANTS.frames as readonly PhotoFrameId[]).includes(id)

/** Meta de cada marco; `amber` siempre está disponible. */
export function frameGoal(id: PhotoFrameId, a: ArchiveState): FrameGoal {
  if (isGrantFrame(id)) return { have: framePrize(a.grants, id) ? 1 : 0, need: 1 }
  switch (id) {
    case 'amber': return { have: 1, need: 1 }
    case 'polaroid': return { have: a.photos, need: G.polaroid }
    case 'timber': return { have: a.kills, need: G.timber }
    case 'fern': return { have: Math.floor(a.focusSeconds / 3600), need: G.fern }
    case 'bone': return { have: a.skeletons, need: G.bone }
    case 'gold': return { have: a.deepest, need: G.gold }
    case 'aurora': return { have: a.bestStreak, need: G.aurora }
    case 'field': return { have: a.photos, need: G.field }
    case 'dossier': return { have: a.ancestralKills, need: G.dossier }
    case 'submarine': return { have: a.photos, need: G.submarine }
    case 'volcanic': return { have: a.deepest, need: G.volcanic }
    case 'permian': return { have: a.skeletons, need: G.permian }
    case 'pioneer': return { have: isPioneer(a) ? 1 : 0, need: 1 }
  }
}

export function frameUnlocked(id: PhotoFrameId, a: ArchiveState): boolean {
  const g = frameGoal(id, a)
  return g.have >= g.need
}

/** Los que se ofrecen: el de Pionero no se puede ganar jugando, así que solo sale si ya se tiene. */
export const framesShown = (a: ArchiveState): readonly PhotoFrameId[] => (isPioneer(a) ? PHOTO_FRAME_IDS : PHOTO_FRAME_IDS.filter((id) => id !== 'pioneer'))
