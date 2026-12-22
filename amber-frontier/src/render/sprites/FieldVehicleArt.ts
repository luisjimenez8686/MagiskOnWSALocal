import { FIELD_PROPS } from '../../game/config'
import { toonPass } from '../backgrounds/toonPass'
import { fill, ooval, orect, ostroke, otri, oval, stroke } from './hdDraw'
import { createCanvas, ctx2d, px, type Ctx2D } from './pixelArt'
import { OUTLINE } from './sheet'

/**
 * Vehículos e instrumentos de la expedición, a la escala de los especialistas (`FIELD_PROPS`: 62 px =
 * 1,75 m). Prueba rápida al dibujar uno: por su ventana, escotilla o cabina tiene que caber la cabeza de
 * un especialista (30 px, o 36 px con el casco de buceo). Se hornean una vez, a resolución nativa.
 */

const AMBER = '#f59e0b'
const AMBER_L = '#fcd34d'
const AMBER_D = '#b45309'
const TEAL = '#0f9488'
const TEAL_D = '#115e59'
const STEEL = '#64748b'
const STEEL_L = '#cbd5e1'
const STEEL_D = '#334155'
const RUBBER = '#1f2027'

function bake(w: number, h: number, draw: (g: Ctx2D) => void): HTMLCanvasElement {
  const c = createCanvas(w, h)
  draw(ctx2d(c))
  toonPass(c, 'mid')
  return c
}

/** Gota de ámbar con helecho: el emblema del equipo. */
function emblem(g: Ctx2D, x: number, y: number): void {
  ooval(g, x, y, 5, 5, '#1f3b2d')
  ooval(g, x, y + 1, 2, 3, AMBER, Infinity, '#7c2d12')
  px(g, x, y - 3, AMBER)
  px(g, x - 1, y, '#fef3c7')
}

/** Rueda todoterreno con tacos, llanta de acero y radios que giran entre los dos fotogramas. */
function wheel(g: Ctx2D, x: number, y: number, r: number, f: number): void {
  ooval(g, x, y, r, r, RUBBER)
  const n = 12
  for (let i = 0; i < n; i++) {
    const a = ((i + f * 0.5) / n) * Math.PI * 2
    fill(g, x + Math.cos(a) * (r - 1) - 0.5, y + Math.sin(a) * (r - 1) - 0.5, 2, 2, '#41444f')
  }
  const rim = Math.round(r * 0.58)
  ooval(g, x, y, rim, rim, '#a8a29e')
  oval(g, x, y, rim - 2, rim - 2, '#d6d3d1')
  for (let i = 0; i < 5; i++) {
    const a = ((i + f * 0.5) / 5) * Math.PI * 2
    fill(g, x + Math.cos(a) * (rim - 3) - 0.5, y + Math.sin(a) * (rim - 3) - 0.5, 2, 2, '#57534e')
  }
  ooval(g, x, y, 2, 2, '#78716c')
}

function seat(g: Ctx2D, x: number, door: number): void {
  orect(g, x, door - 18, 6, 19, '#8a5a34', '#3b2414')
  fill(g, x + 1, door - 17, 2, 17, '#a9714a')
  orect(g, x, door - 25, 6, 5, '#8a5a34', '#3b2414')
}

