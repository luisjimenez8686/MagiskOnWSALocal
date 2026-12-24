import type { GrantFrame } from '../game/endgame/Grants'
import { boxer, GH, GW, onFrame, PHOTO_SCENE, ring, type Box, type FramePaint } from './photoKit'

/** (L4·73) Marcos exclusivos de las Subvenciones Científicas. */
const noise = (x: number, y: number): number => {
  const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453
  return s - Math.floor(s)
}

/** Disco macizo de radio `r`. */
function disc(b: Box, x: number, y: number, r: number, c: string): void {
  for (let j = -Math.ceil(r); j <= r; j++) {
    const w = Math.floor(Math.sqrt(Math.max(0, r * r - j * j)))
    b(x - w, y + j, w * 2 + 1, 1, c)
  }
}

/** Coral ramificado que crece hacia arriba desde (x, y). */
function coral(b: Box, x: number, y: number, len: number, lean: number, c: string, lit: string): void {
  let px = x
  for (let i = 0; i < len; i++) {
    px += lean
    const w = i < len * 0.5 ? 2 : 1
    b(Math.round(px), y - i, w, 1, c)
    b(Math.round(px), y - i, 1, 1, i % 3 === 0 ? lit : c)
    if (i > 3 && i % 5 === 0) {
      const side = i % 10 === 0 ? 1 : -1
      for (let k = 1; k < 5; k++) b(Math.round(px) + side * k, y - i - Math.floor(k * 0.9), 1, 1, k > 3 ? lit : c)
    }
  }
  b(Math.round(px), y - len, 2, 1, lit)
}

/** Espiral de dientes del Helicoprion: gira hacia dentro y cada diente apunta hacia fuera. */
function whorl(b: Box, cx: number, cy: number, r0: number, turns: number, flip: 1 | -1): void {
  const steps = Math.round(turns * 260)
  const at = (i: number): [number, number, number] => {
    const a = (i / 260) * Math.PI * 2
    return [r0 * Math.exp(-a * 0.115), a, i]
  }
  // Raíz en espiral.
  for (let i = 0; i <= steps; i++) {
    const [r, a] = at(i)
    const x = cx + flip * Math.cos(a) * r
    const y = cy + Math.sin(a) * r
    b(Math.round(x), Math.round(y), 2, 2, '#8d7450')
    b(Math.round(x), Math.round(y), 1, 1, '#c9ab7c')
  }
  // Dientes triangulares.
  for (let i = 0; i <= steps; i += Math.max(7, Math.round(15 - i / 60))) {
    const [r, a] = at(i)
    const h = Math.max(2, r * 0.34)
    for (let k = 1; k <= h; k++) {
      const half = Math.max(0, (1 - k / h) * r * 0.1)
      for (let s = -half; s <= half; s++) {
        const aa = a + s / r
        b(Math.round(cx + flip * Math.cos(aa) * (r + k)), Math.round(cy + Math.sin(aa) * (r + k)), 1, 1, k > h * 0.65 ? '#fffaf0' : s < 0 ? '#f0e2c4' : '#cdb48a')
      }
    }
  }
}

/** Pterosaurio planeando: dos alas en ángulo y cabeza con cresta. */
function glider(b: Box, x: number, y: number, s: number, c: string, lit: string): void {
  for (let k = 0; k <= 9 * s; k++) {
    const u = k / (9 * s)
    const dy = u < 0.45 ? -u * 6 * s : (-2.7 + (u - 0.45) * 5) * s
    const h = Math.max(1, Math.round((1 - u) * 2.4 * s))
    for (const side of [1, -1] as const) {
      b(Math.round(x + side * k), Math.round(y + dy), 1, h, c)
      b(Math.round(x + side * k), Math.round(y + dy), 1, 1, lit)
    }
  }
  b(x - 1, y, 3, Math.round(3 * s), c)
  b(x + 1, y - Math.round(2 * s), Math.round(4 * s), 1, c)
  b(x - Math.round(2 * s), y - Math.round(3 * s), Math.round(3 * s), 1, lit)
}

