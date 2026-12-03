import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { BotonFavorito } from '../components/BotonFavorito'
import { IconArrowLeft, IconCheck, IconChevronRight, IconStar, IconUser } from '../components/Icons'
import { buscarDetalle, formatoPrecio } from '../data/mock'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { NoEncontrada } from './Pendiente'
import { Imagen } from '../components/Imagen'

/** Detalle del producto: foto grande mejorada con IA y miniaturas con las fotos reales del vendedor. */
export function Publicacion() {
  const { id = '' } = useParams()
  const d = buscarDetalle(id)
  // null = foto mejorada con IA; número = índice de la foto real elegida
  const [actual, setActual] = useState<number | null>(null)
  useDocumentTitle(d ? `${d.publicacion.titulo} · Akampar` : 'Publicación · Akampar')

  if (!d) return <NoEncontrada />
  const { publicacion: p, vendedor: v } = d

  const ia = actual === null
  const src = ia ? d.fotoIA : d.fotosReales[actual]
  const total = d.fotosReales.length + 1
  const posicion = ia ? 0 : actual + 1

  return (
    <div className="contenedor detalle">
      <nav className="detalle__migas" aria-label="Ruta">
        <Link to="/" className="detalle__atras" aria-label="Volver">
          <IconArrowLeft />
        </Link>
        <Link to="/">Inicio</Link>
        <span aria-hidden>/</span>
        <Link to={`/categoria/${d.categoria.slug}`}>{d.categoria.nombre}</Link>
        <span aria-hidden>/</span>
        <b>{p.titulo}</b>
      </nav>

      <div className="detalle__grid">
        <section className="galeria" aria-label="Fotos del producto">
          <div className={`galeria__principal producto__foto--${p.banda}${ia ? '' : ' galeria__principal--real'}`}>
            <div className="galeria__progreso" aria-hidden>
              {Array.from({ length: total }, (_, i) => (
                <span key={i} className={i === posicion ? 'activo' : ''} />
              ))}
            </div>
            <span className="galeria__sello">{ia ? 'Mejorada con IA' : 'Foto real'}</span>
            <BotonFavorito id={p.id} className="galeria__favorito" />
            <Imagen key={src} src={src} alt={ia ? p.titulo : `${p.titulo}, foto real ${actual + 1}`} width={800} height={600} prioridad />

            <ul className="galeria__miniaturas">
              {d.fotosReales.map((f, i) => (
                <li key={i}>
                  <button
                    type="button"
                    className={i === actual ? 'activa' : ''}
                    aria-label={`Ver foto real ${i + 1}`}
                    aria-pressed={i === actual}
                    onClick={() => setActual(i === actual ? null : i)}
                  >
                    <Imagen src={f} alt="" width={96} height={96} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <p className="galeria__nota">La foto grande está mejorada con IA. Toca una miniatura para ver la foto real del vendedor.</p>
        </section>

        <div className="detalle__info">
          <h1 className="detalle__titulo">{p.titulo}</h1>
          <div className="detalle__precio">
            <p>{formatoPrecio(p.precio)}</p>
            <ul className="detalle__etiquetas">
              {d.etiquetas.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>

          <div className="detalle__acciones">
            <Link to={`/publicacion/${p.id}/oferta`} className="btn btn--fogata">
              Hacer oferta
            </Link>
            <Link to="/chat" className="btn btn--contorno">
              Chat con el vendedor
            </Link>
          </div>

          <Link to="/perfil" className="vendedor">
            <span className="vendedor__avatar">
              <IconUser />
            </span>
            <span className="vendedor__datos">
              <b>
                {v.nombre}
                {v.verificado && <IconCheck className="vendedor__ok" aria-label="Verificado" />}
              </b>
              <small>
                <IconStar /> {String(v.calificacion).replace('.', ',')} · {v.ventas} ventas · {v.ciudad}
              </small>
            </span>
            <IconChevronRight className="vendedor__flecha" />
          </Link>

          <section className="detalle__ficha" aria-labelledby="ficha-t">
            <h2 id="ficha-t">Detalles</h2>
            <dl>
              {d.ficha.map(([k, val]) => (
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
