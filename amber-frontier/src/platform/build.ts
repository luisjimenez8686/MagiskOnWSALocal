/**
 * (L4·99) Herramientas de prueba (`?debug`, hitboxes, Pomodoro de 10 s): en desarrollo o con `AF_DEBUG=1`.
 * En una compilación normal vale `false` y Vite elimina lo que depende de ella, así que ninguna llega a quien juega.
 */
declare const __AF_DEBUG__: boolean | undefined
declare const __AF_VERSION__: string | undefined
/** (L5·98) Versión de `package.json`; «dev» fuera de una compilación. */
export const APP_VERSION: string = typeof __AF_VERSION__ === 'string' ? __AF_VERSION__ : 'dev'
export const DEBUG_BUILD: boolean = import.meta.env.DEV || (typeof __AF_DEBUG__ !== 'undefined' && __AF_DEBUG__ === true)
