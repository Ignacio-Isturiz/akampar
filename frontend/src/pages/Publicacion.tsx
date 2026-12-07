import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { BotonFavorito } from '../components/BotonFavorito'
import { EsqueletoPagina } from '../components/Esqueletos'
import { Avatar } from '../components/Avatar'
import { IconArrowLeft, IconChevronRight } from '../components/Icons'
import { Imagen } from '../components/Imagen'
import { ReportarPublicacion } from '../components/ReportarPublicacion'
import { formatoPrecio } from '../data/mock'
import { nombreCiudad } from '../data/ciudades'
import { useCarga } from '../hooks/useCarga'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ApiError } from '../lib/api'
import { detallePublicacion, type Entrega } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { NoEncontrada } from './Pendiente'

const ENTREGA: Record<Entrega, string> = { persona: 'Entrega en persona', envio: 'Envío', ambas: 'Entrega y envío' }

/** Detalle del producto: las fotos reales que subió el vendedor, ficha y descripción. */
export function Publicacion() {
  const { id = '' } = useParams()
  const { usuario } = useSesion()
  const { datos: d, cargando, fallo, error, reintentar } = useCarga(() => detallePublicacion(id), id)
  const [actual, setActual] = useState(0)
  useDocumentTitle(d ? `${d.titulo} · Akampar` : 'Publicación · Akampar')

  if (cargando) return <EsqueletoPagina />
  if (fallo && error instanceof ApiError && error.status === 404) return <NoEncontrada />
  if (fallo || !d) {
    return (
      <section className="contenedor listado-aviso" role="alert">
        <h1>No pudimos cargar la publicación</h1>
        <p>Revisa tu conexión e inténtalo de nuevo.</p>
        <button type="button" className="btn" onClick={reintentar}>
          Reintentar
        </button>
      </section>
    )
  }

  const propia = usuario?.id === d.vendedor.id
  const fotos = d.fotos
  const indice = Math.min(actual, Math.max(0, fotos.length - 1))
  const etiquetas = [d.estado, ENTREGA[d.entrega], d.ciudad, ...(d.negociable ? ['Negociable'] : [])]
  const ficha: [string, string][] = [...d.ficha, ['Estado', d.estado]]

  return (
    <div className="contenedor detalle">
      <nav className="detalle__migas" aria-label="Ruta">
        <Link to="/" className="detalle__atras" aria-label="Volver">
          <IconArrowLeft />
        </Link>
        <Link to="/">Inicio</Link>
        <span aria-hidden>/</span>
        <Link to={`/buscar?categoria=${d.categoria.slug}`}>{d.categoria.nombre}</Link>
        <span aria-hidden>/</span>
        <b>{d.titulo}</b>
      </nav>

      <div className="detalle__grid">
        <section className="galeria" aria-label="Fotos del producto">
          <div className="galeria__principal galeria__principal--real">
            {fotos.length > 1 && (
              <div className="galeria__progreso" aria-hidden>
                {fotos.map((f, i) => (
                  <span key={f} className={i === indice ? 'activo' : ''} />
                ))}
              </div>
            )}
            <BotonFavorito id={d.id} className="galeria__favorito" />
            {!propia && <ReportarPublicacion id={d.id} className="producto__favorito galeria__reportar" />}
            {fotos[indice] && <Imagen key={fotos[indice]} src={fotos[indice]} alt={`${d.titulo}, foto ${indice + 1} de ${fotos.length}`} width={800} height={600} prioridad />}

            {fotos.length > 1 && (
              <ul className="galeria__miniaturas">
                {fotos.map((f, i) => (
                  <li key={f}>
                    <button type="button" className={i === indice ? 'activa' : ''} aria-label={`Ver foto ${i + 1}`} aria-pressed={i === indice} onClick={() => setActual(i)}>
                      <Imagen src={f} alt="" width={96} height={96} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <div className="detalle__info">
          <h1 className="detalle__titulo">{d.titulo}</h1>
          <div className="detalle__precio">
            <p>{formatoPrecio(d.precio)}</p>
            <ul className="detalle__etiquetas">
              {etiquetas.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>

          {propia ? (
            <div className="detalle__acciones">
              <Link to={`/publicacion/${d.id}/editar`} className="btn">
                Editar
              </Link>
              <Link to="/perfil" className="btn btn--contorno">
                Mis publicaciones
              </Link>
            </div>
          ) : (
            <div className="detalle__acciones">
              <Link to={`/publicacion/${d.id}/oferta`} className="btn btn--fogata">
                Hacer oferta
              </Link>
              <Link to="/chat" className="btn btn--contorno">
                Chat con el vendedor
              </Link>
            </div>
          )}

          <Link to={propia ? '/perfil' : '/chat'} className="vendedor">
            <span className="vendedor__avatar">
              <Avatar nombre={d.vendedor.nombre} foto={d.vendedor.foto} />
            </span>
            <span className="vendedor__datos">
              <b>{propia ? `${d.vendedor.nombre} (tú)` : d.vendedor.nombre}</b>
              {d.vendedor.ciudad && <small>{nombreCiudad(d.vendedor.ciudad)}</small>}
            </span>
            <IconChevronRight className="vendedor__flecha" />
          </Link>

          <section className="detalle__ficha" aria-labelledby="ficha-t">
            <h2 id="ficha-t">Detalles</h2>
            <dl>
              {ficha.map(([k, val]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{val}</dd>
                </div>
              ))}
            </dl>
          </section>
        </div>
      </div>

      <section className="detalle__descripcion" aria-labelledby="desc-t">
        <h2 id="desc-t">Descripción</h2>
        <p>{d.descripcion}</p>
      </section>
    </div>
  )
}
