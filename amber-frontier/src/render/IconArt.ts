import { fill, ooval, orect, ostroke, otri, oval, stroke, tri } from './sprites/hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './sprites/pixelArt'
import type { DroneMode, RelicId } from '../game/crew/FieldCrew'
import type { DestinationKind } from '../game/ExpeditionSystem'
import { isNewFind, type NewFindId } from '../game/progression/UniqueSystem'
import { CARE_ICONS, isCareIcon, type CareIconId } from './careIcons'
import { isMineIcon, MINE_ICONS, type MineIconId } from './mineIcons'
import { isProgramIcon, PROGRAM_ICONS, type ProgramIconId } from './programIcons'
import { isSkyIcon, SKY_ICONS, type SkyIconId } from './skyIcons'
import { isWorkIcon, WORK_ICONS, type WorkIconId } from './workIcons'

/**
 * Iconos de la Tableta de Campo y del HUD en pixel art 16x16 con contorno (sustituyen a los emojis,
 * que cambian según el sistema y rompen la estética). Se generan una vez y se sirven como data URL.
 */
export type IconId =
  | `relic_${RelicId}` | `drone_${DroneMode}` | 'overcharge' | 'repairkit' | 'turret' | 'vehicle'
  | 'gamepad' | 'map' | 'team' | 'park' | 'lab' | 'album' | 'settings' | 'tablet'
  | 'funds' | 'dna' | 'egg' | 'leader' | 'timer' | 'flame' | 'expedition' | 'rotate'
  | 'stamp' | 'crest' | 'tag'
  | 'lock_closed' | 'lock_open' | 'camera' | 'fence' | 'trophy' | 'card'
  | 'biome_fern' | 'biome_canyon' | 'biome_lagoon' | 'biome_soon' | 'biome_marsh' | 'biome_boreal' | 'biome_caldera'
  | 'sun' | 'rain' | 'fog' | 'ash' | 'storm' | 'aurora' | 'sound' | 'music' | 'export' | 'import' | 'steam' | 'alert' | 'charge'
  | 'adrenaline'
  | 'shield' | 'eye' | 'briefcase' | 'moon' | 'battery' | 'water' | 'stretch' | 'jukebox' | 'bell' | 'frame' | 'grow' | 'peace'
  | 'biome_dunes' | 'biome_canopy' | 'biome_magnolia' | 'biome_permian' | 'biome_salt' | 'biome_golden' | 'biome_deep' | 'sandstorm' | 'spores' | 'mineral' | 'eclipse' | 'traverse'
  | 'biome_rift' | 'medal' | 'calendar' | 'migrate' | 'patent' | 'scroll'
  | `find_${NewFindId}`
  | 'zone_land' | 'zone_aviary' | 'zone_lagoon' | 'nav_prev' | 'nav_next' | 'nav_pause' | 'nav_play' | 'nav_stop' | 'harbor'
  | 'pulse_acoustic' | 'pulse_sedative' | 'pulse_light' | 'pulse_thermal'
  | 'target' | 'seed' | 'resonance' | 'clade' | 'compare' | 'morph'
  | 'wrench' | 'stone' | 'heart' | 'fruit' | 'meat' | 'fish' | 'ball' | 'brush' | 'goal' | 'bug' | 'shell' | 'gift' | 'signpost'
  | 'syringe' | 'flare' | 'museum'
  | 'station_excavation' | 'station_safari' | 'station_rescue' | 'station_apex' | 'station_arena'
  | 'station_stalk' | 'stalk_face' | 'stalk_hunt' | 'stalk_roar' | 'stalk_young'
  | 'stalk_duel' | 'stalk_romp' | 'stalk_pounce' | 'stalk_dive' | 'stalk_shoal' | 'stalk_call'
  | 'trust_sociable' | 'trust_wary' | 'trust_elusive'
  | 'family'
  | 'herd_court' | 'herd_watch' | 'herd_drink' | 'herd_flyby' | 'sketch'
  | `dest_${DestinationKind}`
  | WorkIconId
  | MineIconId
  | SkyIconId
  | CareIconId
  | ProgramIconId

/** (L5·31–32) Dibujos de 12×12 para los bocadillos de los animales: amistad, rivalidad, recelo, curiosidad y foto. */
export const SOCIAL_GLYPH = {
  friend: { rows: ['...aa..aa...', '..abbaabba..', '..abbaabba..', 'aa.aa..aa.aa', 'abba....abba', 'abba.aa.abba', '.aa.abba.aa.', '...abbbba...', '..abbcbbba..', '..abbbbbba..', '..abbaabba..', '...aa..aa...'], ink: { a: '#8a1f4a', b: '#f2729a', c: '#ffd8e4' } },
  rival: { rows: ['..ab..ab..ab', '.abb.abb.abb', '.abb.abb.abb', '.ab..ab..ab.', 'abb.abb.abb.', 'abb.abb.abb.', 'abb.abb.abb.', 'ab..ab..ab..', 'ab..ab..ab..', 'ab..ab..ab..', 'a...a...a...', '............'], ink: { a: '#7a1420', b: '#ff5a3c' } },
  wary: { rows: ['............', '............', '....aaaa....', '..aabbbbaa..', '.abbccccbba.', 'abbccddccbba', 'abbccddccbba', '.abbccccbba.', '..aabbbbaa..', '....aaaa....', '............', '............'], ink: { a: '#22304a', b: '#fffdf4', c: '#f0a63c', d: '#1a1c2c' } },
  curious: { rows: ['...aaaaa....', '..abbbbba...', '.abbaaabba..', '.abba.abba..', '..aa.abba...', '....abba....', '...abba.....', '...abba.....', '....aa......', '...abba.....', '...abba.....', '....aa......'], ink: { a: '#14506a', b: '#3fc0e0' } },
  flash: { rows: ['............', '....aaaa....', '...abbbba...', 'aaaabbbbaaaa', 'abbbaaaabbea', 'abbaccccabba', 'abbacddcabba', 'abbaccdcabba', 'abbaccccabba', 'abbbaaaabbba', 'aaaaaaaaaaaa', '............'], ink: { a: '#2a2c44', b: '#6a7698', c: '#8fd8f4', d: '#ffffff', e: '#ffce3a' } },
} as const satisfies Record<string, { rows: readonly string[]; ink: Readonly<Record<string, string>> }>

const SIZE = 16
const O = '#1a1c2c'

type FindIcon = `find_${NewFindId}`

