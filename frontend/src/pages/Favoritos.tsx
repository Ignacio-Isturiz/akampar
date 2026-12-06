import { Link } from 'react-router'
import { IconHeart } from '../components/Icons'
import { ListingCard, TarjetaEsqueleto } from '../components/ListingCard'
import { useCarga } from '../hooks/useCarga'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useFavoritos } from '../lib/favoritos'
import { listarPorIds } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { IrAIngresar } from './cuenta/MiCuenta'

/** Favoritos: el equipo que el usuario guardó, el más reciente primero. */
export function Favoritos() {
  useDocumentTitle('Favoritos · Akampar')
  const { usuario } = useSesion()
  const { ids } = useFavoritos()
  const { datos, cargando, fallo, reintentar } = useCarga(() => listarPorIds(ids), ids.join(','))

  if (!usuario) return <IrAIngresar />

  const items = datos ?? []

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

      {cargando && ids.length > 0 && (
        <div className="zona__lista favoritos__lista" aria-busy>
          {ids.slice(0, 8).map((id) => (
            <TarjetaEsqueleto key={id} />
          ))}
        </div>
      )}

      {fallo && (
        <div className="listado-aviso" role="alert">
          <h2>No pudimos cargar tus favoritos</h2>
          <button type="button" className="btn btn--contorno" onClick={reintentar}>
            Reintentar
          </button>
        </div>
      )}

      {items.length > 0 && (
        <div className="zona__lista favoritos__lista">
          {items.map((p) => (
            <ListingCard key={p.id} p={p} />
          ))}
        </div>
      )}

      {!cargando && !fallo && items.length === 0 && (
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
