import { Link } from 'react-router'
import { IconHeart } from '../components/Icons'
import { ListingCard } from '../components/ListingCard'
import { buscarPublicacion } from '../data/perfil'
import type { Publicacion } from '../data/mock'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useFavoritos } from '../lib/favoritos'
import { useSesion } from '../lib/sesion'
import { IrAIngresar } from './cuenta/MiCuenta'

/** Favoritos: el equipo que el usuario guardó, el más reciente primero. */
export function Favoritos() {
  useDocumentTitle('Favoritos · Akampar')
  const { usuario } = useSesion()
  const { ids } = useFavoritos()

  if (!usuario) return <IrAIngresar />

  const items = ids.map(buscarPublicacion).filter((p): p is Publicacion => !!p)

  return (
    <section className="contenedor favoritos" aria-labelledby="favoritos-titulo">
      <header className="favoritos__cabeza">
        <h1 id="favoritos-titulo">Favoritos</h1>
        {items.length > 0 && (
          <p aria-live="polite">
            {items.length} {items.length === 1 ? 'equipo guardado' : 'equipos guardados'}
          </p>
        )}
      </header>

      {items.length ? (
        <div className="zona__lista favoritos__lista">
          {items.map((p) => (
            <ListingCard key={p.id} p={p} lugar="ciudad" />
          ))}
        </div>
      ) : (
        <div className="favoritos__vacio">
          <span aria-hidden>
            <IconHeart />
          </span>
          <h2>Aún no guardas nada</h2>
          <p>Toca el corazón en cualquier publicación para tenerla a la mano.</p>
          <Link to="/" className="btn">
            Explorar equipo
          </Link>
        </div>
      )}
    </section>
  )
}
