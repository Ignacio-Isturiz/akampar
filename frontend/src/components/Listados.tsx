import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { BANNER_ANCHO } from '../data/banners'
import { nombreCiudad } from '../data/ciudades'
import { useCarga } from '../hooks/useCarga'
import { listarPublicaciones, type Tarjeta } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { BannerPromo } from './Banners'
import { IconArrowRight, IconPin } from './Icons'
import { ListingCard, TarjetaEsqueleto } from './ListingCard'

const POR_BLOQUE = 8 // 4 × 2 en web, 2 × 4 en móvil
const BLOQUES = 2 // el inicio tiene final: lo demás se ve en Buscar

type Vista = 'zona' | 'explora'

/** Bloque de publicaciones del inicio: pestañas «En tu zona» / «Explora más», 8 + banner + 8. */
export function Listados() {
  const { usuario } = useSesion()
  const ciudad = nombreCiudad(usuario?.ciudad)
  // Sin ciudad conocida no hay «tu zona»: solo se muestra lo más reciente de todo el país.
  const vistas: Vista[] = ciudad ? ['zona', 'explora'] : ['explora']
  const [elegida, setVista] = useState<Vista>('zona')
  const vista = vistas.includes(elegida) ? elegida : 'explora'
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  const filtro = vista === 'zona' ? { ciudad } : {}
  const { datos, cargando, fallo, reintentar } = useCarga(
    () => listarPublicaciones({ ...filtro, porPagina: POR_BLOQUE * BLOQUES }),
    `inicio|${vista}|${ciudad ?? ''}`,
  )
  const items: Tarjeta[] = datos?.items ?? []
  const verTodo = vista === 'zona' ? `/buscar?cerca=1` : '/buscar'
  const bloques = Array.from({ length: BLOQUES }, (_, i) => items.slice(i * POR_BLOQUE, (i + 1) * POR_BLOQUE)).filter(
    (b) => b.length > 0,
  )

  // Pestañas accesibles: flechas izquierda/derecha
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = vistas.indexOf(vista)
    const sig = (i + (e.key === 'ArrowRight' ? 1 : vistas.length - 1)) % vistas.length
    setVista(vistas[sig])
    tabs.current[sig]?.focus()
  }

  return (
    <div className="zona">
      <div className="bloque__cabeza zona__cabeza">
        <div className="zona__titulo">
          <div className="zona__pestanas" role="tablist" aria-label="Publicaciones" onKeyDown={onKeyDown}>
            {vistas.map((v, i) => (
              <button
                key={v}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`tab-${v}`}
                aria-selected={vista === v}
                aria-controls="panel-listados"
                tabIndex={vista === v ? 0 : -1}
                className="zona__pestana"
                onClick={() => setVista(v)}
              >
                {v === 'zona' ? 'En tu zona' : 'Explora más'}
              </button>
            ))}
          </div>
          <p>
            <IconPin />
            {vista === 'zona' ? ciudad : 'Todo Colombia · lo más reciente'}
          </p>
        </div>
        <Link to={verTodo} className="ver-mas" aria-label="Ver todas las publicaciones">
          <span className="solo-web" aria-hidden>
            Ver todo
          </span>
          <IconArrowRight />
        </Link>
      </div>

      <div key={vista} id="panel-listados" role="tabpanel" aria-labelledby={`tab-${vista}`} aria-busy={cargando}>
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

        {datos && bloques.length === 0 && (
          <div className="listado-aviso">
            <h3>{vista === 'zona' ? 'Aún no hay publicaciones en tu zona' : 'Aún no hay publicaciones'}</h3>
            <p>Sé el primero en publicar tu equipo outdoor.</p>
            <Link to="/publicar" className="btn">
              Vender un artículo
            </Link>
          </div>
        )}

        {bloques.map((bloque, i) => (
          <div key={i}>
            {i > 0 && <BannerPromo banner={BANNER_ANCHO[vista]} variante="ancho" />}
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
              {vista === 'zona' ? 'Ver todo en tu zona' : 'Ver todas las publicaciones'}
              <IconArrowRight />
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
