import { SPECIALIST_COLOR, type SpecialistId } from '../game/SpecialistSystem'
import { SERVICE_STATS, type ServiceStat } from '../game/crew/SquadLife'
import { ball } from './art/build'
import { mix, Painter, ramp, rgb, tone } from './art/Painter'
import { iconCanvas, type IconId } from './IconArt'
import { ctx2d } from './sprites/pixelArt'

/** (L5·70) Insignias de servicio: una placa de latón con el emblema de lo que se hizo, colgada de la cinta de su oficio. */
export const SERVICE_W = 26
export const SERVICE_H = 34
const EMBLEM: Readonly<Record<ServiceStat, IconId>> = {
  studies: 'eye', sectors: 'map', km: 'signpost',
  rescues: 'station_rescue', hatched: 'egg', cares: 'heart',
  stars3: 'camera', photos: 'frame', portraits: 'card',
  blocks: 'pickaxe', digs: 'fossil', inclusions: 'amber',
  contained: 'fence', incidents: 'shield', drills: 'dest_arena',
  calibrations: 'wrench', spans: 'rope', techs: 'patent',
}
const BRASS = ramp('#f0b030', 1, '#6a3418', '#fff6c0')
const DULL = ramp('#5a6272', 0.8, '#2c3142', '#8a93a6')
const ENAMEL = ramp('#24403c', 0.7, '#0e1f26', '#4a7a6c')

export function serviceMedal(id: SpecialistId, k: ServiceStat, won: boolean): HTMLCanvasElement {
  const p = new Painter(SERVICE_W, SERVICE_H)
  const cx = SERVICE_W / 2
  const metal = won ? BRASS : DULL
  const main = won ? rgb(SPECIALIST_COLOR[id]) : rgb('#6b7484')
  const pale = mix(main, rgb('#ffffff'), 0.55)
  const dark = mix(main, rgb('#10141f'), 0.4)
  // Cinta en V: el color del oficio con una raya clara; la raya cambia de sitio en cada una de sus tres insignias.
  const n = SERVICE_STATS.indexOf(k) % 3
  p.begin()
  p.area(5, 0, SERVICE_W - 5, 13, (x, y) => {
    const half = 8 - Math.max(0, y - 6) * 0.9
    const u = x + 0.5 - cx
    if (Math.abs(u) > half) return null
    const band = n === 0 ? Math.abs(u) < 1.5 : n === 1 ? Math.abs(Math.abs(u) - 3.5) < 1 : Math.abs(u) > half - 2
    return band ? pale : y < 1 || u > half - 1.5 ? dark : main
  })
  p.end({ ink: 0.6, shadow: 0 })
  // Pasador, placa y esmalte.
  p.begin()
  p.rect(cx - 9, 0, 18, 2, tone(metal, 0.5))
  p.end({ ink: 0.5, shadow: 0 })
  ball(p, cx, 22, 11, 11, metal, { end: { ink: 0.7, shadow: 0.2 } })
  ball(p, cx, 22, 9, 9, won ? ENAMEL : DULL, { end: { ink: 0.35, shadow: 0 } })
  if (won) for (const [x, y] of [[-7, -6], [6, 7]] as const) p.put(cx + x, 22 + y, rgb('#fffbe0'))
  const c = p.canvas()
  const g = ctx2d(c)
  g.globalAlpha = won ? 1 : 0.35
  g.drawImage(iconCanvas(EMBLEM[k]), cx - 8, 14)
  g.globalAlpha = 1
  return c
}