/** Todoterreno de campo abierto, 4,6 m: dos filas de asientos en las que cabe el equipo. */
export function fieldJeepSprite(f: number): HTMLCanvasElement {
  const { w, h } = FIELD_PROPS.jeep
  return bake(w, h, (g) => {
    const door = 40
    const axle = h - 16
    // Rueda de repuesto y bidón.
    ooval(g, 6, 48, 4, 13, RUBBER)
    fill(g, 5, 42, 2, 13, '#57534e')
    // Baca con lona enrollada, caja de muestras y barra de luces.
    orect(g, 24, 1, 26, 5, '#8a9a52')
    for (const x of [30, 37, 44]) fill(g, x, 1, 1, 5, '#4d5b1a')
    orect(g, 58, 0, 18, 6, '#c8925a')
    fill(g, 66, 0, 2, 6, '#7c4a22')
    // Interior: asientos, volante y salpicadero.
    seat(g, 32, door)
    seat(g, 70, door)
    ostroke(g, 98, door - 10, 94, door - 16, 1, '#27272a')
    orect(g, 100, door - 9, 6, 10, '#3f3f46')
    // Techo, montantes y parabrisas inclinado.
    for (const x of [16, 55]) orect(g, x, 9, 3, door - 9, '#52525b')
    otri(g, 97, 9, 104, 9, 111, door, '#bfe3f5')
    ostroke(g, 100, 9, 111, door, 2, '#52525b')
    orect(g, 12, 7, 92, 4, '#6b7a3a')
    fill(g, 13, 7, 90, 1, '#a3b364')
    for (let i = 0; i < 3; i++) orect(g, 90 + i * 5, 3, 3, 3, '#fef3c7', '#713f12')
    // Carrocería: caja y capó.
    orect(g, 12, door, 100, 22, '#d8bd84')
    orect(g, 111, door + 2, 44, 20, '#d8bd84')
    otri(g, 111, door + 2, 111, door, 128, door + 2, '#d8bd84')
    fill(g, 13, door + 1, 98, 2, '#f3dfb2')
    fill(g, 112, door + 3, 42, 2, '#f3dfb2')
    fill(g, 13, door + 11, 142, 3, AMBER)
    fill(g, 13, door + 14, 142, 1, AMBER_D)
    fill(g, 13, door + 18, 142, 4, '#b0925a')
    // Puertas: juntas, bisagras, tiradores y emblema.
    for (const x of [54, 92]) fill(g, x, door + 2, 1, 18, '#8a744a')
    for (const x of [46, 84]) orect(g, x, door + 5, 5, 1, '#3f3f46')
    for (const x of [56, 94]) fill(g, x, door + 7, 3, 1, '#6b5a36')
    emblem(g, 72, door + 9)
    // Pala sujeta al costado (1,1 m).
    ostroke(g, 18, door + 7, 40, door + 7, 1, '#8b5a2b')
    orect(g, 40, door + 5, 7, 5, STEEL_L)
    // Capó: rejillas, cierre, esnórquel y retrovisor.
    for (let i = 0; i < 4; i++) fill(g, 122 + i * 4, door + 7, 2, 3, '#8a744a')
    ostroke(g, 115, door + 6, 115, 14, 2, '#2d3340')
    orect(g, 113, 11, 7, 4, '#2d3340')
    orect(g, 107, door - 12, 3, 6, '#3f3f46')
    // Frontal: rejilla, faro, parachoques y cabrestante.
    orect(g, 155, door + 3, 4, 17, '#3f3f46')
    for (let i = 0; i < 4; i++) fill(g, 156, door + 5 + i * 4, 2, 1, '#a1a1aa')
    ooval(g, 153, door + 7, 4, 4, '#fef08a')
    px(g, 152, door + 5, '#ffffff')
    orect(g, 150, door + 21, 12, 5, '#71717a')
    fill(g, 151, door + 21, 10, 1, '#d4d4d8')
    orect(g, 5, door + 21, 12, 4, '#71717a')
    orect(g, 11, door + 5, 2, 5, '#ef4444')
    // Aletas, estribo, bajos y ruedas de 82 cm.
    for (const x of [35, 130]) ooval(g, x, axle - 2, 18, 15, '#a8894f', axle - 2)
    orect(g, 55, door + 23, 55, 3, '#52525b')
    for (const x of [35, 130]) {
      oval(g, x, axle, 16, 15, '#1a1a1f')
      wheel(g, x, axle, 14, f)
    }
    for (const [x, y] of [[16, 19], [57, 20], [90, 19], [104, 20], [148, 17]] as const) fill(g, x, door + y, 2, 1, '#7a5a30')
  })
}

