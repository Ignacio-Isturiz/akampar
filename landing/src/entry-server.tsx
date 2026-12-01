import { StrictMode } from 'react'
import { renderToString } from 'react-dom/server'
import { App } from './App'
import { SITE_URL } from './config'
import { img } from './images'
import { headDe, RUTA_404, RUTAS, type Ruta } from './routes'

export const rutas: Ruta[] = [...RUTAS, RUTA_404]
export { SITE_URL }

/** Usado por scripts/prerender.mjs para generar el HTML estático de cada ruta. */
export function render(ruta: Ruta) {
  const html = renderToString(
    <StrictMode>
      <App path={ruta.path} />
    </StrictMode>,
  )
  return { html, head: headDe(ruta, img.og) }
}
