import { SoftImage } from './SoftCanvas'
import { embossed, shrinkTo, twice } from './enlarge'

/** (L5·91) Los cinco emoticonos, dibujados a mano a 18 px, que es como más se ven en el chat; el de 54 px sale de ampliar el mismo. */
export const EMOTES = ['af_rexjoy', 'af_trihorn', 'af_hatchling', 'af_ambergem', 'af_dinolove'] as const
export type EmoteId = (typeof EMOTES)[number]

const INK: Readonly<Record<string, string>> = {
  k: '#1b1230', w: '#ffffff', W: '#fff6dc', r: '#e8384f', R: '#a81f44', p: '#ff8fa3',
  g: '#5fbf4a', G: '#3a8f45', d: '#256b48', l: '#a6e86a', c: '#f6e6b4', C: '#d9b97c',
  o: '#ff9f2e', O: '#d9661c', y: '#ffd45a', Y: '#fff2a8', b: '#8a4b1c', B: '#5a2c18',
  t: '#6fa0b0', T: '#4c7488', u: '#a8d0d4', e: '#fff3d6', E: '#dcc8a0', s: '#b98d6a',
}

/** Cada letra es un color de `INK`; el punto, transparente. */
const ART: Readonly<Record<EmoteId, readonly string[]>> = {
  af_rexjoy: [
    '....kkkkkkk.......',
    '...klllllggkkk....',
    '..kllkkkgggggGk...',
    '.kllgkwkkgggggGk..',
    'kllggkkkkgggggGGk.',
    'kpggggkkgggggggGk.',
    'kkggggggggggggGGGk',
    'kwkwkwkwkggpggggGk',
    '.krrrrrrrkgppggGGk',
    '.krpppprrkggggggGk',
    '.krpppppprkggggGGk',
    '..kwkwkwkwkgggggGk',
    '..klggggggggggGGGk',
    '...klggggggGGGGGk.',
    '....kkkkkkGGGGGGk.',
    '.........kgGGGGGk.',
    '.........kggGGGGk.',
    '..........kkkkkk..',
  ],
  af_trihorn: [
    '.k.........kkkkk..',
    'kWk..kk...kokokok.',
    'kWWkkWWk.kooOooOok',
    '.kWWkkWWkkuuuuuOok',
    '..kWWkkWWkuTTTTuOk',
    '...kWWkkWkuToTTTuk',
    '....kWWuuuuTTTToOk',
    '.k...kuuttuuTTTTuk',
    'kWk.kuukkttkuTToOk',
    'kWWkuukwkktttkTTuk',
    '.kWkuttkkktttkuTOk',
    '.kkuttttttttttkukk',
    'kCkuttttttptttkkk.',
    'kCCuttttttpttTTk..',
    'kCCCkkkkttttTTTk..',
    '.kkCCCCkkttTTTTk..',
    '...kkkk.kkTTTTTk..',
    '..........kkkkk...',
  ],
  af_hatchling: [
    '......kkkkkk......',
    '....kkeeeeeEkk....',
    '...keesseeeeeEk...',
    '..keesssseeeseEk..',
    '..keeesseeeessEk..',
    '.kekekeekeekekeEk.',
    '.kkkkkkkkkkkkkkkk.',
    '.kBlllgggggggGGBk.',
    '.kBlkkkggggkkkGBk.',
    '.kBlkwkggggkwkGBk.',
    '.kBpkkkgkkgkkkpBk.',
    '.kkBggggggggggBkk.',
    '.kekkekkekkekkekk.',
    '.keeeeeesseeeeeEk.',
    '..keseesssseeeEk..',
    '..kesseesseeesEk..',
    '...kkeeeeeeeEkk...',
    '.....kkkkkkkk.....',
  ],
  af_ambergem: [
    '........kk........',
    '.......kYyk.......',
    '......kYYyyk......',
    '.....kYYyyyok.....',
    '....kYYyyyyook....',
    '...kYYyyyyyoook...',
    '..kYYykyyykyoook..',
    '..kYyyykykyyoook..',
    '.kYYyyWBkBWyooOOk.',
    '.kYyyWWWBWWWooOOk.',
    '.kYykkkkBkkkkoOOk.',
    '.kyyyWWWBWWWooOOk.',
    '.kyyykyoBoykooOOk.',
    '.kyykyyoBooykOOOk.',
    '..kyyyyokooooOOk..',
    '...kooooooooOOk...',
    '....kkOOOOOOkk....',
    '......kkkkkk......',
  ],
  af_dinolove: [
    '..kkkkk....kkkkk..',
    '.kpprrrk..krrrrrk.',
    'kpwwprrrkkrrrrrrRk',
    'kpwprrrrrrrrrrrrRk',
    'kpprrrrWrrWrrrrrRk',
    'krrrrrrWrrWrrrrrRk',
    'krrrWrrWWWWrrWrrRk',
    'krrrWWrWWWWrWWrrRk',
    '.krrrWWWWWWWWrrRk.',
    '.krrrrWWWWWWrrrRk.',
    '..krrrWWWWWWrrRk..',
    '...krrrWWWWrrRk...',
    '....krrrWWrrRk....',
    '.....krrrrrRk.....',
    '......krrrRk......',
    '.......krRk.......',
    '........kk........',
    '..................',
  ],
}

export function emote(id: EmoteId, size: 18 | 54): SoftImage {
  const img = new SoftImage(18, 18)
  ART[id].forEach((row, y) => {
    if (row.length !== 18) throw new Error(`emoticono ${id}, fila ${y}: ${row.length} columnas`)
    ;[...row].forEach((ch, x) => {
      const hex = INK[ch]
      if (!hex) return
      const o = (y * 18 + x) * 4
      for (const k of [0, 1, 2]) img.data[o + k] = parseInt(hex.slice(1 + k * 2, 3 + k * 2), 16)
      img.data[o + 3] = 255
    })
  })
  if (size === 18) return img
  return shrinkTo(embossed(twice(twice(twice(img))), 9), 54, 54)
}
