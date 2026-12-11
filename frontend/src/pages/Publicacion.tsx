import { Link, useParams } from 'react-router'
import { AccionesComprador, AccionesPropietario } from '../components/AccionesDetalle'
import { BotonFavorito } from '../components/BotonFavorito'
import { EsqueletoPagina } from '../components/Esqueletos'
import { Avatar } from '../components/Avatar'
import { IconArrowLeft, IconChevronRight, IconFlag } from '../components/Icons'
import { Galeria } from '../components/Galeria'
import { Reportar, ReportarPublicacion } from '../components/Reportar'
import { LineaDeZona, ZonaDeEntrega } from '../components/ubicacion/ZonaArticulo'
import { formatoPrecio } from '../data/mock'
import { nombreCiudad } from '../data/ciudades'
import { useCarga } from '../hooks/useCarga'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { ApiError } from '../lib/api'
import { detallePublicacion, type Detalle } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'
import { formatoEstrellas } from '../lib/resenas'
import { NoEncontrada } from './Pendiente'


/** Detalle del producto: las fotos reales que subió el vendedor, ficha y descripción. */
export function Publicacion() {
  const { id = '' } = useParams()
  const { usuario } = useSesion()
  const { datos: d, cargando, fallo, error, reintentar } = useCarga(() => detallePublicacion(id), id)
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
  const ficha: [string, string][] = [...d.ficha, ['Estado del producto', d.estado]]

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
        <Galeria
          fotos={d.fotos}
          titulo={d.titulo}
          controles={
            <>
              <BotonFavorito id={d.id} className="galeria__favorito" />
              {!propia && <ReportarPublicacion id={d.id} className="producto__favorito galeria__reportar" />}
            </>
          }
        />

        <div className="detalle__lateral">
          <Resumen d={d} propia={propia} />
          {propia ? <AccionesPropietario id={d.id} /> : <AccionesComprador id={d.id} titulo={d.titulo} negociable={d.negociable} reservada={Boolean(d.reservada)} />}
          <Vendedor vendedor={d.vendedor} propia={propia} />

          <section className="detalle__tarjeta detalle__entrega" aria-labelledby="entrega-t">
            <h2 id="entrega-t">Entrega del producto</h2>
            <p>En persona. Al recibirlo, escaneas el código del vendedor.</p>
            <ZonaDeEntrega d={d} propia={propia} />
          </section>
        </div>


        {/* Columna izquierda en escritorio, debajo de la galería (ver CSS). */}
        <section className="detalle__descripcion" aria-labelledby="desc-t">
          <h2 id="desc-t">Descripción del producto</h2>
          <p>{d.descripcion}</p>
        </section>

        <section className="detalle__ficha" aria-labelledby="ficha-t">
          <h2 id="ficha-t">Características</h2>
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
  )
}

/** Título, precio, estado y dónde se entrega. */
function Resumen({ d, propia }: Readonly<{ d: Detalle; propia: boolean }>) {
  return (
    <section className="detalle__tarjeta detalle__resumen" aria-labelledby="titulo-t">
      {propia && <p className="detalle__rotulo">Tu publicación</p>}
      <h1 id="titulo-t" className="detalle__titulo">
        {d.titulo}
      </h1>
      <p className="detalle__precio">
        <b>{formatoPrecio(d.precio)}</b>
        <span>COP{d.negociable && ' · Negociable'}</span>
      </p>
      <span className="detalle__estado">{d.estado}</span>
      <LineaDeZona d={d} />
    </section>
  )
}

/** Quién vende: lleva a su perfil público. A otra persona también se le puede reportar desde aquí. */
function Vendedor({ vendedor: v, propia }: Readonly<{ vendedor: Detalle['vendedor']; propia: boolean }>) {
  const ciudad = v.ciudad ? nombreCiudad(v.ciudad) : 'Vendedor'
  return (
    <div className="detalle__vendedor">
      <Link to={propia ? '/perfil' : `/vendedor/${v.id}`} className="vendedor">
        <span className="vendedor__avatar">
          <Avatar nombre={v.nombre} foto={v.foto} />
        </span>
        <span className="vendedor__datos">
          <b>{propia ? `${v.nombre} (tú)` : v.nombre}</b>
          <small>{propia ? 'Ver perfil' : ciudad}</small>
          {!propia && v.reputacion?.promedio != null && (
            <small>
              ★ {formatoEstrellas(v.reputacion.promedio)} · {v.reputacion.total}{' '}
              {v.reputacion.total === 1 ? 'reseña' : 'reseñas'}
            </small>
          )}
        </span>
        <IconChevronRight className="vendedor__flecha" />
      </Link>
      {!propia && (
        <Reportar objetivo={{ tipo: 'usuario', id: v.id }} className="reportar-enlace">
          <IconFlag />
          Reportar usuario
        </Reportar>
      )}
    </div>
  )
}
