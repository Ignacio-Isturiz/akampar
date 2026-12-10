import { Navigate, Outlet, useLocation } from 'react-router'
import { rutaIngreso } from '../lib/acceso'
import { useSesion } from '../lib/sesion'

/** Protege un grupo de rutas: sin sesión lleva a ingresar y, al terminar, regresa. */
export function RequiereSesion() {
  const { usuario } = useSesion()
  const { pathname, search } = useLocation()
  if (!usuario) return <Navigate to={rutaIngreso(pathname, search)} replace />
  return <Outlet />
}