/** Submarino de investigación biplaza, 4,7 m: por la burbuja delantera cabe un buzo con casco. */
export function fieldSubSprite(f: number): HTMLCanvasElement {
  const { w, h } = FIELD_PROPS.sub
  return bake(w, h, (g) => {
    const cy = 38
    // Hélice carenada y timones de cola.
    otri(g, 14, cy - 20, 34, cy - 14, 32, cy - 4, TEAL)
    otri(g, 14, cy + 20, 34, cy + 14, 32, cy + 4, TEAL)
    otri(g, 14, cy - 6, 14, cy + 6, 44, cy, AMBER_D)
    orect(g, 3, cy - 15, 11, 31, STEEL_D)
    fill(g, 4, cy - 14, 2, 29, STEEL)
    if (f === 0) {
      orect(g, 7, cy - 12, 3, 11, STEEL_L)
      orect(g, 7, cy + 2, 3, 11, STEEL_L)
    } else orect(g, 6, cy - 4, 5, 9, STEEL_L)
    ooval(g, 9, cy, 2, 2, AMBER)
    // Torreta con escotilla, sonar, antena y baliza.
    ostroke(g, 66, 10, 66, 1, 1, STEEL)
    px(g, 66, 0, '#ef4444')
    orect(g, 72, 9, 32, 10, AMBER)
    fill(g, 73, 10, 30, 2, AMBER_L)
    orect(g, 77, 5, 22, 3, STEEL)
    fill(g, 78, 5, 20, 1, STEEL_L)
    ostroke(g, 85, 3, 91, 3, 1, STEEL_L)
    // Casco de presión.
    ooval(g, 74, cy, 50, 23, AMBER)
    oval(g, 76, cy - 9, 40, 10, '#fbbf24')
    oval(g, 78, cy - 15, 28, 3, AMBER_L)
    oval(g, 74, cy + 16, 36, 6, AMBER_D)
    // Franja, juntas y remaches.
    fill(g, 28, cy + 4, 92, 6, TEAL)
    fill(g, 28, cy + 9, 92, 1, TEAL_D)
    for (const x of [52, 100]) {
      fill(g, x, cy - 19, 1, 38, AMBER_D)
      for (let y = cy - 16; y < cy + 18; y += 6) px(g, x + 2, y, '#7c2d12')
    }
    // Propulsor lateral orientable.
    ooval(g, 38, cy, 9, 9, STEEL_D)
    ooval(g, 38, cy, 6, 6, '#0f172a')
    if (f === 0) {
      fill(g, 33, cy - 1, 11, 2, STEEL_L)
      fill(g, 37, cy - 5, 2, 11, STEEL_L)
    } else {
      stroke(g, 34, cy - 4, 42, cy + 4, 2, STEEL_L)
      stroke(g, 34, cy + 4, 42, cy - 4, 2, STEEL_L)
    }
    // Ojo de buey de 45 cm y emblema.
    ooval(g, 76, cy - 5, 10, 10, STEEL)
    oval(g, 76, cy - 5, 8, 8, '#164e63')
    oval(g, 75, cy - 7, 6, 5, '#67c5dc')
    fill(g, 71, cy - 10, 4, 2, '#ecfeff')
    for (const [x, y] of [[66, -5], [86, -5], [76, -15], [76, 5]] as const) px(g, x, cy + y, STEEL_L)
    emblem(g, 76, cy + 14)
    // Cabina: burbuja acrílica de 1,5 m con asiento, consola y palanca.
    ooval(g, 128, cy, 27, 27, '#0e4a5c')
    oval(g, 128, cy + 2, 25, 24, '#15667c')
    orect(g, 110, cy - 14, 7, 30, '#334155')
    fill(g, 111, cy - 13, 2, 28, '#64748b')
    orect(g, 112, cy + 12, 20, 6, '#334155')
    fill(g, 113, cy + 12, 18, 1, '#64748b')
    ostroke(g, 134, cy + 14, 137, cy + 4, 1, '#cbd5e1')
    orect(g, 139, cy + 4, 9, 13, '#1e293b')
    fill(g, 140, cy + 6, 6, 3, '#22d3ee')
    px(g, 141, cy + 11, '#4ade80')
    px(g, 144, cy + 11, '#f87171')
    g.globalAlpha = 0.22
    oval(g, 128, cy, 27, 27, '#a5f3fc')
    g.globalAlpha = 1
    // Reflejos de la burbuja.
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.18 + i * 0.045)
      fill(g, 128 + Math.cos(a) * 21, cy + Math.sin(a) * 21, 3, 2, '#ecfeff')
    }
    fill(g, 143, cy - 15, 3, 2, '#cffafe')
    fill(g, 147, cy - 10, 2, 3, '#cffafe')
    // Aro de acero que une la burbuja al casco.
    ostroke(g, 105, cy - 19, 101, cy, 3, STEEL_L)
    ostroke(g, 101, cy, 105, cy + 19, 3, STEEL_L)
    for (const y of [-14, -5, 5, 14]) px(g, 103 - (Math.abs(y) < 8 ? 1 : 0), cy + y, STEEL_D)
    // Focos sobre la burbuja.
    ostroke(g, 104, 17, 116, 10, 2, STEEL)
    orect(g, 114, 6, 9, 7, STEEL_D)
    orect(g, 122, 6, 3, 7, '#fef9c3')
    // Lastre, patines, cesta de muestras y brazo articulado.
    for (const x of [48, 100]) orect(g, x, cy + 27, 4, 11, STEEL)
    orect(g, 34, cy + 24, 80, 9, STEEL_D)
    fill(g, 35, cy + 25, 78, 2, STEEL)
    for (const x of [54, 74, 94]) fill(g, x, cy + 25, 1, 7, '#1e293b')
    orect(g, 32, cy + 38, 90, 3, STEEL)
    fill(g, 33, cy + 38, 88, 1, STEEL_L)
    orect(g, 116, cy + 29, 18, 8, '#8b9bb0')
    for (let x = 119; x < 134; x += 4) fill(g, x, cy + 30, 1, 6, STEEL_D)
    ostroke(g, 120, cy + 27, 142, cy + 31, 3, AMBER)
    ooval(g, 142, cy + 31, 2, 2, STEEL)
    ostroke(g, 144, cy + 31, 156, cy + 25, 2, AMBER)
    ostroke(g, 157, cy + 24, 163, cy + 21, 1, STEEL_L)
    ostroke(g, 157, cy + 26, 163, cy + 28, 1, STEEL_L)
  })
}

