import { lazy, type ComponentType } from 'react'
import { createBrowserRouter } from 'react-router'
import { AuthLayout, type AuthHandle } from './components/auth/AuthLayout'
import { Layout } from './components/Layout'
import { RequiereSesion } from './components/RequiereSesion'
import { ErrorRuta, NoEncontrada, Pendiente } from './pages/Pendiente'

// Cada pantalla es un chunk aparte: la carga inicial solo trae lo que se ve (Layout + Suspense con esqueleto).
const cargar = <T,>(importar: () => Promise<T>, nombre: { [K in keyof T]: T[K] extends ComponentType ? K : never }[keyof T]) =>
  lazy(() => importar().then((m) => ({ default: m[nombre] as ComponentType })))

const Home = cargar(() => import('./pages/Home'), 'Home')
const Buscar = cargar(() => import('./pages/Buscar'), 'Buscar')
const Chat = cargar(() => import('./pages/Chat'), 'Chat')
const Favoritos = cargar(() => import('./pages/Favoritos'), 'Favoritos')
const Notificaciones = cargar(() => import('./pages/Notificaciones'), 'Notificaciones')
const Oferta = cargar(() => import('./pages/Oferta'), 'Oferta')
const Publicacion = cargar(() => import('./pages/Publicacion'), 'Publicacion')
const Vendedor = cargar(() => import('./pages/Vendedor'), 'Vendedor')
const IrACategoria = cargar(() => import('./pages/IrACategoria'), 'IrACategoria')
const MiPerfil = cargar(() => import('./pages/perfil/MiPerfil'), 'MiPerfil')
const Operaciones = cargar(() => import('./pages/perfil/Operaciones'), 'Operaciones')
const EditarPerfil = cargar(() => import('./pages/perfil/EditarPerfil'), 'EditarPerfil')
const MiCuenta = cargar(() => import('./pages/cuenta/MiCuenta'), 'MiCuenta')
const Ubicacion = cargar(() => import('./pages/cuenta/Ubicacion'), 'Ubicacion')
const CambiarContrasena = cargar(() => import('./pages/cuenta/CambiarContrasena'), 'CambiarContrasena')
const EliminarCuenta = cargar(() => import('./pages/cuenta/EliminarCuenta'), 'EliminarCuenta')
const Ingresar = cargar(() => import('./pages/cuenta/Ingresar'), 'Ingresar')
const Registro = cargar(() => import('./pages/cuenta/Registro'), 'Registro')
const VerificarCorreo = cargar(() => import('./pages/cuenta/VerificarCorreo'), 'VerificarCorreo')
const RecuperarCorreo = cargar(() => import('./pages/cuenta/Recuperar'), 'RecuperarCorreo')
const RecuperarCodigo = cargar(() => import('./pages/cuenta/Recuperar'), 'RecuperarCodigo')
const RecuperarNueva = cargar(() => import('./pages/cuenta/Recuperar'), 'RecuperarNueva')
const PublicarLayout = cargar(() => import('./pages/publicar/PublicarLayout'), 'PublicarLayout')
const PasoFotos = cargar(() => import('./pages/publicar/Pasos'), 'PasoFotos')
const PasoInformacion = cargar(() => import('./pages/publicar/Pasos'), 'PasoInformacion')
const PasoPrecio = cargar(() => import('./pages/publicar/Pasos'), 'PasoPrecio')
const VistaPrevia = cargar(() => import('./pages/publicar/Pasos'), 'VistaPrevia')
const Publicado = cargar(() => import('./pages/publicar/Pasos'), 'Publicado')

// SPA con rutas en el cliente: funciona igual en web (nginx con fallback a index.html)
// y en Capacitor (sirve index.html para cualquier ruta).
const pendiente = (titulo: string, descripcion: string) => <Pendiente titulo={titulo} descripcion={descripcion} />
const compacto: AuthHandle = { compacto: true }

const PASOS_PUBLICAR = [
  { index: true, element: <PasoFotos /> },
  { path: 'informacion', element: <PasoInformacion /> },
  { path: 'precio', element: <PasoPrecio /> },
  { path: 'vista-previa', element: <VistaPrevia /> },
  { path: 'publicado', element: <Publicado /> },
]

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
      { path: 'categorias', element: <IrACategoria /> },
      { path: 'categoria/:slug', element: <IrACategoria /> },
      { path: 'coleccion/:slug', element: <IrACategoria /> },
      { path: 'publicacion/:id', element: <Publicacion /> },
      { path: 'vendedor/:id', element: <Vendedor /> },
      // Inicio de perfil y ajustes muestran la invitación a entrar (y los enlaces legales) sin sesión.
      { path: 'perfil', element: <MiPerfil /> },
      { path: 'perfil/ajustes', element: <MiCuenta /> },
      { path: 'perfil/ubicacion', element: <Ubicacion /> },
      // Fuera del guardián: al borrar la cuenta se cierra la sesión y debe verse la confirmación.
      { path: 'perfil/eliminar-cuenta', element: <EliminarCuenta /> },
      // Lo personal y las acciones exigen sesión (lista en `lib/acceso.ts`).
      {
        element: <RequiereSesion />,
        children: [
          { path: 'publicacion/:id/oferta', element: <Oferta /> },
          { path: 'chat', element: <Chat /> },
          { path: 'chat/:id', element: <Chat /> },
          { path: 'chat/nuevo/:publicacion', element: <Chat /> },
          { path: 'favoritos', element: <Favoritos /> },
          { path: 'notificaciones', element: <Notificaciones /> },
          { path: 'perfil/operaciones', element: <Operaciones /> },
          { path: 'perfil/editar', element: <EditarPerfil /> },
          { path: 'perfil/contrasena', element: <CambiarContrasena /> },
          // Publicar y editar comparten los mismos pasos; editar parte de la publicación ya guardada.
          { path: 'publicar', element: <PublicarLayout />, children: PASOS_PUBLICAR },
          { path: 'publicacion/:id/editar', element: <PublicarLayout />, children: PASOS_PUBLICAR },
        ],
      },
      { path: 'ayuda', element: pendiente('Centro de ayuda', 'Respuestas a las preguntas frecuentes y contacto.') },
      { path: '*', element: <NoEncontrada /> },
    ],
  },
])