function cloud(b: Box, x: number, y: number, s: number): void {
  for (const [dx, dy, r] of [[0, 0, 5], [7, -3, 6], [15, -1, 5], [21, 1, 3.5]] as const) disc(b, Math.round(x + dx * s), Math.round(y + dy * s) + 1, r * s, '#b9d2ee')
  for (const [dx, dy, r] of [[0, 0, 5], [7, -3, 6], [15, -1, 5], [21, 1, 3.5]] as const) disc(b, Math.round(x + dx * s), Math.round(y + dy * s) - 1, r * s - 0.6, '#ffffff')
}

/** Rosa de los vientos de 16 puntas. */
function rose(b: Box, x: number, y: number, r: number): void {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
    const d = Math.hypot(i, j)
    if (d > r) continue
    const a = Math.atan2(j, i)
    const star = (n: number, k: number, turn: number): number => {
      const step = (Math.PI * 2) / n
      const off = Math.abs(((a - turn + step * 100.5) % step) - step / 2)
      return r * k * (1 - off * (n / 5.2))
    }
    if (d > r - 1.2) b(x + i, y + j, 1, 1, '#7a4a24')
    else if (d < star(4, 0.95, 0)) b(x + i, y + j, 1, 1, (Math.floor((a + Math.PI) / (Math.PI / 4)) & 1) === 0 ? '#b8382c' : '#f0c060')
    else if (d < star(4, 0.7, Math.PI / 4)) b(x + i, y + j, 1, 1, (Math.floor((a + Math.PI) / (Math.PI / 4)) & 1) === 0 ? '#2a5a78' : '#8cc0d0')
  }
  b(x, y, 1, 1, '#3a2414')
}

