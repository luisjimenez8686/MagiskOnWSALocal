import type { PlotBuilder } from '../park/PlotArt'
import { aquaSection, seaBase } from './AquaIsland'
import { aviarySection, birdHouse } from './AviaryIsland'
import { causeway } from './CausewayArt'
import { dockHouse } from './DockHouse'
import { rangeOf, Strip, type SectionSpec } from './islandKit'
import { labSection } from './LabCampus'
import { landSection } from './LandIsland'
import { museumSection } from './MuseumIsland'
import { rangerPost } from './RangerPost'

/** Hornea por pasos una pieza del recorrido: recinto, estación o puente. */
export function* sectionSteps(s: SectionSpec, out: PlotBuilder): Generator<void, void> {
  const { env, part } = s
  const [x0, x1] = rangeOf(env, part)
  const st = new Strip(s, out, x0, x1)
  if (part === 3) yield* causeway(st)
  else if (env === 'land') yield* part === 1 ? rangerPost(st) : landSection(st, part)
  else if (env === 'shore') yield* part === 1 ? dockHouse(st) : landSection(st, part, true)
  else if (env === 'aviary') yield* part === 1 ? birdHouse(st) : aviarySection(st, part)
  else if (env === 'aquatic') yield* part === 1 ? seaBase(st) : aquaSection(st, part)
  else if (env === 'lab') yield* labSection(st, part)
  else yield* museumSection(st, part)
}
