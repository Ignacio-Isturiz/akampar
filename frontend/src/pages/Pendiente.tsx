import { Link } from 'react-router'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

type Props = { titulo: string; descripcion: string }

/** Pantalla provisional para las rutas que aún no se construyen. */
export function Pendiente({ titulo, descripcion }: Readonly<Props>) {
  useDocumentTitle(`${titulo} · Akampar`)
  return (
    <section className="contenedor pendiente" aria-labelledby="pendiente-titulo">
      <div className="pendiente__tarjeta">
        <span className="sello">Muy pronto</span>
        <h1 id="pendiente-titulo">{titulo}</h1>
        <p>{descripcion}</p>
        <Link to="/" className="btn">
          Volver al inicio
        </Link>
      </div>
    </section>
  )
}

export function NoEncontrada() {
  useDocumentTitle('Página no encontrada · Akampar')
  return (
    <section className="contenedor pendiente" aria-labelledby="pendiente-titulo">
      <div className="pendiente__tarjeta">
        <span className="sello sello--fogata">404</span>
        <h1 id="pendiente-titulo">Este sendero no lleva a ninguna parte</h1>
        <p>La página que buscas no existe o cambió de lugar.</p>
        <Link to="/" className="btn">
          Volver al inicio
        </Link>
      </div>
    </section>
  )
}

/** Pantalla amable si algo falla al cargar una ruta (errorElement del router). */
export function ErrorRuta() {
  useDocumentTitle('Algo salió mal · Akampar')
  return (
    <section className="contenedor pendiente" aria-labelledby="pendiente-titulo">
      <div className="pendiente__tarjeta">
        <span className="sello sello--fogata">Ups</span>
        <h1 id="pendiente-titulo">Algo salió mal en el camino</h1>
        <p>No pudimos mostrar esta pantalla. Revisa tu conexión e inténtalo de nuevo.</p>
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          Reintentar
        </button>
      </div>
    </section>
  )
}