const DRAW: Readonly<Record<Exclude<IconId, FindIcon | WorkIconId | MineIconId | SkyIconId | CareIconId | ProgramIconId>, (ctx: Ctx2D) => void>> = {
  // ---- estaciones de campo (HUD y Mapa)
  station_excavation: (ctx) => {
    // Pico de excavación clavado en un bloque con un hueso asomando.
    orect(ctx, 2, 12, 12, 3, '#a16207')
    fill(ctx, 2, 12, 12, 1, '#ca8a04')
    fill(ctx, 9, 13, 4, 1, '#fef3c7')
    ostroke(ctx, 4, 12, 10, 4, 2, '#b45309')
    ostroke(ctx, 5, 2, 10, 3, 2, '#cbd5e1')
    ostroke(ctx, 10, 3, 14, 8, 2, '#94a3b8')
    px(ctx, 6, 2, '#f8fafc')
    px(ctx, 9, 3, '#f8fafc')
  },
  station_safari: (ctx) => {
    // Cámara de campo con teleobjetivo y destello.
    orect(ctx, 1, 6, 11, 8, '#334155')
    fill(ctx, 1, 6, 11, 2, '#475569')
    orect(ctx, 3, 4, 4, 2, '#64748b')
    ooval(ctx, 9, 10, 4, 4, '#1e293b')
    oval(ctx, 9, 10, 2, 2, '#38bdf8')
    px(ctx, 8, 9, '#e0f2fe')
    px(ctx, 2, 7, '#f43f5e')
    for (const [x, y] of [[13, 1], [13, 3], [12, 2], [14, 2]] as const) px(ctx, x, y, '#fde047')
    px(ctx, 13, 2, '#fffbeb')
  },
  station_stalk: (ctx) => {
    // El ojo del depredador entre las hojas.
    ooval(ctx, 8, 8, 7, 5, '#facc15')
    oval(ctx, 8, 7, 5, 3, '#fde047')
    fill(ctx, 7, 4, 2, 9, '#1a1c2c')
    px(ctx, 6, 6, '#fffbeb')
    for (const [x, y, w] of [[0, 1, 7], [1, 2, 6], [2, 3, 4], [9, 1, 7], [9, 2, 6], [10, 3, 4]] as const) fill(ctx, x, y, w, 1, y === 1 ? '#4ade80' : '#15803d')
    for (const [x, y, w] of [[0, 14, 6], [1, 13, 4], [10, 14, 6], [11, 13, 4]] as const) fill(ctx, x, y, w, 1, y === 13 ? '#4ade80' : '#15803d')
  },
  trust_sociable: (ctx) => {
    // Una mano abierta con hojas y un corazón encima.
    for (const [x, y] of [[6, 1], [9, 1]] as const) ooval(ctx, x, y + 1, 2, 2, '#fb7185')
    fill(ctx, 6, 3, 4, 2, '#fb7185')
    fill(ctx, 7, 5, 2, 1, '#fb7185')
    px(ctx, 5, 1, '#fecdd3')
    for (const [x, c] of [[4, '#15803d'], [7, '#4ade80'], [10, '#22c55e']] as const) ooval(ctx, x + 1, 9, 2, 1, c)
    orect(ctx, 2, 11, 11, 3, '#e0a878')
    fill(ctx, 2, 11, 11, 1, '#f5cba7')
    orect(ctx, 12, 9, 2, 3, '#e0a878')
  },
  trust_wary: (ctx) => {
    // Un ojo a medio cerrar entre dos matas.
    ooval(ctx, 8, 8, 6, 4, '#fef3c7')
    oval(ctx, 8, 9, 2, 2, '#b45309')
    px(ctx, 8, 9, '#1a1c2c')
    px(ctx, 7, 8, '#fffbeb')
    fill(ctx, 3, 5, 11, 2, '#65a30d')
    fill(ctx, 3, 7, 11, 1, '#1a1c2c')
    for (const [x, y, w] of [[0, 12, 5], [1, 11, 3], [11, 12, 5], [12, 11, 3]] as const) fill(ctx, x, y, w, 2, '#15803d')
    for (const [x, y] of [[1, 11], [3, 10], [12, 11], [14, 10]] as const) px(ctx, x, y, '#4ade80')
  },
  trust_elusive: (ctx) => {
    // Una silueta que se esfuma a la carrera, con las marcas de la huida.
    ooval(ctx, 10, 8, 4, 3, '#7c3aed')
    orect(ctx, 12, 3, 3, 3, '#8b5cf6')
    px(ctx, 14, 4, '#fde047')
    ostroke(ctx, 7, 8, 4, 6, 2, '#7c3aed')
    ostroke(ctx, 9, 10, 7, 14, 1, '#6d28d9')
    ostroke(ctx, 12, 10, 14, 13, 1, '#6d28d9')
    for (const [x, y, n] of [[0, 4, 4], [1, 8, 3], [0, 11, 5], [2, 14, 3]] as const) fill(ctx, x, y, n, 1, '#ddd6fe')
  },
  flare: (ctx) => {
    // Una bengala de mano encendida.
    ostroke(ctx, 3, 14, 8, 8, 3, '#dc2626')
    fill(ctx, 4, 12, 1, 1, '#fca5a5')
    fill(ctx, 6, 10, 1, 1, '#fca5a5')
    oval(ctx, 11, 5, 4, 4, '#f97316')
    oval(ctx, 11, 5, 3, 3, '#fde047')
    fill(ctx, 10, 4, 2, 2, '#ffffff')
    for (const [x, y] of [[11, 0], [15, 1], [15, 8], [6, 2]] as const) px(ctx, x, y, '#fdba74')
  },
  stalk_face: (ctx) => {
    // De frente: la cabeza baja, los dos cuernos y los ojos encendidos.
    ostroke(ctx, 3, 7, 1, 1, 2, '#fef3c7')
    ostroke(ctx, 12, 7, 14, 1, 2, '#fef3c7')
    ooval(ctx, 8, 8, 5, 5, '#b45309')
    oval(ctx, 8, 6, 4, 2, '#f59e0b')
    fill(ctx, 4, 7, 3, 2, '#1a1c2c')
    fill(ctx, 9, 7, 3, 2, '#1a1c2c')
    fill(ctx, 5, 7, 2, 1, '#ef4444')
    fill(ctx, 9, 7, 2, 1, '#ef4444')
    orect(ctx, 6, 10, 4, 4, '#92400e')
    px(ctx, 6, 12, '#1a1c2c')
    px(ctx, 9, 12, '#1a1c2c')
    fill(ctx, 7, 10, 2, 1, '#d97706')
  },
  stalk_hunt: (ctx) => {
    // Tres zarpazos.
    for (const [x, len] of [[2, 11], [6, 13], [10, 11]] as const) {
      ostroke(ctx, x + 3, 2, x, 2 + len - 1, 2, '#ef4444')
      fill(ctx, x + 3, 3, 1, 3, '#fca5a5')
    }
  },
  stalk_roar: (ctx) => {
    // Fauces abiertas y la onda del rugido.
    orect(ctx, 6, 2, 9, 4, '#65a30d')
    orect(ctx, 7, 11, 7, 3, '#4d7c0f')
    fill(ctx, 12, 5, 3, 7, '#65a30d')
    fill(ctx, 8, 6, 4, 5, '#b91c1c')
    for (const x of [6, 8, 10]) fill(ctx, x, 6, 1, 2, '#fffbeb')
    for (const x of [7, 9]) fill(ctx, x, 9, 1, 2, '#fffbeb')
    px(ctx, 12, 3, '#fde047')
    fill(ctx, 6, 2, 9, 1, '#a3e635')
    fill(ctx, 3, 5, 1, 7, '#fde68a')
    fill(ctx, 1, 4, 1, 9, '#f59e0b')
  },
  stalk_young: (ctx) => {
    // La cría que asoma del huevo.
    ooval(ctx, 8, 11, 5, 4, '#fef3c7')
    fill(ctx, 4, 9, 9, 1, '#1a1c2c')
    ooval(ctx, 8, 6, 3, 3, '#84cc16')
    orect(ctx, 3, 6, 4, 2, '#a3e635')
    px(ctx, 7, 5, '#1a1c2c')
    px(ctx, 6, 5, '#fffbeb')
    for (const x of [4, 6, 9, 11]) px(ctx, x, 9, '#fef3c7')
    px(ctx, 6, 12, '#d6b26c')
    px(ctx, 10, 13, '#d6b26c')
  },
  family: (ctx) => {
    // Un cuello largo que se inclina sobre su cría.
    orect(ctx, 1, 5, 4, 10, '#65a30d')
    orect(ctx, 2, 2, 8, 4, '#84cc16')
    fill(ctx, 2, 6, 1, 8, '#a3e635')
    fill(ctx, 3, 3, 6, 1, '#bef264')
    px(ctx, 7, 4, '#1a1c2c')
    ooval(ctx, 11, 12, 3, 2, '#f59e0b')
    orect(ctx, 7, 8, 4, 3, '#fbbf24')
    px(ctx, 8, 9, '#1a1c2c')
    for (const [x, y] of [[12, 2], [14, 2], [12, 3], [13, 3], [14, 3], [13, 4]] as const) px(ctx, x, y, '#f87171')
  },
  stalk_duel: (ctx) => {
    // Dos cabezas con cuernos que chocan, y las chispas del golpe.
    for (const [x, d, c, hi] of [[4, 1, '#65a30d', '#a3e635'], [11, -1, '#b45309', '#fbbf24']] as const) {
      ooval(ctx, x, 10, 4, 4, c)
      fill(ctx, x - 2, 7, 4, 1, hi)
      ostroke(ctx, x + d, 7, x + d * 3, 3, 1, '#fffbeb')
      px(ctx, x + d, 9, '#1a1c2c')
    }
    for (const [x, y] of [[7, 1], [8, 0], [5, 0], [10, 1], [7, 5], [8, 6]] as const) px(ctx, x, y, '#fde047')
  },
  stalk_romp: (ctx) => {
    // Uno corre detrás del otro, con las marcas de la carrera.
    for (const [x, y, c, hi] of [[4, 11, '#0e7490', '#22d3ee'], [11, 6, '#c2410c', '#fb923c']] as const) {
      ooval(ctx, x, y, 3, 2, c)
      orect(ctx, x + 1, y - 4, 3, 3, hi)
      px(ctx, x + 3, y - 3, '#1a1c2c')
      ostroke(ctx, x - 1, y + 2, x - 2, y + 4, 1, c)
      ostroke(ctx, x + 1, y + 2, x + 3, y + 3, 1, c)
    }
    for (const [x, y, n] of [[0, 3, 4], [1, 5, 3], [8, 14, 6]] as const) fill(ctx, x, y, n, 1, '#fef3c7')
  },
  stalk_pounce: (ctx) => {
    // Una libélula y el arco del salto.
    for (const [x0, y0, x1, y1] of [[8, 5, 3, 1], [8, 5, 13, 1], [8, 6, 3, 9], [8, 6, 13, 9]] as const) ostroke(ctx, x0, y0, x1, y1, 2, '#bae6fd')
    ostroke(ctx, 8, 3, 8, 12, 2, '#0d9488')
    ooval(ctx, 8, 3, 2, 2, '#2dd4bf')
    px(ctx, 7, 2, '#ef4444')
    px(ctx, 9, 2, '#ef4444')
    for (const [x, y] of [[1, 15], [2, 13], [4, 12], [12, 12], [14, 13], [15, 15]] as const) px(ctx, x, y, '#fde047')
  },
  stalk_dive: (ctx) => {
    // Cae en picado sobre el agua.
    otri(ctx, 2, 1, 9, 6, 4, 8, '#fb923c')
    otri(ctx, 13, 0, 9, 7, 6, 5, '#c2410c')
    ostroke(ctx, 7, 6, 11, 11, 2, '#fdba74')
    ostroke(ctx, 11, 11, 13, 13, 1, '#fef3c7')
    fill(ctx, 0, 14, 16, 2, '#0284c7')
    fill(ctx, 1, 14, 5, 1, '#7dd3fc')
    for (const [x, y] of [[9, 13], [15, 11], [15, 13], [10, 15]] as const) px(ctx, x, y, '#e0f2fe')
  },
  stalk_shoal: (ctx) => {
    // El banco se abre a su paso.
    for (const [x, y, c] of [[3, 3, '#7dd3fc'], [11, 2, '#bae6fd'], [2, 12, '#bae6fd'], [11, 13, '#7dd3fc']] as const) {
      ooval(ctx, x, y, 2, 1, c)
      px(ctx, x + 3, y - 1, c)
      px(ctx, x + 3, y + 1, c)
      px(ctx, x - 1, y, '#1a1c2c')
    }
    ooval(ctx, 7, 8, 6, 2, '#0f766e')
    otri(ctx, 12, 8, 15, 5, 15, 11, '#14b8a6')
    fill(ctx, 3, 7, 7, 1, '#5eead4')
    px(ctx, 3, 8, '#fde047')
  },
  stalk_call: (ctx) => {
    // Cabeza alzada que llama, y la voz que se aleja.
    ostroke(ctx, 11, 15, 10, 7, 4, '#4d7c0f')
    ooval(ctx, 9, 5, 3, 3, '#84cc16')
    orect(ctx, 4, 3, 4, 2, '#a3e635')
    orect(ctx, 5, 7, 3, 1, '#65a30d')
    px(ctx, 9, 4, '#1a1c2c')
    for (const [x, y, n] of [[2, 3, 5], [0, 1, 9]] as const) fill(ctx, x, y, 1, n, x ? '#fde68a' : '#f59e0b')
  },
  sketch: (ctx) => {
    // Cuaderno cosido con una loma a tinta y el lápiz encima.
    orect(ctx, 1, 2, 11, 13, '#f2e8d0')
    fill(ctx, 1, 2, 2, 13, '#b7864b')
    for (const y of [4, 7, 10, 13]) px(ctx, 3, y, '#7a5f43')
    fill(ctx, 5, 12, 6, 1, '#7a5f43')
    ostroke(ctx, 5, 10, 8, 6, 1, '#4f8f6a')
    ostroke(ctx, 8, 6, 10, 9, 1, '#4f8f6a')
    ostroke(ctx, 8, 11, 14, 3, 2, '#f59e0b')
    px(ctx, 14, 2, '#f0868c')
    px(ctx, 8, 12, '#1a1c2c')
  },
  herd_court: (ctx) => {
    // Dos crestas enfrentadas y un corazón encima.
    for (const [x, d] of [[3, 1], [12, -1]] as const) {
      ooval(ctx, x, 11, 3, 3, d > 0 ? '#22d3ee' : '#fb923c')
      ostroke(ctx, x - d * 2, 9, x - d * 3 + d, 5, 2, d > 0 ? '#0e7490' : '#c2410c')
      px(ctx, x + d, 10, '#1a1c2c')
    }
    orect(ctx, 5, 2, 6, 3, '#ef4444')
    orect(ctx, 6, 4, 4, 2, '#ef4444')
    fill(ctx, 7, 2, 2, 1, '#1a1c2c')
    fill(ctx, 6, 3, 1, 1, '#fecaca')
  },
  herd_watch: (ctx) => {
    // Cuello erguido sobre la loma: vigila el horizonte.
    ooval(ctx, 8, 15, 8, 3, '#a16207')
    orect(ctx, 6, 5, 3, 8, '#65a30d')
    orect(ctx, 6, 2, 7, 4, '#84cc16')
    px(ctx, 9, 3, '#1a1c2c')
    fill(ctx, 6, 2, 6, 1, '#bef264')
    fill(ctx, 14, 2, 1, 1, '#fde68a')
    fill(ctx, 14, 4, 2, 1, '#fde68a')
    fill(ctx, 14, 6, 1, 1, '#fde68a')
  },
  herd_drink: (ctx) => {
    // Una cabeza que baja hasta el agua.
    ooval(ctx, 8, 13, 7, 2, '#38bdf8')
    fill(ctx, 4, 12, 6, 1, '#e0f2fe')
    ostroke(ctx, 13, 2, 9, 7, 3, '#65a30d')
    orect(ctx, 5, 7, 6, 4, '#84cc16')
    px(ctx, 8, 8, '#1a1c2c')
    fill(ctx, 6, 7, 4, 1, '#bef264')
  },
  herd_flyby: (ctx) => {
    // Alas abiertas a ras de suelo.
    otri(ctx, 0, 4, 8, 9, 7, 6, '#fb923c')
    otri(ctx, 15, 3, 8, 9, 10, 5, '#f97316')
    ooval(ctx, 8, 9, 3, 2, '#fdba74')
    orect(ctx, 10, 8, 5, 2, '#fdba74')
    fill(ctx, 1, 13, 14, 1, '#65a30d')
    fill(ctx, 3, 12, 3, 1, '#a3e635')
    fill(ctx, 9, 12, 4, 1, '#a3e635')
  },
  station_rescue: (ctx) => {
    // Cruz de rescate sobre su botiquín.
    orect(ctx, 1, 4, 14, 11, '#f8fafc')
    fill(ctx, 1, 13, 14, 2, '#cbd5e1')
    orect(ctx, 5, 2, 6, 2, '#94a3b8')
    fill(ctx, 6, 6, 4, 7, '#ef4444')
    fill(ctx, 4, 8, 8, 3, '#ef4444')
    fill(ctx, 6, 6, 3, 1, '#fca5a5')
    fill(ctx, 4, 8, 2, 1, '#fca5a5')
  },
  station_apex: (ctx) => {
    // Corona del Hito Apex, con su gota de ámbar.
    orect(ctx, 2, 11, 12, 3, '#d97706')
    otri(ctx, 1, 3, 2, 11, 7, 11, '#fbbf24')
    otri(ctx, 15, 3, 9, 11, 14, 11, '#fbbf24')
    otri(ctx, 8, 1, 4, 11, 12, 11, '#fbbf24')
    fill(ctx, 3, 10, 10, 2, '#fbbf24')
    fill(ctx, 3, 12, 10, 1, '#f59e0b')
    ooval(ctx, 8, 9, 1, 1, '#ea580c')
    px(ctx, 8, 8, '#fff7ed')
    for (const x of [1, 14]) px(ctx, x, 3, '#fef3c7')
    px(ctx, 8, 2, '#fef3c7')
  },
  station_arena: (ctx) => {
    // Escudo de la Arena con un rayo de aturdimiento.
    otri(ctx, 2, 8, 14, 8, 8, 15, '#1d4ed8')
    orect(ctx, 2, 2, 12, 6, '#1d4ed8')
    fill(ctx, 3, 7, 10, 2, '#1d4ed8')
    fill(ctx, 3, 3, 10, 1, '#60a5fa')
    otri(ctx, 10, 3, 5, 9, 9, 9, '#fde047')
    otri(ctx, 7, 8, 11, 8, 6, 14, '#fde047')
  },
  target: (ctx) => {
    // Diana con su punto de ámbar (objetivo del relevo de huevos).
    ooval(ctx, 8, 8, 6, 6, '#f8fafc')
    ooval(ctx, 8, 8, 4, 4, '#dc2626')
    ooval(ctx, 8, 8, 2, 2, '#fde68a')
    px(ctx, 8, 8, '#b45309')
  },
  seed: (ctx) => {
    // Vial de semillas con su tapón y tres granos.
    orect(ctx, 5, 1, 6, 3, '#a16207')
    orect(ctx, 4, 4, 8, 11, '#cdeee6')
    fill(ctx, 5, 9, 6, 5, '#5eead4')
    ooval(ctx, 6, 12, 1, 1, '#f59e0b')
    ooval(ctx, 9, 11, 1, 1, '#f59e0b')
    px(ctx, 8, 8, '#fbbf24')
    fill(ctx, 5, 5, 1, 4, '#ffffff')
  },
  resonance: (ctx) => {
    // Hélice dentro de dos ondas.
    for (const [x, y] of [[2, 5], [1, 7], [1, 9], [2, 11], [14, 5], [15, 7], [15, 9], [14, 11]] as const) fill(ctx, x, y, 1, 2, '#5eead4')
    for (let y = 1; y < 15; y++) {
      const s = Math.round(Math.sin(y * 0.62) * 3)
      fill(ctx, 7 - s, y, 2, 1, '#f59e0b')
      fill(ctx, 7 + s, y, 2, 1, '#14b8a6')
      if (y % 3 === 1) fill(ctx, 8 - Math.abs(s), y, Math.abs(s) * 2, 1, '#e2e8f0')
    }
  },
  clade: (ctx) => {
    // Árbol de ramas con sus puntas de ámbar.
    fill(ctx, 7, 9, 2, 6, '#8a5a2b')
    fill(ctx, 3, 8, 10, 2, '#8a5a2b')
    fill(ctx, 3, 4, 1, 5, '#8a5a2b')
    fill(ctx, 12, 5, 1, 4, '#8a5a2b')
    fill(ctx, 10, 5, 5, 1, '#8a5a2b')
    fill(ctx, 10, 3, 1, 2, '#8a5a2b')
    fill(ctx, 14, 3, 1, 2, '#8a5a2b')
    ooval(ctx, 3, 3, 2, 2, '#65a30d')
    ooval(ctx, 9, 2, 1, 1, '#fbbf24')
    ooval(ctx, 14, 2, 1, 1, '#fbbf24')
    fill(ctx, 5, 14, 6, 1, '#4d7c0f')
  },
  compare: (ctx) => {
    // Regla con un animal grande y una persona.
    orect(ctx, 0, 11, 16, 4, '#e7d9b0')
    for (let x = 2; x < 15; x += 3) fill(ctx, x, 12, 1, 2, '#78350f')
    fill(ctx, 1, 3, 4, 3, '#f59e0b')
    fill(ctx, 3, 5, 5, 3, '#f59e0b')
    fill(ctx, 8, 6, 2, 1, '#f59e0b')
    fill(ctx, 4, 8, 1, 3, '#f59e0b')
    fill(ctx, 6, 8, 1, 3, '#f59e0b')
    fill(ctx, 12, 6, 2, 2, '#5eead4')
    fill(ctx, 12, 8, 1, 3, '#5eead4')
    fill(ctx, 13, 8, 1, 3, '#5eead4')
  },
  wrench: (ctx) => {
    // Llave de ajuste con boca abierta y un engranaje pequeño.
    ostroke(ctx, 4, 12, 10, 6, 2, '#94a3b8')
    ooval(ctx, 11, 5, 4, 4, '#cbd5e1')
    fill(ctx, 11, 1, 3, 4, O)
    fill(ctx, 12, 0, 4, 4, O)
    ctx.clearRect(12, 0, 4, 4)
    px(ctx, 10, 4, '#f8fafc')
    ooval(ctx, 3, 12, 2, 2, '#f59e0b')
  },
  stone: (ctx) => {
    // Dos cantos de piedra con luz arriba.
    ooval(ctx, 10, 10, 5, 4, '#78808f')
    ooval(ctx, 5, 9, 4, 5, '#a3acba')
    fill(ctx, 3, 6, 3, 2, '#dbe1ea')
    fill(ctx, 10, 7, 3, 1, '#a3acba')
    fill(ctx, 5, 11, 3, 1, '#78808f')
  },
  heart: (ctx) => {
    ooval(ctx, 5, 6, 4, 4, '#f43f5e')
    ooval(ctx, 11, 6, 4, 4, '#f43f5e')
    otri(ctx, 2, 8, 14, 8, 8, 15, '#f43f5e')
    fill(ctx, 3, 6, 11, 3, '#f43f5e')
    fill(ctx, 4, 4, 2, 2, '#fecdd3')
  },
  fruit: (ctx) => {
    // Rama con hojas y dos frutos.
    ostroke(ctx, 3, 3, 12, 4, 1, '#78350f')
    otri(ctx, 1, 6, 7, 3, 6, 9, '#4ade80')
    otri(ctx, 9, 4, 15, 2, 13, 8, '#22c55e')
    ooval(ctx, 6, 11, 3, 3, '#f97316')
    ooval(ctx, 11, 10, 3, 3, '#fb923c')
    px(ctx, 5, 10, '#fed7aa')
    px(ctx, 10, 9, '#fed7aa')
  },
  meat: (ctx) => {
    // Pieza de carne con hueso.
    ostroke(ctx, 9, 9, 13, 13, 2, '#f8fafc')
    ooval(ctx, 13, 14, 1, 1, '#f8fafc')
    ooval(ctx, 14, 12, 1, 1, '#f8fafc')
    ooval(ctx, 6, 6, 5, 5, '#b4532a')
    fill(ctx, 3, 4, 4, 2, '#e08a5a')
  },
  fish: (ctx) => {
    otri(ctx, 11, 8, 15, 4, 15, 12, '#0ea5e9')
    ooval(ctx, 7, 8, 6, 4, '#38bdf8')
    fill(ctx, 3, 9, 8, 2, '#bae6fd')
    px(ctx, 4, 7, O)
    fill(ctx, 7, 5, 3, 1, '#7dd3fc')
  },
  ball: (ctx) => {
    // Pelota de juego de lona con costuras.
    ooval(ctx, 8, 8, 6, 6, '#f59e0b')
    fill(ctx, 7, 2, 2, 12, '#fef3c7')
    fill(ctx, 3, 7, 11, 2, '#0d9488')
    px(ctx, 5, 4, '#fde68a')
  },
  brush: (ctx) => {
    // Cepillo de mango largo.
    ostroke(ctx, 9, 7, 14, 2, 2, '#a16207')
    orect(ctx, 2, 7, 9, 3, '#d97706')
    for (let x = 3; x < 10; x += 2) fill(ctx, x, 10, 1, 4, '#e7e5e4')
  },
  bug: (ctx) => {
    // Escarabajo de élitros brillantes.
    for (const [x, y] of [[2, 6], [1, 9], [2, 12], [13, 6], [14, 9], [13, 12]] as const) fill(ctx, x, y, 2, 1, O)
    ooval(ctx, 8, 9, 5, 5, '#65a30d')
    ooval(ctx, 8, 4, 3, 2, '#3f6212')
    fill(ctx, 8, 5, 1, 9, O)
    fill(ctx, 5, 7, 2, 3, '#bef264')
    px(ctx, 5, 1, O)
    px(ctx, 10, 1, O)
  },
  shell: (ctx) => {
    // Amonites con su espiral.
    ooval(ctx, 8, 8, 6, 6, '#d8956a')
    fill(ctx, 5, 4, 6, 1, '#ffe0c0')
    fill(ctx, 4, 5, 1, 5, '#8a4a34')
    fill(ctx, 5, 11, 6, 1, '#8a4a34')
    fill(ctx, 11, 6, 1, 5, '#8a4a34')
    fill(ctx, 7, 6, 4, 1, '#8a4a34')
    fill(ctx, 7, 7, 1, 3, '#8a4a34')
    fill(ctx, 8, 9, 2, 1, '#8a4a34')
  },
  gift: (ctx) => {
    // Paquete de hojas atado con una cinta.
    orect(ctx, 2, 6, 12, 8, '#65a30d')
    fill(ctx, 3, 7, 10, 1, '#bef264')
    fill(ctx, 7, 6, 2, 9, '#fbbf24')
    fill(ctx, 3, 10, 10, 1, '#fbbf24')
    ooval(ctx, 5, 4, 2, 2, '#fbbf24')
    ooval(ctx, 11, 4, 2, 2, '#fbbf24')
    px(ctx, 8, 5, '#fef3c7')
  },
  // (Extra·5) Destinos de la expedición.
  dest_cave: (ctx) => {
    // Boca de la guarida, con dos ojos dentro.
    otri(ctx, 1, 14, 7, 1, 15, 14, '#8f8d86')
    otri(ctx, 1, 14, 7, 1, 8, 14, '#b5b3aa')
    ooval(ctx, 8, 10, 4, 4, '#1d1622')
    fill(ctx, 4, 13, 9, 1, '#1d1622')
    px(ctx, 6, 10, '#fbbf24')
    px(ctx, 9, 10, '#fbbf24')
    fill(ctx, 6, 7, 1, 2, '#e6e2d4')
    fill(ctx, 9, 7, 1, 2, '#e6e2d4')
  },
  dest_nest: (ctx) => {
    // Nido con tres huevos.
    ooval(ctx, 5, 7, 2, 3, '#ffe9c0')
    ooval(ctx, 11, 7, 2, 3, '#e8c890')
    ooval(ctx, 8, 6, 2, 4, '#fff6df')
    px(ctx, 8, 4, '#d08c50')
    px(ctx, 7, 7, '#d08c50')
    ooval(ctx, 8, 12, 7, 2, '#a5753f')
    fill(ctx, 2, 11, 5, 1, '#e0b56a')
    fill(ctx, 8, 12, 5, 1, '#e0b56a')
    fill(ctx, 5, 13, 4, 1, '#6b4526')
  },
  dest_outpost: (ctx) => {
    // Barracón de investigación con antena.
    fill(ctx, 12, 1, 1, 6, '#59667a')
    px(ctx, 12, 1, '#dc2626')
    orect(ctx, 1, 7, 13, 7, '#dfe3e4')
    fill(ctx, 1, 6, 13, 2, '#0d9488')
    fill(ctx, 3, 10, 3, 2, '#ffcf6a')
    fill(ctx, 9, 9, 3, 5, '#59667a')
    fill(ctx, 1, 13, 7, 1, '#93a0ad')
  },
  dest_pit: (ctx) => {
    // Cráneo a medio desenterrar.
    ooval(ctx, 8, 12, 7, 3, '#8a5a36')
    fill(ctx, 3, 11, 11, 1, '#b57a48')
    ooval(ctx, 6, 7, 4, 4, '#f0e6cc')
    orect(ctx, 9, 7, 5, 3, '#f0e6cc')
    ooval(ctx, 6, 6, 1, 1, '#3a2530')
    px(ctx, 12, 7, '#3a2530')
    for (const x of [9, 11, 13]) px(ctx, x, 10, '#3a2530')
    fill(ctx, 4, 4, 3, 1, '#ffffff')
  },
  dest_tower: (ctx) => {
    // Torre de celosía emitiendo.
    for (let y = 4; y < 15; y++) {
      const d = Math.round((y - 3) * 0.42)
      px(ctx, 8 - d, y, O)
      px(ctx, 7 + d + 1, y, O)
      if (y % 3 === 1) fill(ctx, 8 - d, y, d * 2 + 1, 1, '#59667a')
    }
    ooval(ctx, 8, 3, 1, 1, '#dc2626')
    for (const [x, y, h] of [[4, 2, 3], [2, 1, 5], [12, 2, 3], [14, 1, 5]] as const) fill(ctx, x, y, 1, h, '#0ea5b7')
  },
  dest_geode: (ctx) => {
    // Geoda abierta con cristales de ámbar.
    ooval(ctx, 8, 9, 7, 6, '#6b675c')
    ooval(ctx, 8, 9, 5, 4, '#7a2f1c')
    otri(ctx, 4, 12, 6, 4, 8, 12, '#f59e0b')
    otri(ctx, 7, 12, 10, 5, 12, 12, '#fbbf24')
    fill(ctx, 6, 7, 1, 4, '#fff2c0')
    fill(ctx, 10, 8, 1, 3, '#fff2c0')
    px(ctx, 13, 2, '#fde68a')
    px(ctx, 3, 2, '#fde68a')
  },
  dest_station: (ctx) => {
    // Caseta meteorológica con anemómetro y veleta.
    fill(ctx, 8, 3, 1, 5, '#59667a')
    fill(ctx, 4, 3, 9, 1, '#59667a')
    ooval(ctx, 4, 3, 1, 1, '#dc2626')
    ooval(ctx, 12, 3, 1, 1, '#dc2626')
    orect(ctx, 4, 8, 9, 5, '#f4f6f7')
    fill(ctx, 5, 9, 7, 1, '#93a0ad')
    fill(ctx, 5, 11, 7, 1, '#93a0ad')
    fill(ctx, 5, 14, 1, 2, O)
    fill(ctx, 11, 14, 1, 2, O)
  },
  dest_dock: (ctx) => {
    // Muelle hundido entre burbujas.
    orect(ctx, 1, 6, 11, 2, '#b98a55')
    for (const x of [2, 6, 10]) orect(ctx, x, 8, 1, 6, '#8a6240')
    fill(ctx, 0, 11, 16, 1, '#2fb8c8')
    fill(ctx, 0, 13, 16, 2, '#1f7f9a')
    fill(ctx, 3, 13, 4, 1, '#8fe6ee')
    ooval(ctx, 13, 4, 1, 1, '#d8fbff')
    px(ctx, 14, 8, '#d8fbff')
    px(ctx, 11, 2, '#d8fbff')
  },
  signpost: (ctx) => {
    // Poste de encrucijada con dos flechas.
    orect(ctx, 7, 2, 2, 13, '#8a5a2b')
    orect(ctx, 6, 3, 8, 3, '#e7c27a')
    otri(ctx, 13, 2, 15, 4, 13, 7, '#e7c27a')
    orect(ctx, 2, 8, 8, 3, '#f59e0b')
    otri(ctx, 3, 7, 0, 9, 3, 12, '#f59e0b')
  },
  goal: (ctx) => {
    // Banderín clavado en una cima.
    otri(ctx, 1, 14, 8, 7, 15, 14, '#0d9488')
    fill(ctx, 8, 1, 1, 8, '#e7e5e4')
    otri(ctx, 9, 1, 15, 3, 9, 6, '#f59e0b')
    fill(ctx, 6, 9, 3, 1, '#ccfbf1')
  },
  morph: (ctx) => {
    // Huevo de ámbar cristalino con sus vetas y un destello.
    ooval(ctx, 7, 9, 5, 6, '#f7b733')
    fill(ctx, 5, 6, 3, 4, '#ffe39a')
    fill(ctx, 8, 4, 1, 3, '#fffbe6')
    fill(ctx, 7, 7, 1, 2, '#fffbe6')
    fill(ctx, 9, 9, 1, 3, '#fffbe6')
    fill(ctx, 5, 11, 2, 1, '#fffbe6')
    fill(ctx, 11, 3, 5, 1, '#fef9c3')
    fill(ctx, 13, 1, 1, 5, '#fef9c3')
  },
  map: (ctx) => {
    // Mapa plegado con ruta y marca ámbar.
    orect(ctx, 2, 3, 12, 10, '#e7d9b0')
    fill(ctx, 6, 3, 1, 10, '#c9b583')
    fill(ctx, 10, 3, 1, 10, '#c9b583')
    for (const [x, y] of [[3, 11], [5, 9], [7, 8], [9, 7]] as const) px(ctx, x, y, '#78350f')
    ooval(ctx, 11, 6, 1, 1, '#f59e0b')
    px(ctx, 4, 5, '#4d7c0f')
    px(ctx, 5, 4, '#4d7c0f')
  },
  team: (ctx) => {
    // Dos cabezas con gorra y sombrero (el equipo de campo).
    ooval(ctx, 5, 8, 3, 3, '#f1c27d')
    ooval(ctx, 5, 5, 3, 1, '#3f6212', 5)
    orect(ctx, 2, 12, 6, 3, '#65a30d')
    ooval(ctx, 11, 8, 3, 3, '#8d5524')
    ooval(ctx, 11, 5, 4, 1, '#ca8a04', 6)
    orect(ctx, 8, 12, 6, 3, '#a16207')
  },
  park: (ctx) => {
    // Puerta del parque con valla y hoja.
    orect(ctx, 2, 4, 2, 11, '#92400e')
    orect(ctx, 12, 4, 2, 11, '#92400e')
    orect(ctx, 1, 2, 14, 3, '#b45309')
    fill(ctx, 1, 2, 14, 1, '#f59e0b')
    for (let x = 5; x < 12; x += 2) fill(ctx, x, 8, 1, 7, '#a16207')
    fill(ctx, 4, 9, 8, 1, '#78350f')
    ooval(ctx, 8, 6, 1, 1, '#4ade80')
  },
  lab: (ctx) => {
    // Matraz con líquido ámbar burbujeando.
    orect(ctx, 6, 1, 4, 5, '#e0f2fe')
    otri(ctx, 2, 14, 14, 14, 8, 4, '#e0f2fe')
    tri(ctx, 4, 13, 12, 13, 8, 8, '#f59e0b')
    fill(ctx, 4, 13, 9, 1, '#d97706')
    px(ctx, 7, 10, '#fef3c7')
    px(ctx, 9, 11, '#fef3c7')
    fill(ctx, 5, 1, 6, 1, '#94a3b8')
  },
  album: (ctx) => {
    // Cuaderno de campo con huella de dinosaurio.
    orect(ctx, 2, 2, 12, 12, '#7c2d12')
    orect(ctx, 4, 3, 9, 10, '#fef3c7')
    fill(ctx, 3, 2, 1, 12, '#451a03')
    ooval(ctx, 8, 9, 2, 1, '#78350f')
    px(ctx, 6, 6, '#78350f')
    px(ctx, 8, 5, '#78350f')
    px(ctx, 10, 6, '#78350f')
  },
  settings: (ctx) => {
    // Engranaje de latón.
    for (const [x, y] of [[7, 1], [7, 12], [1, 7], [12, 7], [3, 3], [11, 3], [3, 11], [11, 11]] as const) orect(ctx, x, y, 2, 2, '#b45309')
    ooval(ctx, 8, 8, 5, 5, '#d97706')
    oval(ctx, 7, 6, 2, 1, '#fcd34d')
    ooval(ctx, 8, 8, 2, 2, '#1a2421')
  },
  tablet: (ctx) => {
    // Tableta de campo: pizarra oscura con marco ámbar.
    orect(ctx, 2, 1, 12, 14, '#f59e0b')
    fill(ctx, 3, 2, 10, 10, '#1a2421')
    fill(ctx, 4, 4, 6, 1, '#4ade80')
    fill(ctx, 4, 6, 8, 1, '#f59e0b')
    fill(ctx, 4, 8, 5, 1, '#5eead4')
    ooval(ctx, 8, 13, 1, 0, '#1a2421')
  },
  funds: (ctx) => {
    // Moneda de la fundación con hoja grabada.
    ooval(ctx, 8, 8, 6, 6, '#f59e0b')
    oval(ctx, 8, 8, 4, 4, '#fbbf24')
    oval(ctx, 6, 5, 2, 1, '#fef3c7')
    stroke(ctx, 6, 11, 10, 5, 1, '#b45309')
    px(ctx, 9, 8, '#b45309')
    px(ctx, 7, 7, '#b45309')
  },
  dna: (ctx) => {
    // Doble hélice ámbar y verde.
    for (let y = 1; y < 15; y++) {
      const a = Math.round(Math.sin(y * 0.6) * 4)
      px(ctx, 8 + a, y, '#f59e0b')
      px(ctx, 8 - a, y, '#4ade80')
      if (y % 3 === 0) fill(ctx, 8 - Math.abs(a), y, Math.abs(a) * 2 + 1, 1, '#e7e5e4')
    }
  },
  egg: (ctx) => {
    ooval(ctx, 8, 9, 5, 6, '#f5efe0')
    oval(ctx, 6, 6, 1, 2, '#ffffff')
    px(ctx, 10, 11, '#a16207')
    px(ctx, 9, 13, '#a16207')
    px(ctx, 11, 8, '#a16207')
  },
  leader: (ctx) => {
    // Estrella ámbar del líder.
    otri(ctx, 8, 1, 4, 14, 12, 14, '#f59e0b')
    otri(ctx, 1, 6, 15, 6, 8, 11, '#f59e0b')
    tri(ctx, 8, 3, 6, 9, 10, 9, '#fde68a')
  },
  timer: (ctx) => {
    // Cronómetro de campo (Pomodoro).
    ooval(ctx, 8, 9, 6, 6, '#e7e5e4')
    oval(ctx, 8, 9, 4, 4, '#ffffff')
    orect(ctx, 7, 1, 2, 2, '#ef4444')
    stroke(ctx, 8, 9, 8, 5, 1, '#1a2421')
    stroke(ctx, 8, 9, 11, 9, 1, '#ef4444')
  },
  shield: (ctx) => {
    // (L3·36) Escudo de racha: acero azul con la gema ámbar.
    orect(ctx, 3, 2, 10, 7, '#60a5fa')
    otri(ctx, 3, 8, 13, 8, 8, 15, '#60a5fa')
    fill(ctx, 4, 3, 3, 6, '#bfdbfe')
    fill(ctx, 4, 7, 8, 2, '#3b82f6')
    oval(ctx, 8, 7, 2, 2, '#f59e0b')
    px(ctx, 7, 6, '#fef3c7')
  },
  eye: (ctx) => {
    // (L3·34) Ojo tranquilo.
    ooval(ctx, 8, 8, 7, 4, '#f8fafc')
    oval(ctx, 8, 8, 3, 3, '#0ea5e9')
    oval(ctx, 8, 8, 1, 1, '#0b1210')
    px(ctx, 7, 7, '#ffffff')
  },
  gamepad: (ctx) => {
    // Mando: cruceta a un lado y dos botones al otro.
    ooval(ctx, 4, 9, 3, 4, '#5b6b86')
    ooval(ctx, 12, 9, 3, 4, '#5b6b86')
    orect(ctx, 4, 5, 9, 6, '#7186a6')
    fill(ctx, 2, 7, 13, 3, '#7186a6')
    fill(ctx, 4, 5, 9, 1, '#a9bbd4')
    fill(ctx, 3, 7, 5, 1, O)
    fill(ctx, 5, 6, 1, 3, O)
    fill(ctx, 11, 6, 2, 2, '#fbbf24')
    fill(ctx, 9, 8, 2, 2, '#5eead4')
  },
  briefcase: (ctx) => {
    orect(ctx, 6, 2, 5, 3, '#a16207')
    orect(ctx, 1, 5, 14, 9, '#b45309')
    fill(ctx, 2, 9, 12, 1, '#78350f')
    fill(ctx, 7, 8, 2, 3, '#fde047')
  },
  moon: (ctx) => {
    ooval(ctx, 8, 8, 6, 6, '#fde68a')
    oval(ctx, 11, 6, 4, 4, '#1a2421')
    px(ctx, 13, 11, '#fef3c7')
  },
  water: (ctx) => {
    // (L4·87) Vaso de agua con su reflejo.
    orect(ctx, 4, 2, 8, 12, '#e0f2fe')
    fill(ctx, 5, 6, 6, 7, '#38bdf8')
    fill(ctx, 5, 6, 6, 1, '#7dd3fc')
    fill(ctx, 6, 8, 1, 4, '#bae6fd')
    px(ctx, 9, 10, '#0ea5e9')
  },
  stretch: (ctx) => {
    // (L4·87) Alguien que se estira con los brazos en alto.
    ostroke(ctx, 8, 8, 5, 1, 2, '#d8a070')
    ostroke(ctx, 8, 8, 11, 1, 2, '#d8a070')
    oval(ctx, 8, 5, 2, 2, '#d8a070')
    orect(ctx, 6, 7, 5, 5, '#b45309')
    fill(ctx, 6, 12, 2, 3, '#4d7c0f')
    fill(ctx, 9, 12, 2, 3, '#4d7c0f')
  },
  jukebox: (ctx) => {
    // (L4·81) Gramola: arco de luz, disco y rejilla.
    ooval(ctx, 8, 7, 6, 6, '#b45309')
    orect(ctx, 2, 7, 13, 8, '#92400e')
    oval(ctx, 8, 7, 4, 4, '#1a2421')
    oval(ctx, 8, 7, 2, 2, '#f59e0b')
    px(ctx, 8, 7, '#fef3c7')
    fill(ctx, 4, 12, 9, 1, '#fde68a')
    fill(ctx, 4, 14, 9, 1, '#fde68a')
  },
  grow: (ctx) => {
    // (L5·76) De la cinta mínima a la franja: un suelo bajo y una flecha que lo estira hacia arriba.
    orect(ctx, 2, 12, 12, 2, '#f59e0b')
    ostroke(ctx, 8, 9, 8, 4, 2, '#cbd5e1')
    ostroke(ctx, 5, 6, 8, 3, 2, '#cbd5e1')
    ostroke(ctx, 11, 6, 8, 3, 2, '#cbd5e1')
  },
  frame: (ctx) => {
    // (L4·84) Vista Foco: cuatro esquinas y el sujeto en medio.
    for (const [x, y, sx, sy] of [[2, 2, 1, 1], [13, 2, -1, 1], [2, 13, 1, -1], [13, 13, -1, -1]] as const) {
      ostroke(ctx, x, y, x + sx * 3, y, 2, '#cbd5e1')
      ostroke(ctx, x, y, x, y + sy * 3, 2, '#cbd5e1')
    }
    ooval(ctx, 8, 8, 2, 2, '#f59e0b')
  },
  peace: (ctx) => {
    // (L4·84) Diorama Pacífico: una ramita con sus hojas.
    ostroke(ctx, 4, 14, 11, 3, 1, '#a16207')
    ooval(ctx, 5, 8, 2, 1, '#86efac')
    ooval(ctx, 11, 9, 2, 1, '#4ade80')
    ooval(ctx, 7, 4, 2, 1, '#86efac')
    ooval(ctx, 12, 3, 2, 1, '#4ade80')
  },
  bell: (ctx) => {
    // (L4·86) Campana de campo.
    ooval(ctx, 8, 6, 4, 4, '#f59e0b')
    orect(ctx, 4, 6, 9, 5, '#f59e0b')
    orect(ctx, 2, 11, 13, 2, '#d97706')
    fill(ctx, 6, 5, 1, 5, '#fde68a')
    oval(ctx, 8, 14, 1, 1, '#fef3c7')
    px(ctx, 8, 1, '#fde68a')
  },
  battery: (ctx) => {
    orect(ctx, 1, 4, 12, 8, '#e2e8f0')
    orect(ctx, 13, 6, 2, 4, '#94a3b8')
    fill(ctx, 3, 6, 8, 4, '#334155')
    fill(ctx, 3, 6, 6, 4, '#22c55e')
    fill(ctx, 3, 6, 6, 1, '#86efac')
  },
  flame: (ctx) => {
    otri(ctx, 3, 14, 13, 14, 8, 1, '#f97316')
    ooval(ctx, 8, 11, 5, 3, '#f97316')
    tri(ctx, 5, 13, 11, 13, 8, 5, '#fde047')
    oval(ctx, 8, 12, 3, 1, '#fde047')
  },
  expedition: (ctx) => {
    // Brújula.
    ooval(ctx, 8, 8, 6, 6, '#b45309')
    oval(ctx, 8, 8, 5, 5, '#fef3c7')
    tri(ctx, 8, 3, 6, 8, 10, 8, '#ef4444')
    tri(ctx, 8, 13, 6, 8, 10, 8, '#334155')
    px(ctx, 8, 8, '#1a2421')
  },
  rotate: (ctx) => {
    // Flechas en círculo (rotar líder).
    ostroke(ctx, 4, 5, 11, 5, 1, '#5eead4')
    otri(ctx, 11, 2, 14, 5, 11, 8, '#5eead4')
    ostroke(ctx, 12, 11, 5, 11, 1, '#f59e0b')
    otri(ctx, 5, 8, 2, 11, 5, 14, '#f59e0b')
  },
  lock_closed: (ctx) => {
    ostroke(ctx, 5, 8, 5, 4, 2, '#9ca3af')
    ostroke(ctx, 11, 8, 11, 4, 2, '#9ca3af')
    ostroke(ctx, 5, 3, 11, 3, 2, '#9ca3af')
    orect(ctx, 3, 7, 10, 7, '#d97706')
    fill(ctx, 3, 7, 10, 1, '#fcd34d')
    fill(ctx, 7, 9, 2, 3, '#1c1917')
  },
  lock_open: (ctx) => {
    ostroke(ctx, 11, 7, 11, 2, 2, '#9ca3af')
    ostroke(ctx, 11, 1, 15, 1, 2, '#9ca3af')
    orect(ctx, 2, 7, 10, 7, '#d97706')
    fill(ctx, 2, 7, 10, 1, '#fcd34d')
    fill(ctx, 6, 9, 2, 3, '#1c1917')
  },
  camera: (ctx) => {
    orect(ctx, 1, 5, 14, 9, '#27272a')
    orect(ctx, 4, 3, 4, 2, '#3f3f46')
    ooval(ctx, 9, 9, 3, 3, '#52525b')
    oval(ctx, 9, 9, 1, 1, '#7dd3fc')
    px(ctx, 13, 6, '#f59e0b')
  },
  fence: (ctx) => {
    for (let x = 2; x < 15; x += 4) {
      orect(ctx, x, 4, 2, 10, '#64748b')
      px(ctx, x, 3, '#fef08a')
    }
    fill(ctx, 1, 6, 14, 1, '#fde047')
    fill(ctx, 1, 10, 14, 1, '#fde047')
  },
  syringe: (ctx) => {
    // (L4·63) Jeringuilla en diagonal: émbolo, vaso con vacuna y aguja.
    ostroke(ctx, 2, 14, 5, 11, 1, '#cbd5e1')
    ostroke(ctx, 6, 10, 10, 6, 4, '#e2f4f1')
    ostroke(ctx, 6, 10, 8, 8, 2, '#34d399')
    ostroke(ctx, 11, 5, 13, 3, 2, '#94a3b8')
    ostroke(ctx, 11, 1, 15, 5, 1, '#cbd5e1')
    px(ctx, 9, 6, '#ffffff')
  },
  museum: (ctx) => {
    // (L4·70) Frontón con columnas.
    for (let i = 0; i < 5; i++) fill(ctx, 7 - i, 1 + i, 2 + i * 2, 1, i === 4 ? O : '#f3e6c4')
    orect(ctx, 2, 5, 12, 2, '#e2c88a')
    for (const x of [3, 7, 11]) orect(ctx, x, 7, 2, 6, '#f8f1dc')
    orect(ctx, 1, 13, 14, 2, '#c9a566')
    px(ctx, 7, 4, '#b45309')
    px(ctx, 8, 4, '#b45309')
  },
  trophy: (ctx) => {
    orect(ctx, 4, 2, 8, 6, '#f59e0b')
    fill(ctx, 4, 2, 8, 1, '#fde68a')
    ostroke(ctx, 2, 3, 3, 6, 1, '#f59e0b')
    ostroke(ctx, 14, 3, 13, 6, 1, '#f59e0b')
    orect(ctx, 7, 8, 2, 4, '#d97706')
    orect(ctx, 4, 12, 8, 2, '#92400e')
  },
  card: (ctx) => {
    orect(ctx, 1, 3, 14, 10, '#1a2421')
    fill(ctx, 1, 3, 14, 1, '#f59e0b')
    ooval(ctx, 5, 8, 2, 2, '#f1c27d')
    fill(ctx, 9, 6, 4, 1, '#f59e0b')
    fill(ctx, 9, 8, 4, 1, '#e7e5e4')
    fill(ctx, 9, 10, 3, 1, '#e7e5e4')
  },
  stamp: (ctx) => {
    ooval(ctx, 8, 3, 3, 2, '#c8643c')
    orect(ctx, 7, 5, 2, 4, '#a0522d')
    orect(ctx, 3, 9, 10, 3, '#c8643c')
    fill(ctx, 3, 9, 10, 1, '#f0a070')
    fill(ctx, 2, 14, 12, 1, '#c084fc')
  },
  crest: (ctx) => {
    orect(ctx, 3, 2, 10, 7, '#2f9f96')
    orect(ctx, 5, 9, 6, 3, '#1f7a78')
    fill(ctx, 5, 8, 6, 2, '#1f7a78')
    fill(ctx, 7, 12, 2, 1, '#1f7a78')
    fill(ctx, 3, 2, 10, 1, '#d8fff0')
    fill(ctx, 7, 4, 2, 1, '#fde68a')
    fill(ctx, 6, 5, 4, 3, '#f59e0b')
  },
  tag: (ctx) => {
    ostroke(ctx, 1, 2, 4, 5, 1, '#e7e5e4')
    orect(ctx, 4, 4, 11, 9, '#d8a868')
    fill(ctx, 4, 4, 11, 1, '#f4d49a')
    fill(ctx, 5, 6, 2, 2, '#1a2421')
    fill(ctx, 8, 7, 5, 1, '#7c4a22')
    fill(ctx, 6, 9, 7, 1, '#7c4a22')
    fill(ctx, 6, 11, 5, 1, '#7c4a22')
  },
  biome_fern: (ctx) => {
    ostroke(ctx, 8, 15, 8, 6, 1, '#6b4f2a')
    for (const [dx, dy] of [[-6, 2], [6, 2], [-5, -2], [5, -2], [0, -5]] as const) ostroke(ctx, 8, 6, 8 + dx, 6 + dy, 1, '#4d7c0f')
  },
  biome_canyon: (ctx) => {
    otri(ctx, 1, 15, 5, 3, 9, 15, '#c2410c')
    otri(ctx, 7, 15, 11, 6, 15, 15, '#9a3412')
    ooval(ctx, 11, 12, 1, 1, '#f59e0b')
    fill(ctx, 3, 9, 3, 1, '#7c2d12')
  },
  biome_lagoon: (ctx) => {
    // Ola con coral y burbuja.
    ooval(ctx, 8, 9, 7, 6, '#0ea5e9')
    fill(ctx, 2, 6, 12, 1, '#7dd3fc')
    otri(ctx, 3, 15, 5, 9, 7, 15, '#f97316')
    otri(ctx, 9, 15, 11, 11, 13, 15, '#f43f5e')
    ooval(ctx, 11, 4, 1, 1, '#e0f2fe')
  },
  biome_marsh: (ctx) => {
    // Manglar con raíces sobre el agua.
    fill(ctx, 1, 12, 14, 3, '#4f8f86')
    fill(ctx, 2, 12, 5, 1, '#a7d3c6')
    for (const x of [5, 8, 11] as const) ostroke(ctx, 8, 9, x, 13, 1, '#5b4630')
    ooval(ctx, 8, 6, 6, 4, '#2f5d3a')
    px(ctx, 6, 5, '#4f8a4f')
  },
  biome_boreal: (ctx) => {
    // Conífera nevada y montaña.
    otri(ctx, 9, 14, 13, 4, 16, 14, '#8d9ec4')
    otri(ctx, 2, 14, 6, 2, 10, 14, '#1f4d3a')
    fill(ctx, 4, 7, 4, 1, '#f8fafc')
    fill(ctx, 3, 11, 6, 1, '#f8fafc')
    fill(ctx, 5, 14, 2, 1, '#5b4630')
  },
  biome_caldera: (ctx) => {
    // Volcán con cráter de lava y humo.
    otri(ctx, 1, 15, 8, 5, 15, 15, '#3b2f36')
    fill(ctx, 6, 5, 4, 2, '#f97316')
    px(ctx, 7, 5, '#fde047')
    stroke(ctx, 8, 7, 6, 12, 1, '#ea580c')
    ooval(ctx, 10, 2, 2, 1, '#a8a29e')
  },
  biome_rift: (ctx) => {
    // (L3·27) Boca de caverna con estalactitas, río de magma y hongos bioluminiscentes.
    ooval(ctx, 8, 9, 7, 6, '#2a2238', 15)
    fill(ctx, 3, 13, 10, 2, '#1c1726')
    for (const x of [4, 7, 10] as const) otri(ctx, x, 4, x + 1, 7, x + 2, 4, '#4a3f5e')
    fill(ctx, 2, 14, 12, 1, '#f97316')
    px(ctx, 6, 14, '#fde047')
    ooval(ctx, 5, 11, 2, 1, '#22d3ee', 12)
    fill(ctx, 5, 12, 1, 2, '#e0f2fe')
    ooval(ctx, 11, 10, 1, 1, '#a78bfa', 11)
    fill(ctx, 11, 11, 1, 2, '#ede9fe')
  },
  biome_dunes: (ctx) => {
    // (L4·21) Arco de arenisca sobre la duna.
    ooval(ctx, 8, 8, 6, 6, '#c96f3b', 11)
    oval(ctx, 8, 9, 3, 4, '#fdf0cf', 11)
    fill(ctx, 4, 4, 5, 1, '#efc083')
    fill(ctx, 1, 11, 14, 3, '#e7b267')
    fill(ctx, 1, 11, 14, 1, '#f8d99c')
    for (const x of [3, 8, 12] as const) px(ctx, x, 13, '#b97a3a')
  },
  biome_canopy: (ctx) => {
    // (L4·22) Secuoya con plataforma y haz de luz.
    orect(ctx, 6, 1, 4, 13, '#8a4b2e')
    fill(ctx, 6, 1, 1, 13, '#c07a4c')
    ooval(ctx, 8, 3, 6, 2, '#4b8f45')
    fill(ctx, 4, 2, 4, 1, '#97c863')
    orect(ctx, 3, 8, 10, 1, '#e0b074')
    fill(ctx, 3, 6, 1, 2, '#8a5d34')
    fill(ctx, 12, 6, 1, 2, '#8a5d34')
    fill(ctx, 2, 14, 12, 1, '#4c8037')
  },
  biome_magnolia: (ctx) => {
    // (L4) Magnolia abierta.
    ooval(ctx, 4, 8, 3, 4, '#ef94bb')
    ooval(ctx, 12, 8, 3, 4, '#ef94bb')
    ooval(ctx, 8, 7, 3, 5, '#fac4d9')
    fill(ctx, 7, 4, 1, 5, '#fff1f6')
    ooval(ctx, 8, 11, 2, 1, '#fde047')
    fill(ctx, 6, 14, 5, 1, '#4a8440')
  },
  biome_permian: (ctx) => {
    // (L4·23) Cono de géiser rojo con vapor violeta y charca mineral.
    otri(ctx, 3, 12, 8, 5, 13, 12, '#a8412b')
    fill(ctx, 6, 9, 5, 1, '#e8a878')
    oval(ctx, 7, 3, 2, 1, '#d8b4fe')
    oval(ctx, 10, 2, 2, 1, '#c084fc')
    ooval(ctx, 8, 13, 6, 1, '#edc75c')
    fill(ctx, 5, 13, 7, 1, '#2dd4bf')
  },
  biome_salt: (ctx) => {
    // (L4) Cono de sal y su reflejo.
    otri(ctx, 3, 8, 8, 1, 13, 8, '#ffffff')
    tri(ctx, 8, 1, 13, 8, 9, 8, '#b9cbe8')
    fill(ctx, 1, 9, 14, 6, '#5fb6f5')
    fill(ctx, 4, 10, 9, 1, '#dbeafe')
    fill(ctx, 6, 11, 5, 1, '#dbeafe')
    fill(ctx, 7, 13, 3, 1, '#dbeafe')
    fill(ctx, 1, 9, 14, 1, '#ffffff')
  },
  biome_golden: (ctx) => {
    // Hoja de ginkgo: abanico de oro hendido por el medio, con su rabillo.
    ooval(ctx, 5, 6, 4, 4, '#f2b92e')
    ooval(ctx, 11, 6, 4, 4, '#e09a26')
    otri(ctx, 3, 8, 13, 8, 8, 13, '#f2b92e')
    fill(ctx, 4, 7, 8, 2, '#f7cf55')
    fill(ctx, 3, 4, 2, 1, '#fff0a8')
    fill(ctx, 8, 2, 1, 5, '#7a4a1c')
    stroke(ctx, 8, 9, 8, 15, 1, '#8a5a2a')
  },
  biome_deep: (ctx) => {
    // Lirio de mar encendido en lo hondo.
    ooval(ctx, 8, 8, 7, 7, '#16265e')
    fill(ctx, 3, 13, 10, 1, '#4a5a86')
    stroke(ctx, 8, 13, 8, 8, 1, '#bfe8ff')
    for (const [x, y] of [[4, 4], [6, 3], [8, 2], [10, 3], [12, 4]] as const) stroke(ctx, 8, 8, x, y, 1, '#5fd8f4')
    for (const [x, y] of [[4, 4], [8, 2], [12, 4]] as const) px(ctx, x, y, '#ffffff')
    px(ctx, 4, 10, '#8af0ff')
    px(ctx, 12, 9, '#ff9ad8')
  },
  sandstorm: (ctx) => {
    for (const [x, y, w] of [[3, 3, 10], [1, 6, 9], [5, 9, 10], [2, 12, 8]] as const) {
      fill(ctx, x, y, w, 2, '#e7b267')
      fill(ctx, x, y, w - 2, 1, '#fbe0a8')
    }
    for (const [x, y] of [[12, 6], [14, 12], [2, 10], [12, 1]] as const) px(ctx, x, y, '#c08440')
  },
  spores: (ctx) => {
    for (const [x, y, c] of [[4, 4, '#2dd4bf'], [11, 3, '#fde047'], [8, 9, '#5eead4'], [3, 12, '#fde047'], [13, 12, '#2dd4bf']] as const) {
      ooval(ctx, x, y, 1, 1, c)
      px(ctx, x, y, '#ffffff')
      px(ctx, x, y - 3, c)
    }
  },
  mineral: (ctx) => {
    otri(ctx, 4, 8, 8, 1, 12, 8, '#e879f9')
    otri(ctx, 4, 8, 8, 14, 12, 8, '#a855f7')
    fill(ctx, 7, 4, 1, 7, '#fdf4ff')
    for (const y of [5, 11] as const) {
      fill(ctx, 0, y, 3, 1, '#c4b5fd')
      fill(ctx, 13, y - 2, 3, 1, '#c4b5fd')
    }
  },
  eclipse: (ctx) => {
    oval(ctx, 8, 8, 7, 7, '#fde68a')
    oval(ctx, 8, 8, 6, 6, '#fff7d6')
    oval(ctx, 8, 8, 5, 5, '#0b0a1c')
    fill(ctx, 11, 3, 2, 2, '#ffffff')
  },
  traverse: (ctx) => {
    // (L4·30) Tres islas unidas por una ruta punteada.
    for (const [x, y, c] of [[3, 12, '#65a30d'], [8, 5, '#e7b267'], [13, 10, '#f4a3c6']] as const) ooval(ctx, x, y, 2, 1, c)
    for (const [x, y] of [[4, 9], [5, 7], [10, 6], [12, 7]] as const) px(ctx, x, y, '#f8fafc')
    otri(ctx, 8, 0, 11, 1, 8, 3, '#f59e0b')
  },
  medal: (ctx) => {
    // Medalla de Campo: cinta verde y disco de bronce con hoja.
    otri(ctx, 4, 1, 7, 7, 9, 1, '#15803d')
    otri(ctx, 7, 1, 9, 7, 12, 1, '#166534')
    ooval(ctx, 8, 10, 5, 5, '#d97706')
    oval(ctx, 8, 10, 3, 3, '#fbbf24')
    fill(ctx, 8, 8, 1, 5, '#92400e')
    px(ctx, 7, 9, '#92400e')
    px(ctx, 9, 10, '#92400e')
  },
  calendar: (ctx) => {
    // Calendario semanal con el lunes marcado.
    orect(ctx, 2, 3, 12, 11, '#f8fafc')
    fill(ctx, 3, 4, 10, 3, '#dc2626')
    for (const x of [5, 10] as const) orect(ctx, x, 1, 1, 3, '#64748b')
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) fill(ctx, 3 + c * 3, 8 + r * 3, 2, 2, c === 0 && r === 0 ? '#f59e0b' : '#cbd5e1')
  },
  migrate: (ctx) => {
    // Ruta migratoria: arco punteado y flecha hacia una isla.
    ooval(ctx, 12, 13, 3, 2, '#4d7c0f', 14)
    for (let k = 0; k < 6; k++) px(ctx, 2 + k * 2, Math.round(11 - Math.sin((k / 5) * Math.PI) * 7), '#f8fafc')
    otri(ctx, 11, 6, 14, 9, 11, 11, '#f59e0b')
    ooval(ctx, 3, 13, 2, 1, '#a16207', 14)
  },
  patent: (ctx) => {
    // Patente Genética: sello de lacre sobre un documento con hélice.
    orect(ctx, 2, 1, 10, 13, '#fef3c7')
    for (let y = 3; y < 12; y++) {
      px(ctx, 5 + Math.round(Math.sin(y * 0.9) * 2), y, '#0ea5e9')
      px(ctx, 8 - Math.round(Math.sin(y * 0.9) * 2), y, '#22c55e')
    }
    ooval(ctx, 12, 12, 3, 3, '#b91c1c')
    px(ctx, 12, 12, '#fca5a5')
  },
  scroll: (ctx) => {
    // Encargo de investigación: pergamino enrollado con sello ámbar.
    orect(ctx, 3, 3, 10, 10, '#f5e6bd')
    ooval(ctx, 3, 8, 1, 5, '#d6b77a')
    ooval(ctx, 13, 8, 1, 5, '#d6b77a')
    for (const y of [5, 7, 9] as const) fill(ctx, 5, y, 6, 1, '#a16207')
    ooval(ctx, 10, 11, 2, 2, '#f59e0b')
  },
  biome_soon: (ctx) => {
    ooval(ctx, 8, 8, 6, 6, '#334155')
    fill(ctx, 6, 5, 4, 1, '#94a3b8')
    fill(ctx, 9, 6, 1, 3, '#94a3b8')
    fill(ctx, 7, 8, 2, 2, '#94a3b8')
    px(ctx, 7, 11, '#94a3b8')
  },
  sun: (ctx) => {
    for (const [x, y] of [[7, 0], [7, 14], [0, 7], [14, 7], [2, 2], [12, 2], [2, 12], [12, 12]] as const) orect(ctx, x, y, 2, 2, '#f59e0b')
    ooval(ctx, 8, 8, 4, 4, '#facc15')
  },
  rain: (ctx) => {
    ooval(ctx, 8, 5, 6, 3, '#94a3b8')
    for (const x of [4, 8, 12] as const) ostroke(ctx, x, 10, x - 1, 13, 1, '#7dd3fc')
  },
  fog: (ctx) => {
    for (let y = 3; y < 14; y += 4) ostroke(ctx, 2 + (y % 3), y, 13 - (y % 2), y, 1, '#cbd5e1')
  },
  ash: (ctx) => {
    otri(ctx, 1, 14, 15, 14, 8, 4, '#57534e')
    fill(ctx, 6, 5, 4, 2, '#f97316')
    for (const [x, y] of [[4, 2], [9, 1], [12, 3]] as const) px(ctx, x, y, '#a8a29e')
  },
  storm: (ctx) => {
    ooval(ctx, 8, 4, 6, 3, '#64748b')
    otri(ctx, 9, 6, 5, 11, 8, 11, '#facc15')
    otri(ctx, 8, 10, 11, 10, 6, 15, '#facc15')
  },
  aurora: (ctx) => {
    for (let x = 1; x < 15; x++) {
      const y = 6 + Math.round(Math.sin(x * 0.6) * 2)
      fill(ctx, x, y, 1, 3, x % 2 ? '#34d399' : '#6ee7b7')
      px(ctx, x, y + 3, '#a78bfa')
    }
    px(ctx, 3, 2, '#f8fafc')
    px(ctx, 12, 1, '#f8fafc')
  },
  sound: (ctx) => {
    orect(ctx, 2, 6, 3, 4, '#e7e5e4')
    otri(ctx, 5, 6, 10, 2, 10, 14, '#e7e5e4')
    stroke(ctx, 12, 5, 13, 8, 1, '#f59e0b')
    stroke(ctx, 13, 8, 12, 11, 1, '#f59e0b')
  },
  music: (ctx) => {
    ooval(ctx, 4, 12, 2, 2, '#fde68a')
    ooval(ctx, 11, 10, 2, 2, '#fde68a')
    ostroke(ctx, 6, 12, 6, 3, 1, '#fde68a')
    ostroke(ctx, 7, 11, 12, 4, 1, '#f59e0b')
  },
  export: (ctx) => {
    orect(ctx, 2, 8, 12, 6, '#475569')
    ostroke(ctx, 8, 10, 8, 3, 2, '#f59e0b')
    otri(ctx, 4, 5, 12, 5, 8, 1, '#f59e0b')
  },
  import: (ctx) => {
    orect(ctx, 2, 8, 12, 6, '#475569')
    ostroke(ctx, 8, 1, 8, 7, 2, '#4ade80')
    otri(ctx, 4, 6, 12, 6, 8, 10, '#4ade80')
  },
  steam: (ctx) => {
    ooval(ctx, 8, 8, 6, 6, '#1e3a8a')
    ooval(ctx, 10, 6, 2, 2, '#e0f2fe')
    ooval(ctx, 5, 11, 1, 1, '#e0f2fe')
    stroke(ctx, 6, 10, 9, 7, 1, '#e0f2fe')
  },
  alert: (ctx) => {
    otri(ctx, 1, 14, 15, 14, 8, 1, '#f59e0b')
    fill(ctx, 7, 5, 2, 5, '#1a2421')
    fill(ctx, 7, 11, 2, 2, '#1a2421')
  },
  charge: (ctx) => {
    // «¡!» del ataque cargado del Jefe Apex: globo carmesí con signos blancos.
    ooval(ctx, 8, 7, 6, 6, '#dc2626', Infinity, '#1a2421')
    otri(ctx, 6, 12, 10, 12, 7, 15, '#dc2626')
    fill(ctx, 5, 3, 2, 2, '#fff7ed')
    fill(ctx, 5, 6, 2, 6, '#fff7ed')
    fill(ctx, 9, 3, 2, 6, '#fff7ed')
    fill(ctx, 9, 10, 2, 2, '#fff7ed')
    px(ctx, 4, 4, '#fca5a5')
  },
  adrenaline: (ctx) => {
    // (L3·6) Adrenalina: corazón rosado atravesado por un rayo ámbar.
    ooval(ctx, 5, 6, 3, 3, '#fb7185', Infinity, '#1a2421')
    ooval(ctx, 10, 6, 3, 3, '#fb7185', Infinity, '#1a2421')
    otri(ctx, 2, 7, 13, 7, 8, 14, '#fb7185')
    fill(ctx, 4, 6, 7, 2, '#fb7185')
    otri(ctx, 9, 2, 5, 9, 8, 9, '#fde047')
    otri(ctx, 8, 8, 11, 8, 6, 14, '#fde047')
    px(ctx, 4, 4, '#fecdd3')
  },
  pulse_acoustic: (ctx) => {
    // Altavoz de campo con ondas.
    otri(ctx, 1, 8, 7, 3, 7, 13, '#a78bfa')
    orect(ctx, 1, 6, 3, 5, '#7c3aed')
    for (const [x, y, h] of [[9, 6, 5], [11, 4, 9], [13, 2, 13]] as const) {
      fill(ctx, x, y, 1, h, '#ddd6fe')
      px(ctx, x - 1, y - 1, '#c4b5fd')
      px(ctx, x - 1, y + h, '#c4b5fd')
    }
  },
  pulse_sedative: (ctx) => {
    // Gota de sedante.
    otri(ctx, 8, 1, 4, 9, 12, 9, '#4ade80')
    ooval(ctx, 8, 10, 4, 4, '#4ade80')
    tri(ctx, 8, 3, 6, 9, 10, 9, '#4ade80')
    fill(ctx, 6, 9, 2, 3, '#dcfce7')
    px(ctx, 10, 12, '#16a34a')
  },
  pulse_light: (ctx) => {
    // Destello de ocho puntas.
    for (const [x, y] of [[3, 3], [12, 3], [3, 12], [12, 12]] as const) orect(ctx, x, y, 1, 1, '#fde047')
    orect(ctx, 7, 1, 2, 14, '#fde047')
    orect(ctx, 1, 7, 14, 2, '#fde047')
    ooval(ctx, 8, 8, 3, 3, '#fef9c3')
    oval(ctx, 8, 8, 1, 1, '#ffffff')
  },
  pulse_thermal: (ctx) => {
    // Llama y copo: calor y frío.
    otri(ctx, 6, 1, 1, 10, 10, 10, '#fb923c')
    ooval(ctx, 5, 11, 4, 3, '#ea580c')
    oval(ctx, 5, 11, 2, 2, '#fde047')
    fill(ctx, 12, 6, 1, 9, '#7dd3fc')
    fill(ctx, 9, 10, 7, 1, '#7dd3fc')
    for (const [x, y] of [[10, 8], [14, 8], [10, 12], [14, 12]] as const) px(ctx, x, y, '#e0f2fe')
  },
  // ---- (L4·14) reliquias de expedición
  relic_amber_compass: (ctx) => {
    ooval(ctx, 8, 9, 6, 6, '#d97706')
    oval(ctx, 8, 9, 4, 4, '#fef3c7')
    orect(ctx, 7, 1, 2, 2, '#fbbf24')
    tri(ctx, 11, 6, 7, 8, 9, 10, '#dc2626')
    tri(ctx, 5, 12, 7, 8, 9, 10, '#334155')
  },
  relic_ultrasonic_whistle: (ctx) => {
    ooval(ctx, 5, 10, 4, 4, '#94a3b8')
    orect(ctx, 6, 6, 8, 3, '#cbd5e1')
    oval(ctx, 5, 10, 2, 2, '#1e293b')
    fill(ctx, 9, 6, 2, 1, '#1e293b')
    for (const [x, y] of [[12, 2], [14, 3], [9, 3]] as const) px(ctx, x, y, '#a78bfa')
    px(ctx, 2, 5, '#f59e0b')
  },
  relic_polarized_lens: (ctx) => {
    ooval(ctx, 7, 7, 6, 6, '#334155')
    oval(ctx, 7, 7, 4, 4, '#a78bfa')
    tri(ctx, 3, 9, 7, 11, 10, 5, '#22d3ee')
    fill(ctx, 5, 4, 2, 2, '#ecfeff')
    orect(ctx, 12, 12, 3, 3, '#92400e')
  },
  relic_geo_battery: (ctx) => {
    orect(ctx, 3, 4, 10, 11, '#44403c')
    orect(ctx, 6, 1, 4, 2, '#a8a29e')
    fill(ctx, 4, 10, 8, 4, '#ea580c')
    fill(ctx, 4, 9, 3, 1, '#fb923c')
    fill(ctx, 9, 8, 3, 2, '#fb923c')
    fill(ctx, 7, 5, 2, 4, '#fde047')
    px(ctx, 6, 8, '#fde047')
  },
  relic_field_journal: (ctx) => {
    orect(ctx, 2, 2, 11, 13, '#78350f')
    fill(ctx, 4, 3, 8, 11, '#fef3c7')
    for (const y of [5, 7, 9]) fill(ctx, 5, y, 6, 1, '#a8a29e')
    fill(ctx, 10, 2, 2, 6, '#dc2626')
    ostroke(ctx, 14, 5, 9, 12, 1, '#f59e0b')
  },
  relic_obsidian_amulet: (ctx) => {
    ostroke(ctx, 3, 1, 8, 6, 1, '#d6c08f')
    ostroke(ctx, 13, 1, 8, 6, 1, '#d6c08f')
    otri(ctx, 3, 8, 13, 8, 8, 15, '#1c1917')
    tri(ctx, 5, 9, 8, 9, 8, 13, '#57534e')
    fill(ctx, 7, 7, 2, 2, '#f97316')
  },
  relic_fossil_shell: (ctx) => {
    ooval(ctx, 8, 10, 7, 5, '#d6c08f', 12)
    for (const x of [4, 8, 12]) fill(ctx, x, 7, 1, 5, '#8b7349')
    fill(ctx, 2, 10, 13, 1, '#8b7349')
    fill(ctx, 5, 6, 3, 1, '#f5efe0')
    orect(ctx, 1, 13, 14, 1, '#a3895b')
  },
  relic_raptor_feather: (ctx) => {
    ostroke(ctx, 3, 14, 12, 3, 5, '#0e7490')
    stroke(ctx, 5, 12, 12, 3, 2, '#22d3ee')
    stroke(ctx, 2, 15, 12, 3, 1, '#fef3c7')
    px(ctx, 12, 2, '#f59e0b')
    fill(ctx, 8, 10, 2, 1, '#1a2421')
  },
  relic_amber_tear: (ctx) => {
    otri(ctx, 8, 1, 4, 9, 12, 9, '#f59e0b')
    ooval(ctx, 8, 10, 5, 5, '#f59e0b')
    tri(ctx, 8, 3, 5, 9, 11, 9, '#f59e0b')
    fill(ctx, 5, 8, 2, 4, '#fef3c7')
    fill(ctx, 8, 10, 3, 1, '#7c2d12')
    px(ctx, 9, 9, '#7c2d12')
  },
  relic_field_canteen: (ctx) => {
    orect(ctx, 6, 1, 4, 3, '#a8a29e')
    ooval(ctx, 8, 9, 6, 6, '#4d7c0f')
    oval(ctx, 7, 7, 3, 2, '#84cc16')
    fill(ctx, 2, 9, 13, 2, '#78350f')
    fill(ctx, 7, 9, 2, 2, '#fbbf24')
  },
  relic_genetic_prism: (ctx) => {
    otri(ctx, 8, 2, 2, 13, 14, 13, '#e0f2fe')
    tri(ctx, 8, 5, 5, 12, 8, 12, '#a78bfa')
    tri(ctx, 8, 5, 8, 12, 11, 12, '#4ade80')
    fill(ctx, 13, 8, 3, 1, '#f472b6')
    fill(ctx, 13, 10, 3, 1, '#fde047')
    fill(ctx, 0, 9, 4, 1, '#ffffff')
  },
  relic_dig_trowel: (ctx) => {
    otri(ctx, 1, 15, 2, 7, 9, 13, '#cbd5e1')
    tri(ctx, 3, 13, 3, 9, 6, 11, '#f8fafc')
    ostroke(ctx, 7, 9, 9, 7, 1, '#64748b')
    ostroke(ctx, 10, 6, 13, 3, 3, '#b45309')
    px(ctx, 13, 2, '#fbbf24')
  },
  // ---- (L4·16–19) dron, vehículo e insumos rápidos
  drone_scan: (ctx) => droneIcon(ctx, '#38bdf8'),
  drone_photo: (ctx) => droneIcon(ctx, '#fde047'),
  drone_medic: (ctx) => droneIcon(ctx, '#34d399'),
  overcharge: (ctx) => {
    orect(ctx, 2, 4, 11, 9, '#334155')
    orect(ctx, 14, 7, 1, 3, '#94a3b8')
    fill(ctx, 3, 5, 9, 7, '#ca8a04')
    tri(ctx, 9, 4, 5, 9, 8, 9, '#fef9c3')
    tri(ctx, 6, 13, 10, 8, 7, 8, '#fef9c3')
  },
  repairkit: (ctx) => {
    orect(ctx, 5, 2, 6, 3, '#64748b')
    orect(ctx, 1, 5, 14, 9, '#dc2626')
    fill(ctx, 1, 9, 14, 1, '#7f1d1d')
    orect(ctx, 6, 8, 4, 3, '#f8fafc')
    fill(ctx, 2, 6, 12, 1, '#fca5a5')
  },
  turret: (ctx) => {
    ostroke(ctx, 7, 9, 3, 14, 1, '#94a3b8')
    ostroke(ctx, 7, 9, 11, 14, 1, '#94a3b8')
    orect(ctx, 3, 4, 7, 5, '#059669')
    fill(ctx, 4, 5, 5, 1, '#6ee7b7')
    otri(ctx, 9, 6, 14, 2, 14, 11, '#cbd5e1')
    fill(ctx, 5, 1, 1, 3, '#cbd5e1')
    px(ctx, 5, 0, '#fde047')
  },
  vehicle: (ctx) => {
    orect(ctx, 2, 3, 8, 1, '#6b7a3a')
    fill(ctx, 2, 4, 1, 4, '#52525b')
    ostroke(ctx, 9, 4, 11, 7, 1, '#7dd3fc')
    orect(ctx, 1, 8, 14, 4, '#d8bd84')
    fill(ctx, 1, 10, 14, 1, '#f59e0b')
    for (const x of [4, 12]) {
      ooval(ctx, x, 13, 2, 2, '#1f2027')
      px(ctx, x, 13, '#d6d3d1')
    }
  },
  // Los tres parques: saurópodo entre la hierba, pterosaurio en vuelo y plesiosaurio en el agua.
  zone_land: (ctx) => bitmap(ctx, [
    '................',
    '..OOO...........',
    '.OgggO..........',
    '.OwggO..........',
    '.OOOggO.........',
    '....OgO.........',
    '....OggO.OOO....',
    '.....OgOOgggOO..',
    '.....OgggggggGO.',
    '......OggggggGGO',
    '......OgggggGGOG',
    '......OgOOOgGO.O',
    '......OgO.OgGO..',
    '..l..lOGOlOGGOl.',
    '.lLllLlLlLlLlLll',
    '.LLLLLLLLLLLLLLL',
  ], { O, g: '#7fc46a', G: '#4d8f4a', w: '#ffffff', l: '#a3d65c', L: '#5c8f33' }),
  zone_aviary: (ctx) => bitmap(ctx, [
    '................',
    'OO............OO',
    'OaOO........OOaO',
    '.OaaOO....OOaaO.',
    '.OAaaaOOOOaaaAO.',
    '..OAaaaaaaaaAO..',
    '..OAAaaaaaaAAO..',
    '...OAAOaaOAAO...',
    '....OO.OaO.OO...',
    '......OaaO......',
    '.....OaawO......',
    '...OOyyaaO......',
    '..OyyyOOaO......',
    '...OOO.OrO......',
    '........O.......',
    '................',
  ], { O, a: '#f0a050', A: '#b8652a', y: '#ffd98a', w: '#ffffff', r: '#e04a3a' }),
  zone_lagoon: (ctx) => bitmap(ctx, [
    '................',
    '...OOO..........',
    '..ObbbO.........',
    '.OObwbO.........',
    'ObbbbbO.........',
    '.OOObbO.........',
    '....ObbO........',
    '....ObbO.OOOO...',
    '.....ObbObbbbO..',
    '.....ObbbbbbbBO.',
    'c.c..ObbbbbbbBBO',
    'WcWcWcWcWcWcWcWc',
    'ccccccccccccccc.',
    '.CcCcCcCcCcCcCc.',
    '..CCCCCCCCCCCC..',
    '................',
  ], { O, b: '#4cc3c9', B: '#2b8a9b', w: '#ffffff', W: '#e6fbff', c: '#6fd3f7', C: '#2f7fc4' }),
  nav_prev: (ctx) => arrowIcon(ctx, false),
  nav_next: (ctx) => arrowIcon(ctx, true),
  nav_pause: (ctx) => {
    orect(ctx, 3, 3, 4, 10, '#f59e0b')
    orect(ctx, 9, 3, 4, 10, '#f59e0b')
    fill(ctx, 3, 3, 1, 10, '#fde68a')
    fill(ctx, 9, 3, 1, 10, '#fde68a')
  },
  nav_stop: (ctx) => {
    // Aspa: dejar el encargo.
    for (let i = 0; i < 8; i++) for (const y of [4 + i, 11 - i]) fill(ctx, 3 + i, y - 1, 3, 3, O)
    for (let i = 0; i < 8; i++) for (const y of [4 + i, 11 - i]) fill(ctx, 4 + i, y, 1, 1, '#fca5a5')
  },
  harbor: (ctx) => {
    // Ancla.
    orect(ctx, 7, 4, 2, 10, '#cbd5e1')
    ooval(ctx, 8, 3, 2, 2, '#cbd5e1')
    px(ctx, 8, 3, O)
    orect(ctx, 4, 6, 8, 1, '#38bdf8')
    otri(ctx, 1, 9, 4, 13, 1, 13, '#cbd5e1')
    otri(ctx, 14, 9, 14, 13, 11, 13, '#cbd5e1')
    orect(ctx, 3, 12, 10, 2, '#cbd5e1')
  },
  nav_play: (ctx) => {
    otri(ctx, 4, 2, 4, 14, 13, 8, '#4ade80')
    fill(ctx, 5, 5, 1, 6, '#bbf7d0')
  },
}

