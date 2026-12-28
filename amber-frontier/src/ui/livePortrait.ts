import type { GameWorld } from '../game/GameWorld'
import type { SpecialistId } from '../game/SpecialistSystem'
import { kitOf, type Kit } from '../render/people/kits'
import { portraitImg, specialistPortraitUrl } from './portraits'

/** Cada cuánto parpadea un retrato, lo que tarda en abrir los ojos y lo que se lleva cada uno con el siguiente (s). */
const BLINK = { every: 5.2, shut: 0.25, step: 1.1 } as const

/** La ropa que llevan ahora mismo: la del bioma, el casco de la mina o el arnés de los pilares. */
export function kitNow(world: GameWorld): Kit | null {
  return world.mineVisit.below ? 'mine' : world.skyVisit.above ? 'sky' : kitOf(world.expedition.biome)
}

/** (L5·66) El equipo está contento en plena Concentración de Campo o con el fin de semana bien descansado. */
export const inGoodSpirits = (world: GameWorld): boolean => world.flowActive || world.streak.state.restedLeft > 0

/** (L5·66) Retrato vivo: la ropa de donde están, la cara según el ánimo y un parpadeo de vez en cuando. */
export function livePortrait(world: GameWorld, id: SpecialistId, slot: number): { root: HTMLImageElement; update: () => void } {
  const root = portraitImg('')
  let last = ''
  const update = (): void => {
    const wink = !world.lowPower && (performance.now() / 1000 + slot * BLINK.step) % BLINK.every < BLINK.shut
    const url = specialistPortraitUrl(id, world.team.member(id), world.wardrobe[id], kitNow(world), wink ? 'blink' : inGoodSpirits(world) ? 'happy' : 'calm')
    if (url === last) return
    last = url
    root.src = url
  }
  update()
  return { root, update }
}
