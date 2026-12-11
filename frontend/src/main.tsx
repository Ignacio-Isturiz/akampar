import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router/dom'
import { AvisoSuspension } from './components/AvisoSancion'
import { FavoritosProvider } from './components/FavoritosProvider'
import { ModalExito } from './components/ModalExito'
import { SesionProvider } from './components/SesionProvider'
import { alTocarAviso } from './lib/avisos'
import { registrarBotonAtras } from './lib/botonAtras'
import { capturarInstalacion, registrarServiceWorker } from './lib/instalacion'
import { router } from './router'
import './styles/base.css'
import './styles/app.css'
import './styles/banner.css'
import './styles/promos.css'
import './styles/auth.css'
import './styles/perfil.css'
import './styles/buscar.css'
import './styles/chat.css'
import './styles/publicar.css'
import './styles/notificaciones.css'
import './styles/instalacion.css'
import './styles/ubicacion.css'
import './styles/resenas.css'
registrarBotonAtras(router)
capturarInstalacion()
registrarServiceWorker()
alTocarAviso((ruta) => void router.navigate(ruta))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SesionProvider>
      <FavoritosProvider>
        <RouterProvider router={router} />
      </FavoritosProvider>
      <AvisoSuspension />
      <ModalExito />
    </SesionProvider>
  </StrictMode>,
)
