import { useLocation, useNavigate } from 'react-router'
import { useFavoritos } from '../lib/favoritos'
import { destinoSeguro } from '../lib/validacion'

/** Guardar/quitar de favoritos. Sin sesión lleva a ingresar y vuelve a la misma pantalla. */
export function useAlternarFavorito(id: string) {
  const { esFavorito, alternar } = useFavoritos()
  const navegar = useNavigate()
  const { pathname, search } = useLocation()
  const onClick = () => {
    if (!alternar(id)) void navegar(`/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname + search))}`)
  }
  return { activo: esFavorito(id), onClick }
}
