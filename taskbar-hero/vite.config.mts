import { defineConfig } from 'vite'
import electron from 'vite-plugin-electron/simple'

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
            rolldownOptions: { external: ['tmi.js', 'uiohook-napi', 'steamworks.js'] },
          },
        },
      },
      preload: { input: 'electron/preload.ts' },
    }),
  ],
  build: {
    target: 'chrome130',
  },
})
