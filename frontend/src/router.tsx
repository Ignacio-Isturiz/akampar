import { createBrowserRouter } from 'react-router'
import { AuthLayout, type AuthHandle } from './components/auth/AuthLayout'
import { Layout } from './components/Layout'
import { CambiarContrasena } from './pages/cuenta/CambiarContrasena'
import { EliminarCuenta } from './pages/cuenta/EliminarCuenta'
import { Ingresar } from './pages/cuenta/Ingresar'
import { MiCuenta } from './pages/cuenta/MiCuenta'
import { RecuperarCodigo, RecuperarCorreo, RecuperarNueva } from './pages/cuenta/Recuperar'
import { Registro } from './pages/cuenta/Registro'
import { VerificarCorreo } from './pages/cuenta/VerificarCorreo'
import { Buscar } from './pages/Buscar'
import { Chat } from './pages/Chat'
import { Favoritos } from './pages/Favoritos'
import { Home } from './pages/Home'
import { MiPerfil } from './pages/perfil/MiPerfil'
import { Operaciones } from './pages/perfil/Operaciones'
import { Notificaciones } from './pages/Notificaciones'
import { Oferta } from './pages/Oferta'
import { Publicacion } from './pages/Publicacion'
import { PublicarLayout } from './pages/publicar/PublicarLayout'
import { PasoFotos, PasoInformacion, PasoPrecio, Publicado, VistaPrevia } from './pages/publicar/Pasos'
import { ErrorRuta, NoEncontrada, Pendiente } from './pages/Pendiente'

// SPA con rutas en el cliente: funciona igual en web (nginx con fallback a index.html)
// y en Capacitor (sirve index.html para cualquier ruta).
const pendiente = (titulo: string, descripcion: string) => <Pendiente titulo={titulo} descripcion={descripcion} />
const compacto: AuthHandle = { compacto: true }

export const router = createBrowserRouter([
  // Cuenta: pantalla completa, sin cabecera ni navegación inferior.
  {
    element: <AuthLayout />,
    errorElement: <ErrorRuta />,
    children: [
      { path: 'ingresar', element: <Ingresar /> },
      { path: 'registro', element: <Registro /> },
      { path: 'verificar-correo', element: <VerificarCorreo />, handle: compacto },
      { path: 'recuperar', element: <RecuperarCorreo />, handle: compacto },
      { path: 'recuperar/codigo', element: <RecuperarCodigo />, handle: compacto },
      { path: 'recuperar/nueva', element: <RecuperarNueva />, handle: compacto },
    ],
  },
  {
    element: <Layout />,
    errorElement: <ErrorRuta />,
    children: [
      { index: true, element: <Home /> },
      { path: 'buscar', element: <Buscar /> },
      { path: 'categorias', element: pendiente('Categorías', 'Todas las categorías de equipo outdoor.') },
      { path: 'categoria/:slug', element: pendiente('Categoría', 'Lo publicado en esta categoría, cerca de ti.') },
      { path: 'coleccion/:slug', element: pendiente('Colección', 'Una selección de equipo para tu próxima salida.') },
      { path: 'publicacion/:id', element: <Publicacion /> },
      { path: 'publicacion/:id/oferta', element: <Oferta /> },
      { path: 'chat', element: <Chat /> },
      { path: 'chat/:id', element: <Chat /> },
      { path: 'favoritos', element: <Favoritos /> },
      { path: 'notificaciones', element: <Notificaciones /> },
      { path: 'perfil', element: <MiPerfil /> },
      { path: 'perfil/operaciones', element: <Operaciones /> },
      { path: 'perfil/ajustes', element: <MiCuenta /> },
      { path: 'perfil/contrasena', element: <CambiarContrasena /> },
      { path: 'perfil/eliminar-cuenta', element: <EliminarCuenta /> },
      {
        path: 'publicar',
        element: <PublicarLayout />,
        children: [
          { index: true, element: <PasoFotos /> },
          { path: 'informacion', element: <PasoInformacion /> },
          { path: 'precio', element: <PasoPrecio /> },
          { path: 'vista-previa', element: <VistaPrevia /> },
          { path: 'publicado', element: <Publicado /> },
        ],
      },
      { path: 'ayuda', element: pendiente('Centro de ayuda', 'Respuestas a las preguntas frecuentes y contacto.') },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
])
