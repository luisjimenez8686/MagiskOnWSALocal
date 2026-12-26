import type { WonderKind } from '../../../game/world/Landmarks'
import type { Mats } from '../../destinations/kit'
import type { Part } from '../../destinations/Stage'
import { EDENS } from './eden'
import { FIRES } from './fire'
import { LIVES } from './life'
import { STONES } from './stone'
import { WATERS } from './water'

/** Las maravillas: una por isla. */
export const WONDER_ART: Readonly<Record<WonderKind, (m: Mats) => readonly Part[]>> = {
  veil: WATERS.veil,
  amberRiver: STONES.amberRiver,
  flames: FIRES.flames,
  iceVault: STONES.iceVault,
  jellies: LIVES.jellies,
  lavafall: FIRES.lavafall,
  crystalHall: STONES.crystalHall,
  oasis: WATERS.oasis,
  motherTree: LIVES.motherTree,
  lilies: WATERS.lilies,
  geyser: FIRES.geyser,
  prism: STONES.prism,
  goldenElder: EDENS.goldenElder,
  lilyRaft: EDENS.lilyRaft,
}