/** Camión de suministros del convoy, 6 m: cabina de altura de persona y caja con toldo. */
export function supplyTruckSprite(f: number): HTMLCanvasElement {
  const { w, h } = FIELD_PROPS.truck
  return bake(w, h, (g) => {
    const axle = h - 18
    const bed = 60
    // Toldo sobre arcos, con costuras y ventana de lona.
    orect(g, 6, 8, 126, bed - 8, '#6f8038')
    orect(g, 10, 4, 118, 5, '#8a9a52')
    fill(g, 7, 9, 124, 3, '#a3b364')
    for (let x = 30; x < 130; x += 25) {
      fill(g, x, 9, 2, bed - 9, '#4d5b1a')
      fill(g, x + 2, 10, 1, bed - 10, '#8a9a52')
    }
    fill(g, 7, bed - 8, 124, 8, '#566527')
    for (let x = 12; x < 130; x += 9) fill(g, x, bed - 9, 1, 5, '#e7d8a8')
    // Distintivo de suministros: círculo claro con caja ámbar.
    ooval(g, 69, 31, 14, 14, '#f5efe0')
    orect(g, 62, 26, 14, 11, AMBER, '#7c2d12')
    fill(g, 68, 26, 2, 11, '#7c2d12')
    // Caja de carga y bidones.
    orect(g, 4, bed, 130, 8, '#7c5a34')
    fill(g, 5, bed + 1, 128, 1, '#a9804f')
    for (let x = 24; x < 130; x += 22) fill(g, x, bed + 1, 1, 6, '#4a3420')
    // Cabina: puerta de altura real, ventana por la que cabe una cabeza.
    orect(g, 138, 20, 44, 48, '#7f9142')
    fill(g, 139, 21, 42, 2, '#b3c46c')
    orect(g, 145, 26, 25, 25, '#7dc4dc')
    otri(g, 146, 27, 164, 27, 146, 46, '#c9ecf7')
    orect(g, 150, 42, 6, 9, '#8a5a34', '#3b2414')
    ostroke(g, 164, 50, 167, 43, 1, '#27272a')
    otri(g, 174, 24, 182, 24, 182, 50, '#a5dcee')
    fill(g, 142, 24, 1, 43, '#4d5b1a')
    fill(g, 172, 24, 1, 43, '#4d5b1a')
    orect(g, 162, 56, 6, 1, '#27272a')
    emblem(g, 153, 60)
    orect(g, 140, 16, 26, 3, '#52525b')
    for (let i = 0; i < 3; i++) orect(g, 170 + i * 4, 16, 2, 3, AMBER, '#7c2d12')
    // Morro, rejilla, faro y parachoques.
    orect(g, 183, 46, 22, 22, '#7f9142')
    fill(g, 184, 47, 20, 2, '#b3c46c')
    for (let i = 0; i < 4; i++) fill(g, 187 + i * 4, 52, 2, 4, '#4d5b1a')
    orect(g, 204, 48, 4, 18, '#3f3f46')
    ooval(g, 201, 61, 4, 4, '#fef08a')
    orect(g, 198, 70, 13, 6, '#71717a')
    fill(g, 199, 70, 11, 1, '#d4d4d8')
    orect(g, 178, 30, 3, 9, '#3f3f46')
    // Chasis, depósito y tres ejes con ruedas de 95 cm.
    orect(g, 6, bed + 9, 196, 5, '#3f3f46')
    orect(g, 92, bed + 11, 34, 12, STEEL)
    fill(g, 93, bed + 12, 32, 2, STEEL_L)
    for (const x of [30, 66, 176]) {
      oval(g, x, axle, 19, 17, '#1a1a1f')
      wheel(g, x, axle, 16, f)
    }
  })
}

