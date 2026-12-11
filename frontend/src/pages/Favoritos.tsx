import { Estado } from '../components/Estado'
import { Falla } from '../components/Falla'
import { Link } from 'react-router'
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
        <Falla titulo="No pudimos cargar tus favoritos" onReintentar={reintentar} />
      )}

      {items.length > 0 && (
        <div className="zona__lista favoritos__lista">
          {items.map((p) => (
            <ListingCard key={p.id} p={p} />
          ))}
        </div>
      )}

      {!cargando && !fallo && items.length === 0 && (
        <Estado foto="corazon" titulo="Aún no guardas nada" texto="Toca el corazón en cualquier publicación para tenerla a la mano.">
          <Link to="/buscar" className="btn">
            Explorar equipo
          </Link>
        </Estado>
      )}
    </section>
  )
}
