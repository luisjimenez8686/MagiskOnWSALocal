/** (L5·10) Referencia guardada a una pieza de un paquete cosmético: `paquete/pieza`, o '' si no hay ninguna. */
const KEY = /^[a-z0-9-]{1,24}\/[a-z0-9-]{1,24}$/
export const packKey = (v: unknown): string => (typeof v === 'string' && KEY.test(v) ? v : '')
