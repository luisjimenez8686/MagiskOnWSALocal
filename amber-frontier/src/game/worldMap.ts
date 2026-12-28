/**
 * Mapamundi de la Enciclopedia: los países donde se han hallado fósiles de las 108 especies. Cuadrícula equirrectangular
 * de 81° N a 78° S, calculada a partir de Natural Earth (dominio público). Cada fila va comprimida como «repeticiones +
 * signo»: `.` mar, `#` tierra y una letra por cada país de la lista.
 */
export const MAP_W = 300
export const MAP_H = 118

const COUNTRIES = 'US MN CN CA DE AR GB PT AU RU BE MA FR ES NE BR ZA EG TZ NL AQ DZ MX IL PL MG RO IN TN'.split(' ')
const FIRST = 65

const ROWS =
  '70.22D3.42#29.4#19.J6.3J27.6J68./63.3D5.16D5.41#26.10#61.3J.3J63./57.D11.2D6.8D6.43#28.3#3.2#66.J63./49.7D2.2D4.5D.2D.3D6.2D8.41#68.6J22.2J2.11J56./' +
  '55.4D.D9.2D.11D18.32#63.4J21.22J21.5J3.J26./46.8D7.2D3.3D.4D2.2D2.6D17.29#63.3J19.24J.7J4.2J12.J32./' +
  '46.4D.12D2.4D.2D3.3D.9D15.29#61.3J11.4J.J.44J8.8J26./16.2J3AJA3J17.J7.5J8DJ4.J3DJ.J15D2J12.J#J18#6J10.J26.J#J2#2J20.2J.J5.6J.72J16./' +
  '14.18A2D4.12D3.12D3.2D.3D5.3D2.D.8D11.#.23#35.10#2J23.4J2.85J.6J2./12.20A2D4.12D3.12D3.2D.3D5.3D2.D.8D11.#.23#35.10#2J23.4J2.85J.6J2./' +
  '15.17A45D.4D7.7D11.9#16.5#21.17#124J./11.21A45D.4D7.7D11.9#16.5#21.10#.6#124J./16.16A45D.4D7.7D11.9#16.5#21.10#.6#124J./' +
  '13.19A41D7.D4.D5.4D13.7#41.10#2.8#124J/12.20A40D13.5D19.6#39.10#4.7#106J2.2J.9J5./13.10A.2A4.4A37D14.7D20.2#40.12#3.2#3.105J5.5J2.J8./' +
  '15.A.5A13.3A34D13.8D2.3D57.3#.6#5.3#95J15.3J14./18.2A.A15.3A33D13.13D46.3G10.#.4#.#2.#.3#94J14.5J14./16.2A21.2A36D9.13D46.3G9.2#.3#5.6#91J15.6J14./' +
  '41.40D3.17D42.#G.3G8.2E5.3YJ8#30J3#54J17.5J15./39.D2.40D2.19D39.3#2.3G5.T6E8Y6#25J14#36J2C16J11.3J17./' +
  '43.40D.19D39.2#2.5G2.2T7E8Y8#23J15#34J5C14J11.2J18./43.58D.D43.3G2.2M2K6E2#7Y10#11J5#J2#J20#6JB5J3B15J6C11J.2J30./' +
  '45.49D7.4D44.7M5E5#Y#Y14#6J33#J18B2J4B11C9J.2J30./46.31A19D5.5D40.10M5E8#a2#a10#6J32#4C22BCB10C2JC4J2.J31./' +
  '47.32A13D2A2D3.D48.8M12#5a7#2.9J#2.25#7C22B14C3J3.J31./47.34A10D3A5D50.7M12#6a#3.2J.9J3.26#7C19B16C3J4.#31./' +
  '46.35A5D6A3.D53.7M#.3#2.6#3a#a8.7J3.25#12C14B16C4J5.3#29./46.35A3D7A51.9N2M4.M.3#3.8#11.4#2J3.24#17C8B16C#8.3#30./' +
  '46.44A53.H8N5.#3.3#2.8#2.5#3.7#4.20#40C3#9.#32./47.41A54.2H6N7.#5.#2.3#3.20#2.18#38C.3C3#9.2#32./47.40A55.2H6N13.#4.2#2.19#4.17#36C6.3#9.2#32./' +
  '48.39A56.H5N8.c3.2#5.#4.19#3.17#40C3.3#6.4#32./49.38A58.L4.7V2c21.34#36C5.3#5.4#33./50.36A58.5L8V2c21.32#3b35C9.5#36./' +
  '52.32A59.6L8V3c19.33#4b35C7.3#39./53.3W27A59.5L11Vc4#4.4#8.X32#4b35C8.#40./53.2W.6W20A60.4L12V13#8R33#5b35C48./' +
  '54.W.10W5A3.A6.2A58.2L15V13#8R11#2.19#6b3#9Cb22C48./55.W2.9W2A12.2A56.4L15V13#7R.12#2.15#11b4#b2#C4b#19C49./' +
  '56.W2.9WA13.A55.2L4#14V13#8R.12#5.11#16b#4b3#18C50./57.W2.9W69.2L6#12V13#8R2.12#3.#9.3#15b3#2b2#18C2.#48./' +
  '58.W2.8W68.2L9#12V11#9R2.17#7.#17b2#2b4#16C2.#49./62.7W11.5#51.2L11#9V5O8#9R2.18#8.16b9#2C4#7C4.#49./62.7W6.3W7.2#49.15#5V7O18#2.16#9.15b4.12#2.C58./' +
  '20.A41.8W4.3W12.3#44.16#3V8O18#3.14#13.10b7.10#3.C58./64.7W.5W8.#3.4#44.17#9O19#2.13#14.9b8.10#3.C8.2#48./66.8W2#60.18#9O20#2.10#16.8b10.10#11.2#48./' +
  '72.2W6#56.17#9O21#3.8#17.6b14.10#9.2#48./73.8#55.14#11O24#.5#21.5b15.9#10.#48./77.3#56.15#2O4#O30#24.5b15.#.7#9.#49./' +
  '78.2#9.#.#45.49#6.#20.4b15.#3.5#12.2#45./79.2#6.8#.2#40.55#20.3b16.#4.2#13.#47./80.5#.14#39.53#22.b2.#14.#21.#45./82.#2.16#38.53#24.2#15.#18.3#45./' +
  '85.18#38.11#2.37#26.#15.2#12.#6.#45./86.13#P7#35.3#3.#6.35#40.2#2.2#9.4#51./85.11#4P7#P50.31#42.2#.2#8.4#52./84.13#3P3#5P50.30#44.5#6.5#52./' +
  '83.9#16P50.29#45.5#4.8#.#.2#2.#43./83.9#18P47.28#48.4#4.7#11.2#39./83.9#21P45.18#4S4#50.3#5.5#2.3#8.2#2.2#34./' +
  '83.9#25P42.16#6S2#52.4#4.4#2.#.#3.#2.#.9#31./82.8#29P41.15#7S#53.2#14.#10.8#5.#23./82.7#32P39.15#7S83.8#2.#24./83.6#32P40.14#8S55.6#21.8#27./' +
  '84.5#32P40.15#7S64.#6.#12.3#2.2#26./85.5#4P#25P41.17#5S70.#19.2#25./85.11#23P42.18#3S2#84.I31./86.11#21P43.23#75.5I4.2I30./' +
  '86.14#17P43.24#6.2Z63.I2.5I5.2I30./87.13#18P42.24#5.3Z62.10I4.3I29./89.12#17P42.23#4.5Z61.12I2.5I27.#/91.11#15P43.21#6.4Z61.20I26.#./' +
  '91.11#15P43.20#7.4Z60.22I27./92.10#14P45.18#8.4Z56.27I13.#12./91.6#F4#14P46.18#6.4Z55.30I13.#11./91.3#5F5#9P49.11#3Q4#6.4Z55.31I24./' +
  '91.2#8F4#6P51.10#5Q2#8.2Z56.32I23./91.2#9F2#F5P52.7#7Q#68.33I22./91.2#12F5P53.4#10Q68.33I22./90.2#11F6P55.Q#7Q#3Q68.33I22./' +
  '90.2#10F6P56.9Q#2Q70.32I22./90.#11F3#2P58.10Q71.32I22./90.2#10F3#P59.9Q72.8I8.15I23./90.2#10F3#61.3Q77.4I13.I.11I24./89.2#11F162.I.9I25./' +
  '89.2#12F163.9I20.#4./89.2#11F165.6I23.3#./89.#8F197.3#2./88.2#8F173.I.I19.2#.#3./89.#7F174.3I19.2#5./89.#6F195.3#6./88.2#5F194.4#7./87.3#4F195.3#8./' +
  '88.2#5F205./87.2#5F206./87.2#4F207./88.2#3F207./88.3#.#207./90.3#2F205./300./300./300./300./300./300./100.3U197./96.3U201./' +
  '95.2U95.5U29.U.12U2.4U8.2U2.7U35./94.U92.21U9.55U28./90.2U2.4U79.2U4.25U6.68U18./91.8U53.U2.4U.6U.6U.33U3.78U12./67.3U18.5U.5U41.66U2.84U8./' +
  '64.15U4.U3.2U.10U37.153U10./45.4U.6U.U8.33U36.151U14./28.67U33.158U14./18.4U2.U.61U35.164U14.'

