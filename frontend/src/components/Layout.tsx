import { Suspense } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { esEdicion } from '../lib/acceso'
import { AppFooter } from './AppFooter'
import { AppHeader } from './AppHeader'
import { Bienvenida } from './Bienvenida'
import { BottomNav } from './BottomNav'
import { EsqueletoPagina } from './Esqueletos'
import { OfertaInstalar } from './OfertaInstalar'

export function Layout() {
  // En /buscar los paneles tienen su propio scroll: sin pie de página en web.
  const { pathname } = useLocation()
  const enBusqueda = pathname === '/buscar'
  // Chat: en web los paneles tienen su propio scroll (sin pie de página).
  const enChat = pathname === '/chat' || pathname.startsWith('/chat/')
  // Conversación, oferta, publicar y editar: pantalla completa en móvil, sin cabecera ni barra inferior.
  const pantalla = pathname.startsWith('/chat/') || pathname.endsWith('/oferta') || pathname.startsWith('/publicar') || esEdicion(pathname)
  // Detalle de una publicación: en móvil sus acciones van fijas abajo en lugar de la barra de navegación.
  const enDetalle = /^\/publicacion\/[^/]+\/?$/.test(pathname)
  const clases = ['app', (enBusqueda || enChat) && 'app--buscar', enChat && 'app--chat', pantalla && 'app--pantalla', enDetalle && 'app--detalle']
    .filter(Boolean)
    .join(' ')
  return (
    <div className={clases}>
      <a className="saltar" href="#contenido">
        Saltar al contenido
      </a>
      <AppHeader />
      <main id="contenido" className="app__contenido">
        <Suspense fallback={<EsqueletoPagina />}>
          <Outlet />
        </Suspense>
      </main>
      <AppFooter />
      <BottomNav />
      <ScrollRestoration />
      <OfertaInstalar />
      <Bienvenida />
    </div>
  )
}
