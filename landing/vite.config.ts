import react from '@vitejs/plugin-react'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'

/**
 * `vite preview` sirve como nginx en producción: /privacidad → dist/privacidad/index.html
 * (sin esto, devolvería el HTML de inicio y React avisaría de un error de hidratación).
 */
const servirPaginasPrerenderizadas = (): Plugin => ({
  name: 'akampar-paginas-prerenderizadas',
  configurePreviewServer(server) {
    const dist = server.config.build.outDir
    server.middlewares.use((req, _res, next) => {
      const path = (req.url ?? '/').split('?')[0].replace(/\/+$/, '')
      if (path && !path.includes('.')) {
        // Como `try_files $uri/index.html` + `error_page 404 /404.html` en nginx.conf
        req.url = existsSync(join(dist, path, 'index.html')) ? `${path}/index.html` : '/404.html'
      }
      next()
    })
  },
})

// Landing de marca: se prerenderiza a HTML estático (ver scripts/prerender.mjs).
// No forma parte del build de Capacitor ni de la PWA de la app.
export default defineConfig({
  plugins: [react(), servirPaginasPrerenderizadas()],
  server: {
    port: 5174,
    watch: process.env.VITE_USE_POLLING === 'true' ? { usePolling: true } : undefined,
  },
  preview: { port: 4174 },
})