/** Flecha de la barra del Parque. */
function arrowIcon(ctx: Ctx2D, right: boolean): void {
  if (right) otri(ctx, 5, 3, 5, 13, 12, 8, '#e7d9b0')
  else otri(ctx, 11, 3, 11, 13, 4, 8, '#e7d9b0')
}

// ------------------------------------------------------------------ (L4·40) hallazgos de Dunas, Dosel y Pérmico

/** Mapa de bits de 16x16: cada letra es un color de `pal` (el punto es transparente). */
function bitmap(ctx: Ctx2D, rows: readonly string[], pal: Readonly<Record<string, string>>): void {
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      const c = pal[row.charAt(x)]
      if (c !== undefined) px(ctx, x, y, c)
    }
  })
}

const FIND: Readonly<Record<NewFindId, (ctx: Ctx2D) => void>> = {
  // Reloj de arena de latón con arena ocre cayendo.
  ochre_hourglass: (ctx) => bitmap(ctx, [
    '................',
    '..OOOOOOOOOOOO..',
    '..OYYLLYYYYYDO..',
    '..OOOOOOOOOOOO..',
    '...OGWGGGGGO....',
    '...OGWSSSSGO....',
    '...OGWSSSSGO....',
    '....OGSSSGO.....',
    '.....OGSGO......',
    '.....OGsGO......',
    '....OGWsGGO.....',
    '...OGWGsGGGO....',
    '...OGWssSSGO....',
    '...OGsSSSSSO....',
    '..OOOOOOOOOOOO..',
    '..OYYLLYYYYYDO..',
  ], { O, Y: '#c98a2b', L: '#fbd983', D: '#8a5514', G: '#cfe6ee', W: '#ffffff', S: '#d98a3d', s: '#f2b765' }),
  // Huevo alargado verde azulado con motas y grietas, sobre arena.
  blue_egg: (ctx) => bitmap(ctx, [
    '................',
    '......OOOO......',
    '.....OCcCCO.....',
    '....OCccCCCO....',
    '....OcWcCdCO....',
    '...OCWccCCCDO...',
    '...OCWcCCCCDO...',
    '...OCccdCCCDO...',
    '...OCcCCCdCDO...',
    '...OCCCCCCCDO...',
    '...OCdCCCCDDO...',
    '....OCCdCCDO....',
    '..SSOCCCCDDOSS..',
    '.SssSODDDDOSssS.',
    '.SsssSOOOOSsssS.',
    '..SSSSSSSSSSSS..',
  ], { O, C: '#4fa7a5', c: '#7fd0c8', W: '#d6fff6', D: '#2f7378', d: '#23525c', S: '#b0702f', s: '#e2a65c' }),
  // Pluma negra que tornasola en azul, verde y violeta.
  iridescent_feather: (ctx) => bitmap(ctx, [
    '............OOO.',
    '..........OOvbO.',
    '.........OvbcbO.',
    '........OvbcwKO.',
    '.......OvbcwgKO.',
    '......OvbcwgKKO.',
    '.....OvbcwggKO..',
    '.....ObcwgKKKO..',
    '....OvcwggKKO...',
    '....ObwgKOKO....',
    '...OvwgKKKO.....',
    '...OwgKKOO......',
    '..OwKKOO........',
    '..OwOO..........',
    '.OwO............',
    '.OO.............',
  ], { O, K: '#20233a', v: '#7c4fd6', b: '#3b6fe0', c: '#22b8cf', g: '#2fa36b', w: '#e8edf5' }),
  // Piña globosa de araucaria con escamas en espiral.
  giant_cone: (ctx) => bitmap(ctx, [
    '.......OO.......',
    '......OggO......',
    '....OOOggOOO....',
    '...OBlBBlBBdO...',
    '..OBlBdBlBdBdO..',
    '.OlBBlBBBlBBddO.',
    '.OBdBBdBBBdBBdO.',
    'OlBBlBBBlBBlBBdO',
    'OBBdBBlBBBdBBBdO',
    'OBlBBBdBBlBBdBdO',
    'OBBBlBBBdBBBlddO',
    '.OBdBBlBBBlBBdO.',
    '.OBBBdBBdBBddOO.',
    '..OBlBBlBBdddO..',
    '...OOBBBBddOO...',
    '.....OOOOOO.....',
  ], { O, B: '#9a5f2b', l: '#d9a15a', d: '#5f3513', g: '#6f9a3a' }),
  // Abanico de plumas de cola con bandas.
  citipati_fan: (ctx) => bitmap(ctx, [
    '.....OOOOOO.....',
    '...OOrOrrOrOO...',
    '..OrOroOorOrOO..',
    '.OrrOooOooOrrOO.',
    '.OroOwwOwwOoroO.',
    'OrOwwOkOOkOwwOrO',
    'OroOwkkOOkkwOorO',
    'OoowOkkOOkkOwooO',
    '.OwwkOkOOkOkwwO.',
    '..OwkkOkkOkkwO..',
    '...OOkkOOkkOO...',
    '.....OkkkkO.....',
    '......OyyO......',
    '......OyyO......',
    '.......OO.......',
    '................',
  ], { O, r: '#d9482f', o: '#f59a3c', w: '#fff0d2', k: '#3b6f9e', y: '#d4a94e' }),
  // Libélula completa dentro de una gota de resina.
  dragonfly_amber: (ctx) => bitmap(ctx, [
    '......OOOO......',
    '....OOyyaaOO....',
    '...OywyaaaaAO...',
    '..OywyaakaaaAO..',
    '..OywaakkkaaAO..',
    '.OyaccwakawccAO.',
    '.OyacccckccccAO.',
    '.OyaaaccKccaaAO.',
    '.OyacccckccccAO.',
    '.OyaccaakaaccAO.',
    '.OyaaaaakaaaaAO.',
    '..OyaaaakaaaAO..',
    '..OyaaaakaaaAO..',
    '...OaaaakaaAO...',
    '....OOAAAAOO....',
    '......OOOO......',
  ], { O, y: '#ffd978', w: '#fff7da', a: '#f0a62e', A: '#b86a12', k: '#4a2408', K: '#2c1504', c: '#ffeec2' }),
  // Espiral de dientes de sierra en su matriz de roca.
  tooth_whorl: (ctx) => bitmap(ctx, [
    '....O.OO.OO.O...',
    '...OWOWWOWWOWO..',
    '..OwWwWWwWWwWwO.',
    '.OWwwggggggwwWO.',
    'OWwwgOOOOOOgwwWO',
    'OwwgOWOWWOWOgwwO',
    'OWwgOwwwwwwWOgwO',
    'OwwgOwgOOgwwOgWO',
    'OWwgOWgOWOgwOgwO',
    'OwwgOwwgOOwOggWO',
    'OWwwgOWwwwOggwwO',
    '.OwwggOOOOggwwO.',
    '.OWwwgggggggwWO.',
    '..OwWwwwwwwWwO..',
    '...OOWOWWOWOO...',
    '.....OOOOOO.....',
  ], { O, W: '#ffffff', w: '#e8dcc0', g: '#a48d6a' }),
  // Espina dorsal altísima con un resto de vela rojiza.
  sail_spine: (ctx) => bitmap(ctx, [
    '...........OOO..',
    '..........OWwO..',
    '.........OWwgO..',
    '....OO..OWwgOO..',
    '...OrrOOWwgOrrO.',
    '...OrsrOWwgOrsO.',
    '..OrssrWwgOrssO.',
    '..OrsrOWwgOrsrO.',
    '..OssrWwgOrssO..',
    '..OrsOWwgOrsrO..',
    '..OsrOWwgOssO...',
    '...OOWwgOOOO....',
    '..OOWwwgOO......',
    '.OWwwwwwggO.....',
    '.OwggOOggOO.....',
    '..OOO..OO.......',
  ], { O, W: '#ffffff', w: '#e6d8b8', g: '#a68f66', r: '#c2452d', s: '#f08a4b' }),
  // Mandíbula de tiranosaurio con dientes enormes.
  dune_lord_jaw: (ctx) => bitmap(ctx, [
    '................',
    '.OOO............',
    'OWwwO...........',
    'OwOwwO..O...O.O.',
    'OwwwwwOOWO.OWOWO',
    '.OwwgwwOWwOOWOWO',
    '.OwggwwwWwwOWwWO',
    '..OwgOwwwwwwwwwO',
    '..OwwggwwwwwwwgO',
    '...OwwwggwwwwgO.',
    '....OOwwwggggO..',
    '......OOOOOOO...',
    '....sSSSSSSSSs..',
    '..sSSSSSSSSSSSs.',
    '................',
    '................',
  ], { O, W: '#ffffff', w: '#e9d6ae', g: '#a87f4a', S: '#c9803a', s: '#e7ae6b' }),
  // Losa caliza con un ave impresa: alas abiertas, cola larga y cuello atrás.
  feathered_slab: (ctx) => bitmap(ctx, [
    'OOOOOOOOOOOOOO..',
    'OLLLLLLLLLLLLSO.',
    'OLSSbbbSSSSSSSO.',
    'OLSbSSbSSSffSSSO',
    'OLSkSSbSSffnfSSO',
    'OLSSSbbSffnffSSO',
    'OLSffSbbfnffSSSO',
    'OLfnnfSbbffSSSSO',
    'OLSfnnfbbbSSSSSO',
    'OLSSfffSbbSSSSSO',
    'OLSSSSbbSbbfSSSO',
    'OLSSSbbSSSfbfSSO',
    'OLSSbSbSSSSfbfSO',
    'OLSSSSSSSSSSfbdO',
    '.OSddddddddddddO',
    '..OOOOOOOOOOOOO.',
  ], { O, L: '#f7e7bd', S: '#e0c88f', d: '#a98a4f', b: '#5b3a1c', k: '#2c1a0b', f: '#b98f52', n: '#8a6231' }),
  // Colmillo de sable curvo y aserrado, con su raíz.
  permian_saber: (ctx) => bitmap(ctx, [
    '..OOOO..........',
    '.OrrrRO.........',
    '.OrRrRRO........',
    '.OrrRrRRO.......',
    '..OrrWwwgO......',
    '..OWWWwwwgO.....',
    '...OWWwwwggO....',
    '...OWWWwwwgO....',
    '....OWWwwwggO...',
    '....OWWWwwwgO...',
    '.....OWWwwwgO...',
    '......OWWwwgO...',
    '.......OWWwgO...',
    '........OWwgO...',
    '.........OWgO...',
    '..........OO....',
  ], { O, W: '#ffffff', w: '#efe3c6', g: '#b39a6c', r: '#9c6b3b', R: '#6f4520' }),
  // Corazón facetado de resina con luz propia y vetas de lava.
  primordial_heart: (ctx) => bitmap(ctx, [
    '..e..........e..',
    '...OOOO..OOOO...',
    '..OyyaaOOaaaAO..',
    '.OywwyaaaaaaaAO.',
    'OywwyaaffaaaaaAO',
    'OywyaaffffaaraAO',
    'OyyaaffWWffaraAO',
    'OyaaafWWWWffraAO',
    'OaaraffWWffaaaAO',
    '.OaraaffffaaaAO.',
    '..OaraaffaaaAO..',
    '...OaraaaaaAO...',
    '....OaaraaAO....',
    '.e...OaaaAO...e.',
    '......OAAO......',
    '...e...OO...e...',
  ], { O, y: '#ffe08a', w: '#fffbe6', a: '#f59b23', A: '#a9500c', f: '#ffcf4a', W: '#ffffff', r: '#e0382a', e: '#ffd35c' }),
}

