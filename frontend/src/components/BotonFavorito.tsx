import { useAlternarFavorito } from '../hooks/useAlternarFavorito'
import { IconHeart } from './Icons'

type Props = { id: string; titulo?: string; className?: string }

/** Corazón de guardar/quitar. Sin sesión lleva a ingresar y vuelve a la misma pantalla. */
export function BotonFavorito({ id, titulo, className = '' }: Readonly<Props>) {
  const { activo, onClick } = useAlternarFavorito(id)

  return (
    <button
      type="button"
      className={`producto__favorito${activo ? ' producto__favorito--activo' : ''} ${className}`.trim()}
      aria-pressed={activo}
      aria-label={[`${activo ? 'Quitar de' : 'Guardar en'} favoritos`, titulo].filter(Boolean).join(': ')}
      onClick={onClick}
    >
      <IconHeart />
    </button>
  )
}
