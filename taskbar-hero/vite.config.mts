import { defineConfig } from 'vite'
import electron from 'vite-plugin-electron/simple'

export default defineConfig({
  // Rutas relativas: en producción Electron carga dist/index.html con file://
  base: './',
  plugins: [
    electron({
      main: { entry: 'electron/main.ts' },
      preload: { input: 'electron/preload.ts' },
    }),
  ],
  build: {
    target: 'chrome130',
  },
})
