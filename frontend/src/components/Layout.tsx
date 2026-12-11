import { Suspense, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { esEdicion, faltaCelular } from '../lib/acceso'
import { debeVerBienvenida } from '../lib/instalacion'
import { useSesion } from '../lib/sesion'
import { AppFooter } from './AppFooter'
import { AppHeader } from './AppHeader'
import { Bienvenida } from './Bienvenida'
import { BottomNav } from './BottomNav'
import { EsqueletoPagina } from './Esqueletos'
import { FranjaInstalar } from './FranjaInstalar'
import { OfertaInstalar } from './OfertaInstalar'
import { PedirCelular } from './PedirCelular'
import { GuiaZona } from './ubicacion/GuiaZona'

export function Layout() {
  // En /buscar los paneles tienen su propio scroll: sin pie de página en web.
  const { pathname } = useLocation()
  const { usuario } = useSesion()
  const [enBienvenida, setEnBienvenida] = useState(() => debeVerBienvenida(usuario !== null))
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
  const app = (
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
      {!pantalla && <FranjaInstalar />}
      {!enBienvenida && <GuiaZona />}
    </div>
  )
  // La bienvenida va siempre en el mismo sitio del árbol para que no vuelva a empezar a mitad.
  return (
    <>
      {faltaCelular(usuario, pathname) ? <PedirCelular /> : app}
      <Bienvenida conSesion={usuario !== null} alTerminar={() => setEnBienvenida(false)} />
    </>
  )
}
