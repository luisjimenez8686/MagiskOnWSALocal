import type { RigKind } from '../game/ContainmentRig'
import type { TechId } from '../game/sanctuary/TechTree'
import { fill, ooval, orect, ostroke, otri, stroke, tri } from './sprites/hdDraw'
import { px, type Ctx2D } from './sprites/pixelArt'

/** (L4·71–80) Iconos de la economía científica: I+D, muelle, subvenciones, incursiones y materiales. */
export type WorkIconId =
  | `tech_${TechId}`
  | 'rd' | 'ship' | 'swap' | 'recycle' | 'budget' | 'grant' | 'grant_feather' | 'reto'
  | 'wood' | 'fossil' | 'amber' | 'rations'
  | 'supply_darts' | 'supply_lure' | 'supply_flare'
  | `rig_${RigKind}`
  | 'dest_arena' | 'dest_shaft'
  | 'fork_vein' | 'fork_lookout'

const O = '#1a1c2c'

export const WORK_ICONS: Readonly<Record<WorkIconId, (ctx: Ctx2D) => void>> = {
  fork_vein: (ctx) => {
    // Peñasco con la veta de ámbar al aire.
    otri(ctx, 0, 15, 16, 15, 6, 3, '#6f7480')
    otri(ctx, 5, 15, 16, 15, 11, 5, '#7d8492')
    fill(ctx, 1, 14, 14, 1, '#4b4f5a')
    ooval(ctx, 5, 12, 3, 2.4, '#e08a12')
    ooval(ctx, 9, 9, 3, 2.6, '#f59e0b')
    ooval(ctx, 12, 12, 2, 1.8, '#d97706')
    px(ctx, 8, 8, '#fff3c4')
    px(ctx, 9, 8, '#fde68a')
    px(ctx, 4, 11, '#fde68a')
    px(ctx, 12, 11, '#fcd34d')
  },
  fork_lookout: (ctx) => {
    // Tarima de madera con su catalejo de latón mirando al valle.
    ostroke(ctx, 3, 15, 3, 9, 1, '#8a5a34')
    ostroke(ctx, 12, 15, 12, 9, 1, '#8a5a34')
    stroke(ctx, 3, 14, 12, 10, 1, '#6b4326')
    orect(ctx, 1, 8, 14, 2, '#b57d45')
    fill(ctx, 1, 8, 14, 1, '#d9a566')
    stroke(ctx, 8, 7, 8, 5, 1, '#475569')
    ostroke(ctx, 4, 6, 12, 2, 2, '#d9a02c')
    fill(ctx, 11, 1, 2, 2, '#bfe6ff')
    px(ctx, 6, 4, '#fff3c4')
  },
  // ------------------------------------------------ Infraestructura
  tech_solar: (ctx) => {
    // Sol tras un panel inclinado.
    ooval(ctx, 12, 4, 2, 2, '#fbbf24')
    px(ctx, 11, 3, '#fff7cf')
    for (let r = 0; r < 7; r++) {
      fill(ctx, 4 - Math.floor(r / 2), 6 + r, 11, 1, O)
      fill(ctx, 5 - Math.floor(r / 2), 6 + r, 9, 1, r === 0 || r === 6 ? '#cbd5e1' : r === 3 ? '#93c5fd' : '#2563eb')
      if (r > 0 && r < 6) for (const k of [3, 6]) fill(ctx, 5 - Math.floor(r / 2) + k, 6 + r, 1, 1, '#93c5fd')
    }
    fill(ctx, 7, 13, 2, 2, '#64748b')
    fill(ctx, 4, 15, 8, 1, '#475569')
  },
  tech_feeders: (ctx) => {
    // Dron de cuatro hélices con su cubo de forraje.
    for (const x of [0, 10]) fill(ctx, x, 2, 6, 1, '#94a3b8')
    for (const x of [2, 12]) fill(ctx, x, 3, 2, 2, '#475569')
    orect(ctx, 5, 4, 6, 3, '#f8fafc')
    fill(ctx, 2, 5, 3, 1, O)
    fill(ctx, 11, 5, 3, 1, O)
    px(ctx, 9, 5, '#22c55e')
    fill(ctx, 5, 8, 1, 2, '#64748b')
    fill(ctx, 10, 8, 1, 2, '#64748b')
    orect(ctx, 4, 11, 8, 4, '#a16207')
    fill(ctx, 4, 10, 8, 2, '#84cc16')
    px(ctx, 6, 9, '#a3e635')
    px(ctx, 9, 9, '#a3e635')
    fill(ctx, 4, 14, 8, 1, '#713f12')
  },
  tech_water: (ctx) => {
    // Gota con su flecha de vuelta.
    otri(ctx, 3, 9, 7, 1, 11, 9, '#38bdf8')
    ooval(ctx, 7, 10, 4, 4, '#38bdf8')
    fill(ctx, 4, 8, 7, 2, '#38bdf8')
    fill(ctx, 6, 4, 2, 5, '#38bdf8')
    fill(ctx, 5, 8, 1, 4, '#e0f2fe')
    fill(ctx, 6, 12, 2, 1, '#bae6fd')
    fill(ctx, 13, 5, 2, 6, '#22c55e')
    tri(ctx, 11, 5, 14, 2, 16, 5, '#22c55e')
  },
  tech_fence: (ctx) => {
    // Dos postes con sensor y tres hilos de luz.
    for (const x of [2, 12]) {
      orect(ctx, x, 4, 2, 11, '#64748b')
      ooval(ctx, x + 1, 3, 1, 1, '#22d3ee')
    }
    for (const [y, c] of [[6, '#67e8f9'], [9, '#22d3ee'], [12, '#67e8f9']] as const) {
      fill(ctx, 5, y, 6, 1, c)
      px(ctx, 6 + (y % 4), y, '#ffffff')
    }
  },
  tech_grid: (ctx) => {
    // Pozo geotérmico: vapor, turbina y calor abajo.
    fill(ctx, 0, 12, 16, 4, '#7c2d12')
    fill(ctx, 0, 12, 16, 1, '#a16207')
    for (const [x, y] of [[2, 14], [6, 13], [11, 14], [13, 13]] as const) fill(ctx, x, y, 2, 1, '#f97316')
    orect(ctx, 6, 7, 4, 7, '#94a3b8')
    fill(ctx, 7, 7, 1, 7, '#e2e8f0')
    orect(ctx, 4, 6, 8, 1, '#475569')
    for (const [x, y] of [[7, 4], [8, 3], [7, 2], [9, 1], [5, 3], [10, 4]] as const) fill(ctx, x, y, 2, 1, '#e2e8f0')
    px(ctx, 8, 14, '#fde047')
  },
  // ------------------------------------------------ Biociencia
  tech_cryo: (ctx) => {
    // Cápsula escarchada con un huevo dentro.
    orect(ctx, 4, 2, 8, 12, '#bae6fd')
    orect(ctx, 3, 1, 10, 2, '#64748b')
    orect(ctx, 3, 13, 10, 2, '#64748b')
    ooval(ctx, 8, 8, 2, 3, '#fef3c7')
    px(ctx, 7, 6, '#ffffff')
    px(ctx, 9, 9, '#d97706')
    fill(ctx, 4, 4, 1, 8, '#ffffff')
    for (const [x, y] of [[5, 11], [11, 4], [10, 12]] as const) px(ctx, x, y, '#ffffff')
    px(ctx, 11, 14, '#22d3ee')
  },
  tech_thermal: (ctx) => {
    // Huevo entre ondas de calor, con termómetro.
    ooval(ctx, 6, 8, 4, 5, '#fde68a')
    fill(ctx, 4, 5, 1, 4, '#fffbeb')
    px(ctx, 7, 7, '#d97706')
    px(ctx, 5, 11, '#d97706')
    fill(ctx, 2, 15, 9, 1, '#ef4444')
    orect(ctx, 13, 2, 1, 9, '#f8fafc')
    fill(ctx, 13, 5, 1, 6, '#ef4444')
    ooval(ctx, 13, 12, 1, 1, '#ef4444')
  },
  tech_biobank: (ctx) => {
    // Gradilla con tres tubos.
    for (const [x, c] of [[3, '#22d3ee'], [7, '#f59e0b'], [11, '#a3e635']] as const) {
      orect(ctx, x, 2, 2, 11, '#e2e8f0')
      fill(ctx, x, 6, 2, 7, c)
      fill(ctx, x, 1, 2, 2, '#475569')
      px(ctx, x, 4, '#ffffff')
    }
    orect(ctx, 1, 9, 14, 2, '#a16207')
    fill(ctx, 1, 9, 14, 1, '#d6a45c')
    fill(ctx, 2, 14, 12, 1, '#713f12')
  },
  tech_telemetry: (ctx) => {
    // Collar con emisor y ondas.
    ooval(ctx, 7, 10, 6, 4, '#7c4a22')
    ooval(ctx, 7, 9, 4, 2, '#1f2937')
    orect(ctx, 5, 12, 4, 3, '#334155')
    px(ctx, 7, 13, '#ef4444')
    fill(ctx, 7, 14, 1, 1, '#f8fafc')
    for (const [x, y, h] of [[11, 3, 2], [13, 1, 5]] as const) fill(ctx, x, y, 1, h, '#22d3ee')
    fill(ctx, 9, 4, 1, 3, '#94a3b8')
    px(ctx, 9, 3, '#fbbf24')
  },
  tech_nests: (ctx) => {
    // Nido con dos huevos bajo una cámara.
    orect(ctx, 1, 2, 5, 3, '#475569')
    orect(ctx, 7, 3, 1, 1, '#22d3ee')
    fill(ctx, 2, 6, 1, 3, '#64748b')
    ooval(ctx, 7, 9, 2, 3, '#fef3c7')
    ooval(ctx, 11, 9, 2, 3, '#fde68a')
    px(ctx, 7, 8, '#d97706')
    ooval(ctx, 9, 13, 6, 1, '#a5753f')
    fill(ctx, 4, 12, 4, 1, '#e0b56a')
    fill(ctx, 10, 13, 3, 1, '#e0b56a')
  },
  // ------------------------------------------------ Operaciones de Campo
  tech_mapping: (ctx) => {
    // Satélite con sus alas y el haz.
    stroke(ctx, 6, 9, 2, 14, 1, '#22d3ee')
    stroke(ctx, 8, 10, 8, 15, 1, '#22d3ee')
    ostroke(ctx, 2, 3, 4, 5, 3, '#2563eb')
    ostroke(ctx, 11, 11, 13, 13, 3, '#2563eb')
    ostroke(ctx, 6, 7, 9, 9, 3, '#e2e8f0')
    ooval(ctx, 11, 5, 2, 2, '#cbd5e1')
    px(ctx, 11, 5, '#fbbf24')
    px(ctx, 2, 3, '#93c5fd')
    px(ctx, 13, 13, '#93c5fd')
  },
  tech_depot: (ctx) => {
    // Tres contenedores apilados.
    for (const [x, y, c, l] of [[0, 9, '#ea580c', '#fdba74'], [8, 9, '#0d9488', '#5eead4'], [4, 3, '#ca8a04', '#fde047']] as const) {
      orect(ctx, x + 1, y, 6, 5, c)
      fill(ctx, x + 1, y, 6, 1, l)
      for (const k of [2, 4]) fill(ctx, x + 1 + k, y + 1, 1, 4, O)
    }
  },
  tech_ballistics: (ctx) => {
    // Dardo entrando en el centro de la retícula.
    ooval(ctx, 10, 6, 5, 5, '#e2e8f0')
    ooval(ctx, 10, 6, 3, 3, '#dc2626')
    px(ctx, 10, 6, '#ffffff')
    ostroke(ctx, 9, 7, 4, 12, 1, '#94a3b8')
    otri(ctx, 1, 12, 4, 12, 1, 15, '#14b8a6')
    fill(ctx, 3, 12, 1, 1, '#99f6e4')
  },
  tech_medic: (ctx) => {
    // Tienda hospital con su cruz verde.
    otri(ctx, 0, 14, 8, 2, 15, 14, '#f8fafc')
    tri(ctx, 8, 2, 15, 14, 8, 14, '#cbd5e1')
    fill(ctx, 7, 7, 2, 6, '#16a34a')
    fill(ctx, 5, 9, 6, 2, '#16a34a')
    fill(ctx, 8, 0, 1, 2, '#64748b')
    fill(ctx, 9, 0, 3, 1, '#16a34a')
  },
  tech_airlift: (ctx) => {
    // Helicóptero con carga colgando.
    fill(ctx, 1, 1, 13, 1, '#94a3b8')
    fill(ctx, 7, 2, 1, 2, O)
    ooval(ctx, 7, 6, 4, 2, '#f59e0b')
    fill(ctx, 3, 5, 3, 2, '#bae6fd')
    ostroke(ctx, 11, 5, 14, 4, 1, '#d97706')
    fill(ctx, 14, 2, 1, 3, '#64748b')
    fill(ctx, 7, 9, 1, 2, '#64748b')
    orect(ctx, 5, 11, 5, 4, '#a16207')
    fill(ctx, 5, 11, 5, 1, '#d6a45c')
    fill(ctx, 7, 11, 1, 4, '#713f12')
  },
  // ------------------------------------------------ Secciones
  rd: (ctx) => {
    // Matraz con reacción ámbar y engranaje.
    fill(ctx, 5, 1, 6, 1, O)
    orect(ctx, 6, 2, 4, 4, '#cdeee6')
    otri(ctx, 2, 14, 8, 4, 13, 14, '#cdeee6')
    fill(ctx, 6, 3, 4, 4, '#cdeee6')
    tri(ctx, 3, 14, 7, 9, 12, 14, '#f59e0b')
    fill(ctx, 5, 10, 6, 4, '#f59e0b')
    fill(ctx, 6, 11, 2, 1, '#fde68a')
    px(ctx, 9, 8, '#fbbf24')
    px(ctx, 7, 6, '#fbbf24')
    fill(ctx, 6, 3, 1, 3, '#ffffff')
  },
  ship: (ctx) => {
    // Barco de carga con contenedores y chimenea.
    orect(ctx, 11, 3, 3, 7, '#f8fafc')
    fill(ctx, 11, 5, 3, 1, '#38bdf8')
    fill(ctx, 12, 1, 1, 2, '#dc2626')
    orect(ctx, 2, 7, 3, 3, '#ea580c')
    orect(ctx, 6, 6, 3, 4, '#0d9488')
    for (let r = 0; r < 3; r++) {
      fill(ctx, r, 10 + r, 16 - r * 2, 1, O)
      fill(ctx, 1 + r, 10 + r, 14 - r * 2, 1, r === 0 ? '#f8fafc' : '#b91c1c')
    }
    fill(ctx, 0, 13, 16, 3, '#0284c7')
    for (const x of [1, 6, 11]) fill(ctx, x, 13, 3, 1, '#bae6fd')
  },
  swap: (ctx) => {
    // Dos flechas cruzadas.
    fill(ctx, 1, 4, 10, 3, O)
    otri(ctx, 11, 2, 14, 5, 11, 8, '#f59e0b')
    fill(ctx, 2, 5, 10, 1, '#f59e0b')
    fill(ctx, 5, 10, 10, 3, O)
    otri(ctx, 4, 8, 1, 11, 4, 14, '#22d3ee')
    fill(ctx, 4, 11, 10, 1, '#22d3ee')
  },
  recycle: (ctx) => {
    // Tres flechas en ciclo.
    ostroke(ctx, 5, 5, 8, 2, 2, '#4ade80')
    ostroke(ctx, 8, 2, 11, 6, 2, '#4ade80')
    otri(ctx, 9, 7, 14, 7, 12, 10, '#4ade80')
    ostroke(ctx, 12, 12, 7, 13, 2, '#22c55e')
    otri(ctx, 7, 10, 7, 15, 4, 13, '#22c55e')
    ostroke(ctx, 2, 12, 4, 8, 2, '#16a34a')
    otri(ctx, 1, 8, 4, 5, 6, 9, '#16a34a')
  },
  budget: (ctx) => {
    // Columnas crecientes con bandera en la última.
    for (const [x, h, c] of [[1, 4, '#ca8a04'], [6, 7, '#eab308'], [11, 10, '#fde047']] as const) {
      orect(ctx, x, 15 - h, 3, h, c)
      fill(ctx, x, 15 - h, 1, h, '#fef9c3')
    }
    fill(ctx, 12, 0, 1, 5, '#64748b')
    fill(ctx, 13, 0, 3, 2, '#dc2626')
  },
  grant: (ctx) => {
    // Diploma con sello y cinta.
    orect(ctx, 1, 2, 13, 9, '#fef3c7')
    fill(ctx, 1, 2, 13, 1, '#ffffff')
    fill(ctx, 3, 4, 7, 1, '#a16207')
    for (const y of [6, 8]) fill(ctx, 3, y, 5, 1, '#d6b67a')
    ooval(ctx, 11, 9, 2, 2, '#db2777')
    px(ctx, 11, 9, '#fbcfe8')
    fill(ctx, 9, 12, 2, 3, '#be185d')
    fill(ctx, 12, 12, 2, 3, '#be185d')
  },
  grant_feather: (ctx) => {
    // Pluma con su raquis.
    ostroke(ctx, 4, 12, 11, 4, 4, '#2bb7a4')
    stroke(ctx, 6, 8, 11, 3, 2, '#5eead4')
    stroke(ctx, 1, 15, 12, 3, 1, '#fef3c7')
    for (const [x, y] of [[8, 11], [10, 9], [4, 9]] as const) px(ctx, x, y, O)
  },
  reto: (ctx) => {
    // Dos fichas de código enfrentadas.
    orect(ctx, 1, 2, 9, 6, '#f59e0b')
    fill(ctx, 1, 2, 9, 1, '#fde68a')
    for (const x of [2, 4, 6, 8]) fill(ctx, x, 4, 1, 2, O)
    orect(ctx, 6, 9, 9, 6, '#22d3ee')
    fill(ctx, 6, 9, 9, 1, '#cffafe')
    for (const x of [7, 9, 11, 13]) fill(ctx, x, 11, 1, 2, O)
  },
  // ------------------------------------------------ Materiales
  wood: (ctx) => {
    // Dos troncos y uno encima.
    for (const [x, y] of [[0, 9], [8, 9], [4, 3]] as const) {
      ooval(ctx, x + 4, y + 2, 3, 2, '#b7793a')
      fill(ctx, x + 2, y, 4, 1, '#dba765')
      ooval(ctx, x + 4, y + 2, 1, 1, '#f2d2a0', Infinity, '#8a5424')
    }
  },
  fossil: (ctx) => {
    // Amonites en su piedra.
    ooval(ctx, 8, 8, 6, 6, '#cbb58e')
    ooval(ctx, 8, 8, 4, 4, '#e9d9b6', Infinity, '#8f744a')
    ooval(ctx, 9, 8, 2, 2, '#cbb58e', Infinity, '#8f744a')
    px(ctx, 9, 8, '#5f4a2c')
    for (const [x, y] of [[8, 2], [3, 5], [2, 10], [6, 14], [12, 13], [14, 8], [12, 3]] as const) px(ctx, x, y, '#8f744a')
    fill(ctx, 5, 4, 2, 1, '#fff6dc')
  },
  amber: (ctx) => {
    // Gema tallada con un insecto.
    otri(ctx, 2, 6, 8, 14, 13, 6, '#f59e0b')
    orect(ctx, 4, 2, 8, 4, '#fbbf24')
    fill(ctx, 3, 5, 10, 2, '#fbbf24')
    fill(ctx, 2, 6, 12, 1, '#d97706')
    fill(ctx, 5, 3, 3, 2, '#fff3c4')
    px(ctx, 8, 9, '#7c2d12')
    fill(ctx, 7, 8, 3, 1, '#7c2d12')
    px(ctx, 5, 8, '#fde68a')
  },
  rations: (ctx) => {
    // Lata de campaña con su etiqueta y abrefácil.
    orect(ctx, 3, 4, 10, 10, '#cbd5e1')
    fill(ctx, 3, 6, 10, 6, '#65a30d')
    fill(ctx, 3, 6, 10, 1, '#a3e635')
    ooval(ctx, 8, 9, 2, 1, '#fef3c7', Infinity, '#3f6212')
    fill(ctx, 4, 4, 1, 10, '#ffffff')
    fill(ctx, 3, 13, 10, 1, '#94a3b8')
    ooval(ctx, 8, 3, 4, 1, '#e2e8f0')
    fill(ctx, 8, 2, 3, 1, '#64748b')
  },
  // ------------------------------------------------ Insumos de campo
  supply_darts: (ctx) => {
    // Tres dardos en su clip.
    for (const [x, c] of [[3, '#ef4444'], [7, '#f59e0b'], [11, '#22d3ee']] as const) {
      fill(ctx, x, 1, 1, 3, '#cbd5e1')
      orect(ctx, x, 4, 1, 6, '#e2e8f0')
      fill(ctx, x, 6, 1, 3, c)
      otri(ctx, x - 1, 14, x, 10, x + 1, 14, c)
    }
    fill(ctx, 1, 8, 14, 1, '#475569')
  },
  supply_lure: (ctx) => {
    // Cebo señuelo: filete con hueso y gotas de olor.
    ooval(ctx, 8, 10, 5, 4, '#dc2626')
    fill(ctx, 5, 8, 4, 1, '#fca5a5')
    ooval(ctx, 9, 11, 1, 1, '#fef3c7')
    for (const [x, y] of [[4, 4], [5, 3], [4, 2], [9, 4], [10, 3], [9, 2], [13, 5], [12, 4]] as const) fill(ctx, x, y, 1, 1, '#a3e635')
  },
  supply_flare: (ctx) => {
    // Bengala de extracción encendida.
    ostroke(ctx, 3, 14, 8, 8, 3, '#dc2626')
    stroke(ctx, 4, 12, 7, 8, 1, '#fca5a5')
    for (const [x, y] of [[10, 3], [14, 4], [13, 8], [9, 2], [15, 1], [7, 4]] as const) px(ctx, x, y, '#fde047')
    ooval(ctx, 11, 5, 2, 2, '#fde047', Infinity, '#f97316')
    px(ctx, 11, 5, '#ffffff')
  },
  // ------------------------------------------------ (L5·24) Contención
  rig_net: (ctx) => {
    // Red en cúpula con sus plomos.
    for (let y = 2; y < 13; y++) {
      const h = Math.round(Math.sqrt(1 - ((12 - y) / 11) ** 2) * 7)
      for (let x = 8 - h; x < 8 + h; x++) {
        const edge = x === 8 - h || x === 7 + h || y === 2
        if (edge) px(ctx, x, y, O)
        else if ((x + y) % 4 === 0 || (x - y + 40) % 4 === 0) px(ctx, x, y, y < 6 ? '#fffdf0' : '#e2c98f')
        else px(ctx, x, y, y < 7 ? '#5b7a99' : '#3f5673')
      }
    }
    for (const x of [1, 5, 9, 13]) orect(ctx, x, 13, 2, 1, '#94a3b8')
  },
  rig_buoy: (ctx) => {
    // Boya a flote con su lámpara y las ondas hacia abajo.
    ooval(ctx, 8, 2, 1, 1, '#a7f3d0')
    orect(ctx, 6, 4, 4, 2, '#fbbf24')
    ooval(ctx, 8, 8, 5, 2, '#14b8a6')
    fill(ctx, 4, 8, 9, 1, '#f8fafc')
    fill(ctx, 0, 10, 16, 1, '#38bdf8')
    for (const [x, y, n] of [[6, 12, 5], [4, 14, 9]] as const) {
      fill(ctx, x, y, n, 1, '#67e8f9')
      px(ctx, x - 1, y - 1, '#67e8f9')
      px(ctx, x + n, y - 1, '#67e8f9')
    }
  },
  rig_barrier: (ctx) => {
    // Dos postes y la pared de luz entre ellos.
    for (let y = 4; y < 14; y++) for (let x = 4; x < 12; x++) px(ctx, x, y, (x - 4) % 3 === 0 || (y + Math.floor((x - 4) / 3) * 2) % 4 === 0 ? '#fff3b0' : '#d97706')
    for (const x of [2, 12]) {
      orect(ctx, x, 4, 2, 11, '#64748b')
      fill(ctx, x, 6, 1, 7, '#cbd5e1')
      ooval(ctx, x + 1, 2, 1, 1, '#fde047')
    }
  },
  rig_lure: (ctx) => {
    // Cesta con helecho y fruta.
    for (const [x, y] of [[3, 6], [5, 4], [8, 3], [11, 4], [13, 6]] as const) otri(ctx, x - 1, 9, x, y - 1, x + 2, 9, '#65a30d')
    ooval(ctx, 6, 7, 1, 1, '#ef4444')
    ooval(ctx, 10, 7, 1, 1, '#f59e0b')
    orect(ctx, 2, 9, 12, 5, '#b7793a')
    for (let x = 2; x < 14; x++) px(ctx, x, 10 + (Math.floor(x / 2) % 2) * 2, '#7c4a1e')
    fill(ctx, 2, 9, 12, 1, '#e0b06a')
  },
  // ------------------------------------------------ Incursiones
  dest_arena: (ctx) => {
    // Portón de contención con barrotes y luces de aviso.
    orect(ctx, 1, 4, 14, 11, '#94a3b8')
    for (let x = 1; x < 15; x++) fill(ctx, x, 4, 1, 2, Math.floor(x / 2) % 2 === 0 ? '#facc15' : O)
    orect(ctx, 4, 8, 8, 7, '#0f172a')
    for (const x of [5, 7, 9, 11]) fill(ctx, x, 7, 1, 8, '#cbd5e1')
    fill(ctx, 4, 10, 8, 1, '#64748b')
    for (const x of [2, 13]) {
      ooval(ctx, x, 2, 1, 1, '#ef4444')
      px(ctx, x, 1, '#fecaca')
    }
  },
  dest_shaft: (ctx) => {
    // Pozo con torre de cabrestante y resplandor del fondo.
    fill(ctx, 0, 9, 16, 7, '#4b5563')
    fill(ctx, 0, 9, 16, 1, '#9ca3af')
    fill(ctx, 4, 9, 8, 7, '#0c0a18')
    fill(ctx, 5, 13, 6, 3, '#0e7490')
    fill(ctx, 6, 14, 4, 2, '#22d3ee')
    ostroke(ctx, 3, 9, 7, 2, 1, '#f59e0b')
    ostroke(ctx, 12, 9, 8, 2, 1, '#f59e0b')
    fill(ctx, 5, 6, 6, 1, '#f59e0b')
    ooval(ctx, 8, 2, 1, 1, '#e2e8f0')
    fill(ctx, 8, 4, 1, 6, '#e2e8f0')
    orect(ctx, 7, 10, 2, 2, '#fbbf24')
  },
}

export function isWorkIcon(id: string): id is WorkIconId {
  return id in WORK_ICONS
}
