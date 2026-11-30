import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // En Docker sobre Windows los cambios de archivos solo se detectan con polling
    watch: process.env.VITE_USE_POLLING === 'true' ? { usePolling: true } : undefined,
    proxy: {
      // En desarrollo, /api se redirige al backend FastAPI
      '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8000',
    },
  },
})
