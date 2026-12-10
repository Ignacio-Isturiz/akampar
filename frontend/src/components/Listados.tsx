import { Link } from 'react-router'
import { BANNER_ANCHO } from '../data/banners'
import { useCarga } from '../hooks/useCarga'
import { useZonaActiva } from '../hooks/useZonaActiva'
import { listarPublicaciones, type Tarjeta } from '../lib/publicaciones'
import { BannerPromo } from './Banners'
import { IconArrowRight } from './Icons'
import { ListingCard, TarjetaEsqueleto } from './ListingCard'
import { AvisoCambioZona } from './ubicacion/AvisoCambioZona'
import { AvisoExplorando, BotonExplorar, ChipZona } from './ubicacion/ChipZona'

const POR_BLOQUE = 8 // 4 × 2 en web, 2 × 4 en móvil
const BLOQUES = 2 // el inicio tiene final: lo demás se ve en Buscar

/** Bloque de publicaciones del inicio: lo que está cerca (máximo 5 km), 8 + banner + 8. */
export function Listados() {
  const { zona, radio, explorando } = useZonaActiva()
  const { datos, cargando, fallo, reintentar } = useCarga(
    // Sin zona no se pide nada: primero se elige dónde buscar.
    () =>
      zona
        ? listarPublicaciones({ desde: zona, radio, porPagina: POR_BLOQUE * BLOQUES })
        : Promise.resolve({ items: [] as Tarjeta[] }),
    `inicio|${zona?.lat}|${zona?.lon}|${radio}`,
  )
  const items: Tarjeta[] = datos?.items ?? []
  const verTodo = '/buscar'
  const bloques = Array.from({ length: BLOQUES }, (_, i) => items.slice(i * POR_BLOQUE, (i + 1) * POR_BLOQUE)).filter(
    (b) => b.length > 0,
  )

  return (
    <div className="zona">
      <div className="bloque__cabeza zona__cabeza">
        <div className="zona__titulo">
          <h2>Cerca de ti</h2>
          <ChipZona />
        </div>
        <Link to={verTodo} className="ver-mas" aria-label="Ver todas las publicaciones">
          <span className="solo-web" aria-hidden>
            Ver todo
          </span>
          <IconArrowRight />
        </Link>
      </div>
      <AvisoExplorando />
      <AvisoCambioZona />

      <div aria-busy={cargando}>
        {cargando && (
          <div className="zona__lista">
            {Array.from({ length: POR_BLOQUE }, (_, i) => (
              <TarjetaEsqueleto key={i} />
            ))}
          </div>
        )}

        {fallo && (
          <div className="listado-aviso" role="alert">
            <h3>No pudimos cargar las publicaciones</h3>
            <p>Revisa tu conexión e inténtalo de nuevo.</p>
            <button type="button" className="btn btn--contorno" onClick={reintentar}>
              Reintentar
            </button>
          </div>
        )}

        {!zona && (
          <div className="listado-aviso">
            <h3>Elige tu zona para ver artículos cerca</h3>
            <p>Mostramos lo que está a máximo 5 km de donde buscas.</p>
            <ChipZona className="btn" />
          </div>
        )}

        {zona && datos && bloques.length === 0 && (
          <div className="listado-aviso">
            <h3>No hay artículos a {radio} km</h3>
            <p>Sé el primero en publicar tu equipo outdoor o mira en otro lugar.</p>
            <Link to="/publicar" className="btn">
              Vender un artículo
            </Link>
            <BotonExplorar />
          </div>
        )}

        {bloques.map((bloque, i) => (
          <div key={i}>
            {i > 0 && <BannerPromo banner={BANNER_ANCHO[explorando ? 'explora' : 'zona']} variante="ancho" />}
            <div className="zona__lista">
              {bloque.map((p) => (
                <ListingCard key={p.id} p={p} />
              ))}
            </div>
          </div>
        ))}

        {bloques.length > 0 && (
          <div className="zona__final">
            <Link to={verTodo} className="btn btn--contorno">
              Ver todo cerca de ti
              <IconArrowRight />
            </Link>
            <BotonExplorar />
          </div>
        )}
      </div>
    </div>
  )
}