/** Dron de reconocimiento de 68 cm, con cámara colgante. `lost` cambia los colores al del dron perdido. */
export function droneSprite(f: number, lost: boolean): HTMLCanvasElement {
  const { w, h } = FIELD_PROPS.drone
  const c = createCanvas(w, h)
  const g = ctx2d(c)
  const body = lost ? '#94a3b8' : STEEL_D
  ostroke(g, 3, 4, 9, 6, 1, body)
  ostroke(g, w - 4, 4, w - 10, 6, 1, body)
  orect(g, 8, 4, 8, 4, body)
  fill(g, 9, 4, 6, 1, lost ? '#e2e8f0' : STEEL)
  ooval(g, 12, 10, 1, 1, '#0f172a')
  px(g, 12, 10, '#38bdf8')
  const [a, b] = f === 0 ? ['#e5e7eb', '#94a3b8'] : ['#94a3b8', '#e5e7eb']
  fill(g, 0, 2, 7, 1, a)
  fill(g, w - 7, 2, 7, 1, b)
  px(g, 3, 3, OUTLINE)
  px(g, w - 4, 3, OUTLINE)
  px(g, 8, 5, lost ? '#fbbf24' : '#f87171')
  px(g, 15, 5, lost ? '#fbbf24' : '#4ade80')
  return c
}