export const GRANT_FRAMES: Readonly<Record<GrantFrame, FramePaint>> = {
  // Arrecife: agua con rayos de luz, corales y abanicos en las esquinas, burbujas y un pez.
  reef: { base: '#0e5a78', text: '#e8fff8', sub: '#a8e8e4', draw: (ctx, stamped) => {
    const b = boxer(ctx)
    const sea = ['#2a9ab4', '#1c86a4', '#167394', '#116283', '#0d5170', '#0a425e']
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x += 2) {
      if (!onFrame(x, y)) continue
      const band = (y / GH) * 5.4 + (noise(x >> 1, y) - 0.5) * 0.7 - (Math.sin(x * 0.045 + y * 0.03) > 0.72 ? 0.9 : 0)
      b(x, y, 2, 1, sea[Math.max(0, Math.min(5, Math.floor(band)))] ?? '#0e5a78')
    }
    // Fondo de arena ondulada.
    for (let x = 0; x < GW; x++) {
      const top = GH - 4 - Math.round(Math.sin(x * 0.07) * 1.6)
      b(x, top, 1, GH - top, '#c8a870')
      b(x, top, 1, 1, '#f0dca4')
    }
    ring(b, 0, 1, '#062a40')
    ring(b, 1, 1, '#7ce8dc')
    for (const [x, len, lean, c, lit] of [
      [6, 24, 0.12, '#e0486a', '#ffa0b0'], [14, 15, 0.3, '#f08a3c', '#ffd08a'], [24, 18, -0.1, '#e0486a', '#ffa0b0'], [33, 11, 0.2, '#c060d0', '#f0b0f4'],
      [292, 26, -0.14, '#f08a3c', '#ffd08a'], [283, 16, -0.28, '#c060d0', '#f0b0f4'], [272, 19, 0.1, '#e0486a', '#ffa0b0'], [262, 11, -0.2, '#f0c040', '#fff0a8'],
    ] as const) if (!stamped || x < 240) coral(b, x, GH - 3, len, lean, c, lit)
    // Esponjas de tubo y un erizo.
    for (const [x, h] of [[42, 9], [46, 12], [50, 7], [250, 8], [246, 11]] as const) {
      if (stamped && x > 240) continue
      b(x, GH - 3 - h, 3, h, '#e8b83c')
      b(x, GH - 3 - h, 1, h, '#ffe48a')
      b(x, GH - 3 - h, 3, 1, '#7a5210')
    }
    for (let i = 0; i < 30; i++) {
      const x = (i * 67) % GW
      const y = i % 2 === 0 ? (i * 7) % 7 : 131 + ((i * 11) % 20)
      if (x > 56 && x < 244 && y > 137) continue
      b(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1, '#d4fbff')
    }
  }, over: (ctx) => {
    // Ramas y hojas de kelp que se cuelan por delante de la foto.
    const b = boxer(ctx)
    for (const [x0, h, dir] of [[8, 62, 1], [291, 74, -1], [5, 44, 1], [295, 50, -1]] as const) {
      for (let i = 0; i < h; i++) {
        const x = Math.round(x0 + Math.sin(i * 0.13) * 2.4)
        b(x, 134 - i, 1, 1, '#2f7a3a')
        if (i % 6 === 3) for (let k = 1; k < 6; k++) b(x + dir * k * (i % 12 === 3 ? 1 : -1), 134 - i - Math.floor(k / 2), 1, 2, k > 3 ? '#8ccc4c' : '#4f9e40')
      }
    }
  } },
  // Espiral de Helicoprion: caliza gris con dos espirales de dientes y la talla a medio limpiar.
  whorl: { base: '#4a4652', text: '#fff4dc', sub: '#d8ccb4', ink: '#f0c878', draw: (ctx) => {
    const b = boxer(ctx)
    const stone = ['#403c4a', '#4a4654', '#55505e', '#605a68']
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (!onFrame(x, y)) continue
      const v = noise(Math.floor(x / 5), Math.floor(y / 3)) * 1.6 + noise(x, y) * 1.1 + Math.sin(y * 0.35 + x * 0.02) * 0.6
      b(x, y, 1, 1, stone[Math.max(0, Math.min(3, Math.floor(v + 0.4)))] ?? '#4a4652')
    }
    // Grietas con calcita.
    for (const [x0, y0, dx] of [[60, 133, 1], [214, 134, 1], [120, 1, 1], [200, 2, 1]] as const) {
      let y = y0
      for (let i = 0; i < 34; i++) {
        y += noise(i, x0) > 0.6 ? 1 : noise(i, x0) < 0.25 ? -1 : 0
        if (onFrame(x0 + dx * i, y)) b(x0 + dx * i, y, 1, 1, i % 4 === 0 ? '#e8dcc4' : '#8a8494')
      }
    }
    ring(b, 0, 1, '#1c1a24')
    ring(b, 1, 1, '#d8b878')
    // Placa rebajada tras el título.
    b(54, 137, 192, 21, '#26242e')
    b(54, 137, 192, 1, '#141219')
    b(54, 157, 192, 1, '#706a7c')
  }, over: (ctx, stamped) => {
    const b = boxer(ctx)
    // Halo de roca limpia bajo cada espiral, y la espiral tallada.
    for (const [x, flip] of [[25, 1], [274, -1]] as const) {
      if (stamped && x > 240) continue
      disc(b, x, 137, 21.5, '#2a2732')
      disc(b, x, 136, 20.5, '#7c7484')
      whorl(b, x, 137, 13.5, 2.6, flip)
    }
  } },
  // Sobre las nubes: cielo alto con sol, pterosaurios y mar de nubes.
  altitude: { base: '#4a90d8', text: '#14386a', sub: '#2c5488', ink: '#c04a28', draw: (ctx) => {
    const b = boxer(ctx)
    const sky = ['#2a62b4', '#3a78c8', '#4c90da', '#66a8e6', '#88c0f0', '#acd6f6']
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x += 2) {
      if (!onFrame(x, y)) continue
      b(x, y, 2, 1, sky[Math.max(0, Math.min(5, Math.floor((y / GH) * 5.6 + (noise(x >> 1, y) - 0.5) * 0.5)))] ?? '#4a90d8')
    }
    ring(b, 0, 1, '#1c3c70')
    ring(b, 1, 1, '#ffffff')
    // Mar de nubes bajo la escena.
    for (let x = -10; x < GW + 10; x += 13) cloud(b, x, 143 + Math.round(Math.sin(x * 0.11) * 3), 0.8)
    for (let x = -16; x < GW + 10; x += 17) cloud(b, x, 153 + Math.round(Math.sin(x * 0.17 + 2) * 2), 1)
    b(0, 150, GW, 10, '#ffffff')
    b(48, 139, 204, 18, '#ffffff')
    for (let i = 0; i < 40; i++) b((i * 47) % GW, 152 + ((i * 5) % 7), 5, 1, '#dcebfa')
  }, over: (ctx, stamped) => {
    const b = boxer(ctx)
    // Sol en la esquina, dos planeadores y nubes que muerden la foto.
    disc(b, 286, 13, 12, '#ffd34a')
    disc(b, 286, 13, 10, '#ffe88a')
    disc(b, 284, 11, 5, '#fffbe0')
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      for (let r = 14; r < 18; r++) b(Math.round(286 + Math.cos(a) * r), Math.round(13 + Math.sin(a) * r), 1, 1, '#ffe88a')
    }
    cloud(b, -4, 128, 1.1)
    cloud(b, 270, 127, 1.2)
    glider(b, 26, 124, 1.7, '#7a3c2a', '#e0885c')
    if (stamped) glider(b, 240, 22, 1.1, '#2e4a7a', '#7ca4d8')
    else glider(b, 268, 142, 1.1, '#2e4a7a', '#7ca4d8')
  } },
  // Observatorio: noche con constelaciones de dinosaurio, latón y anteojo.
  observatory: { base: '#101a40', text: '#ffe6a8', sub: '#b4c4f0', draw: (ctx) => {
    const b = boxer(ctx)
    const night = ['#0a1030', '#0e1638', '#141e48', '#1c2a5a']
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x += 2) {
      if (!onFrame(x, y)) continue
      const milky = Math.max(0, 1 - Math.abs(y - 142 - (x - 150) * 0.06) / 16) * 1.4
      b(x, y, 2, 1, night[Math.max(0, Math.min(3, Math.floor(noise(x >> 1, y) * 0.9 + milky)))] ?? '#101a40')
    }
    for (let i = 0; i < 150; i++) {
      const x = Math.floor(noise(i, 3) * GW)
      const y = Math.floor(noise(i, 9) * GH)
      if (onFrame(x, y) && !(x > 52 && x < 248 && y > 136)) b(x, y, 1, 1, i % 5 === 0 ? '#ffffff' : i % 3 === 0 ? '#ffe6a8' : '#8ca4e0')
    }
    // Filete de latón graduado.
    ring(b, 0, 1, '#2a1a08')
    ring(b, 1, 2, '#c08a2c')
    ring(b, 3, 1, '#ffe08a')
    const s = PHOTO_SCENE
    for (let x = s.x; x < s.x + s.w; x += 5) for (const y of [s.y - 3, s.y + s.h + 1]) b(x, y, 1, x % 25 === 10 ? 2 : 1, '#5a3a10')
    // Constelación del Saurópodo, a la izquierda.
    const stars = [[8, 152], [16, 146], [24, 144], [31, 146], [38, 139], [43, 137], [17, 155], [30, 155]] as const
    const line = (i: number, j: number): void => {
      const p = stars[i]
      const q = stars[j]
      if (!p || !q) return
      const n = Math.max(Math.abs(q[0] - p[0]), Math.abs(q[1] - p[1]))
      for (let k = 0; k <= n; k += 2) b(Math.round(p[0] + ((q[0] - p[0]) * k) / n), Math.round(p[1] + ((q[1] - p[1]) * k) / n), 1, 1, '#6c84cc')
    }
    for (const [i, j] of [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [1, 6], [3, 7]] as const) line(i, j)
    for (const [x, y] of stars) {
      b(x - 1, y, 3, 1, '#ffffff')
      b(x, y - 1, 1, 3, '#ffffff')
    }
  }, over: (ctx, stamped) => {
    if (stamped) return
    const b = boxer(ctx)
    // Anteojo de latón sobre su trípode, apuntando a la foto.
    for (let k = 0; k < 13; k++) {
      b(276 - Math.round(k * 0.5), 146 + k, 1, 1, '#8a5a24')
      b(277, 146 + k, 1, 1, '#a8743a')
      b(278 + Math.round(k * 0.5), 146 + k, 1, 1, '#6a4218')
    }
    for (let k = 0; k < 34; k++) {
      const x = 292 - k
      const y = 152 - Math.round(k * 0.62)
      const w = k > 26 ? 7 : k > 12 ? 5 : 4
      const c = k === 27 || k === 12 || k === 33 ? '#ffe9a0' : '#c8902e'
      b(x, y - Math.floor(w / 2), 1, w, c)
      b(x, y - Math.floor(w / 2), 1, 1, '#ffe9a0')
      b(x, y + Math.ceil(w / 2) - 1, 1, 1, '#6a4210')
    }
    b(258, 128, 1, 6, '#bfe8ff')
  } },
  // Carta de navegación: pergamino con rumbos, islas, ruta de puntos y rosa de los vientos.
  voyage: { base: '#e6cf9c', text: '#4a2a14', sub: '#7a5430', ink: '#a03020', draw: (ctx, stamped) => {
    const b = boxer(ctx)
    const paper = ['#cfb27c', '#dcc28c', '#e6cf9c', '#eed9ac']
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      if (!onFrame(x, y)) continue
      const edge = Math.min(x, y, GW - 1 - x, GH - 1 - y)
      const v = 2.3 + noise(Math.floor(x / 4), Math.floor(y / 4)) * 1.1 + noise(x, y) * 0.5 - (edge < 2 ? 1.6 : edge < 4 ? 0.7 : 0)
      b(x, y, 1, 1, paper[Math.max(0, Math.min(3, Math.floor(v)))] ?? '#e6cf9c')
    }
    // Rumbos que parten de la rosa.
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2
      for (let r = 16; r < 300; r++) {
        const x = Math.round(24 + Math.cos(a) * r)
        const y = Math.round(143 + Math.sin(a) * r)
        if (x < 0 || y < 0 || x >= GW || y >= GH) break
        if (onFrame(x, y) && !(x > 52 && x < 248 && y > 137)) b(x, y, 1, 1, '#c8a870')
      }
    }
    // Orla de carta: tramos blancos y negros.
    ring(b, 0, 1, '#4a2a14')
    const s = PHOTO_SCENE
    for (let x = s.x - 3; x < s.x + s.w + 3; x++) {
      const c = Math.floor((x + 3) / 8) % 2 === 0 ? '#4a2a14' : '#fff4d4'
      b(x, s.y - 3, 1, 2, c)
      b(x, s.y + s.h + 1, 1, 2, c)
    }
    for (let y = s.y - 1; y < s.y + s.h + 1; y++) {
      const c = Math.floor((y + 3) / 8) % 2 === 0 ? '#4a2a14' : '#fff4d4'
      b(s.x - 3, y, 2, 1, c)
      b(s.x + s.w + 1, y, 2, 1, c)
    }
    ring(b, 3, 1, '#4a2a14')
    if (stamped) return
    // Archipiélago y la ruta hasta la cruz.
    for (const [x, y, w, h] of [[262, 143, 9, 5], [280, 151, 11, 5], [288, 140, 6, 3]] as const) {
      for (let j = -h; j <= h; j++) {
        const half = Math.round(w * Math.sqrt(Math.max(0, 1 - (j / h) ** 2)) * (0.85 + noise(j, x) * 0.25))
        b(x - half - 1, y + j, half * 2 + 3, 1, '#7a5430')
        b(x - half, y + j, half * 2 + 1, 1, j < 0 ? '#a8bc6c' : '#8aa254')
      }
      b(x - 2, y - 2, 4, 2, '#d8c48c')
    }
    for (const [x, y] of [[250, 154], [255, 152], [259, 150], [264, 149], [269, 150], [273, 151]] as const) b(x, y, 3, 1, '#b8382c')
    for (let k = -3; k <= 3; k++) {
      b(280 + k, 151 + k, 2, 1, '#b8382c')
      b(280 + k, 151 - k, 2, 1, '#b8382c')
    }
  }, over: (ctx) => {
    const b = boxer(ctx)
    disc(b, 24, 142, 16, '#7a4a24')
    disc(b, 24, 142, 15, '#f4e4b8')
    rose(b, 24, 142, 14)
    // Punta del norte.
    b(23, 124, 3, 1, '#b8382c')
    b(24, 122, 1, 3, '#b8382c')
  } },
}
