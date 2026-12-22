import type { ArchiveState } from './endgame/Endgame'

/** (L3·42) Marcos del Modo Fotografía. Se desbloquean con el archivo histórico (toda la cuenta). */
export const PHOTO_FRAME_IDS = ['amber', 'polaroid', 'timber', 'fern', 'bone', 'gold', 'aurora'] as const
export type PhotoFrameId = (typeof PHOTO_FRAME_IDS)[number]

export function isPhotoFrame(v: unknown): v is PhotoFrameId {
  return (PHOTO_FRAME_IDS as readonly unknown[]).includes(v)
}

export interface FrameGoal {
  /** Progreso actual y meta, en la unidad del texto `photo.need.<id>`. */
  have: number
  need: number
}

/** Meta de cada marco; `amber` siempre está disponible. */
export function frameGoal(id: PhotoFrameId, a: ArchiveState): FrameGoal {
  switch (id) {
    case 'amber': return { have: 1, need: 1 }
    case 'polaroid': return { have: a.photos, need: 10 }
    case 'timber': return { have: a.kills, need: 100 }
    case 'fern': return { have: Math.floor(a.focusSeconds / 3600), need: 5 }
    case 'bone': return { have: a.skeletons, need: 1 }
    case 'gold': return { have: a.deepest, need: 15 }
    case 'aurora': return { have: a.bestStreak, need: 7 }
  }
}

export function frameUnlocked(id: PhotoFrameId, a: ArchiveState): boolean {
  const g = frameGoal(id, a)
  return g.have >= g.need
}