/** (L4·16) Dron visto de frente con el LED del módulo. */
function droneIcon(ctx: Ctx2D, led: string): void {
  fill(ctx, 0, 4, 6, 1, '#cbd5e1')
  fill(ctx, 10, 4, 6, 1, '#cbd5e1')
  ostroke(ctx, 3, 6, 12, 6, 1, '#64748b')
  orect(ctx, 5, 5, 6, 4, '#334155')
  fill(ctx, 6, 7, 4, 1, led)
  ooval(ctx, 8, 11, 2, 1, '#0f172a')
  px(ctx, 8, 11, led)
  px(ctx, 6, 14, led)
  px(ctx, 10, 14, led)
}

function isFindIcon(id: IconId): id is FindIcon {
  return id.startsWith('find_')
}

function drawIcon(id: IconId, ctx: Ctx2D): void {
  if (isFindIcon(id)) {
    const find = id.slice(5)
    if (isNewFind(find)) FIND[find](ctx)
  } else if (isWorkIcon(id)) WORK_ICONS[id](ctx)
  else if (isMineIcon(id)) MINE_ICONS[id](ctx)
  else if (isSkyIcon(id)) SKY_ICONS[id](ctx)
  else if (isCareIcon(id)) CARE_ICONS[id](ctx)
  else if (isProgramIcon(id)) PROGRAM_ICONS[id](ctx)
  else DRAW[id](ctx)
}

const cache = new Map<IconId, string>()
const canvases = new Map<IconId, HTMLCanvasElement>()

/** Lienzo del icono para dibujar en la franja (horneado una vez). */
export function iconCanvas(id: IconId): HTMLCanvasElement {
  const hit = canvases.get(id)
  if (hit) return hit
  const c = createCanvas(SIZE, SIZE)
  drawIcon(id, ctx2d(c))
  canvases.set(id, c)
  return c
}

/** Data URL PNG del icono (se genera una vez). */
export function iconUrl(id: IconId): string {
  const hit = cache.get(id)
  if (hit) return hit
  const c = createCanvas(SIZE, SIZE)
  drawIcon(id, ctx2d(c))
  const url = c.toDataURL('image/png')
  cache.set(id, url)
  return url
}

/** `<img>` pixel art listo para la UI (clase `pix-icon`). */
export function iconImg(id: IconId, extraClass = ''): HTMLImageElement {
  const img = document.createElement('img')
  img.className = extraClass ? `pix-icon ${extraClass}` : 'pix-icon'
  img.src = iconUrl(id)
  img.alt = ''
  img.draggable = false
  return img
}
