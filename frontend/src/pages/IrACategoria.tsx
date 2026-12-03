import { Navigate, useParams } from 'react-router'
import { categoriaDeSlug } from '../data/busqueda'

/** `/categoria/:slug`, `/coleccion/:slug` y `/categorias` abren Buscar con la categoría ya filtrada. */
export function IrACategoria() {
  const categoria = categoriaDeSlug(useParams().slug)
  // `replace`: «atrás» vuelve a la pantalla anterior, no a esta redirección
  // «Buscar» ignora la categoría si el panel ya no la tiene.
  return <Navigate to={categoria ? `/buscar?categoria=${encodeURIComponent(categoria)}` : '/buscar'} replace />
}
