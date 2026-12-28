import { defineConfig } from 'vite'
import electron from 'vite-plugin-electron/simple'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  // Rutas relativas: en producción Electron carga dist/index.html con file://
  base: './',
  plugins: [
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          build: {
            // Dependencias de runtime del proceso principal: se cargan desde node_modules
            // (electron-builder las empaqueta; uiohook-napi va además desempaquetado del asar).
            rolldownOptions: { external: ['uiohook-napi', 'steamworks.js'] },
          },
        },
      },
      preload: { input: 'electron/preload.ts' },
    }),
  ],
  // (F6·50) Banderas de compilación: `AF_DEMO=1` versión demo; `AF_STORE=epic|none` tienda; `AF_DEBUG=1` herramientas de prueba.
  define: {
    __AF_VERSION__: JSON.stringify(pkg.version),
    __AF_DEMO__: JSON.stringify(process.env['AF_DEMO'] === '1'),
    __AF_DEBUG__: JSON.stringify(process.env['AF_DEBUG'] === '1'),
    __AF_STORE__: JSON.stringify(process.env['AF_STORE'] ?? 'steam'),
  },
  build: {
    target: 'chrome130',
  },
})
