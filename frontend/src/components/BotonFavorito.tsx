import { useLocation, useNavigate } from 'react-router'
import { useFavoritos } from '../lib/favoritos'
import { destinoSeguro } from '../lib/validacion'
import { IconHeart } from './Icons'

type Props = { id: string; titulo?: string; className?: string }

/** Corazón de guardar/quitar. Sin sesión lleva a ingresar y vuelve a la misma pantalla. */
export function BotonFavorito({ id, titulo, className = '' }: Props) {
  const { esFavorito, alternar } = useFavoritos()
  const navegar = useNavigate()
  const { pathname, search } = useLocation()
  const activo = esFavorito(id)

  const onClick = () => {
    if (!alternar(id)) navegar(`/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname + search))}`)
  }

  return (
    <button
      type="button"
      className={`producto__favorito${activo ? ' producto__favorito--activo' : ''} ${className}`.trim()}
      aria-pressed={activo}
      aria-label={`${activo ? 'Quitar de' : 'Guardar en'} favoritos${titulo ? `: ${titulo}` : ''}`}
      onClick={onClick}
    >
      <IconHeart />
    </button>
  )
}
