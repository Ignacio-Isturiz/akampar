import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// El panel y su API comparten origen (proxy en desarrollo, nginx en producción): no necesita CORS.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5177,
    strictPort: true,
    watch: process.env.VITE_USE_POLLING === 'true' ? { usePolling: true } : undefined,
    proxy: { '/api': process.env.API_PROXY_TARGET ?? 'http://localhost:8000' },
  },
})