export interface MapRun {
  x: number
  y: number
  w: number
  /** Código ISO del país, o `null` si es otra tierra. */
  at: string | null
}

const land: MapRun[] = []

/** Tramos horizontales de tierra (se leen una sola vez). */
export function mapRuns(): readonly MapRun[] {
  if (land.length > 0) return land
  ROWS.split('/').forEach((row, y) => {
    let x = 0
    for (const [, n, ch] of row.matchAll(/(\d*)([.#A-Za-z])/g)) {
      const w = n ? Number(n) : 1
      if (ch !== undefined && ch !== '.') land.push({ x, y, w, at: ch === '#' ? null : (COUNTRIES[ch.charCodeAt(0) - (ch >= 'a' ? 97 - 26 : FIRST)] ?? null) })
      x += w
    }
  })
  return land
}

/** (L5·56) Continentes de las Medallas; Oceanía y la Antártida van juntas, que antes fueron la misma tierra. */
export const CONTINENT_IDS = ['america', 'europe', 'asia', 'africa', 'oceania'] as const
export type ContinentId = (typeof CONTINENT_IDS)[number]
const BY_CODE: Readonly<Record<ContinentId, string>> = {
  america: 'US CA MX AR BR', europe: 'DE GB PT BE FR ES NL PL RO RU', asia: 'MN CN IL IN', africa: 'MA NE ZA EG TZ DZ MG TN', oceania: 'AU AQ',
}
const continentByCode = new Map<string, ContinentId>(CONTINENT_IDS.flatMap((c) => BY_CODE[c].split(' ').map((code) => [code, c] as const)))

/** Continente de un país de la lista. Los yacimientos rusos del catálogo están casi todos en la parte europea. */
export const continentOf = (code: string): ContinentId | null => continentByCode.get(code) ?? null

/** Continente de una casilla de tierra, tenga o no país en la lista. */
export function continentAt(x: number, y: number, at: string | null): ContinentId {
  const lon = (x * 360) / MAP_W - 180
  const lat = 81 - (y * 159) / MAP_H
  if (at === 'RU') return lon >= 0 && lon < 60 ? 'europe' : 'asia'
  const known = at === null ? undefined : continentByCode.get(at)
  if (known) return known
  if (lat < -60) return 'oceania'
  if (lon < -30 || (lon < -11 && lat > 66)) return 'america'
  if (lon > 110 && lat < (lon > 131 ? 0 : -10)) return 'oceania'
  // África: hasta el mar Rojo y, más al sur, todo el Cuerno.
  if (lat < 37 && lon > -20 && lon < 52 && lat < (lon < 11 ? 37 : lon < 25 ? 33.5 : lon < 34 ? 31 : lon < 43 ? 34 - (lon - 32) * 1.95 : 12)) return 'africa'
  return lon < 26 || (lon < 48 && lat > 44) || (lon < 60 && lat > 55) ? 'europe' : 'asia'
}
