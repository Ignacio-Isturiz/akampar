import { Estado } from '../components/Estado'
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
    <section className="contenedor">
      <Estado nivel="h1" foto="mapa" titulo="Este sendero no lleva a ninguna parte" texto="La página que buscas no existe o cambió de lugar.">
        <Link to="/" className="btn">
          Volver al inicio
        </Link>
        <Link to="/buscar" className="btn btn--contorno">
          Ver la tienda
        </Link>
      </Estado>
    </section>
  )
}

/** La publicación se vendió, se pausó o se borró. */
export function NoDisponible() {
  useDocumentTitle('Publicación no disponible · Akampar')
  return (
    <section className="contenedor">
      <Estado nivel="h1" foto="huellas" titulo="Este artículo ya no está" texto="Puede que ya se haya vendido o que su dueño lo haya retirado.">
        <Link to="/buscar" className="btn">
          Ver otros artículos
        </Link>
        <Link to="/" className="btn btn--contorno">
          Volver al inicio
        </Link>
      </Estado>
    </section>
  )
}

/** Pantalla amable si algo falla al cargar una ruta (errorElement del router). */
export function ErrorRuta() {
  useDocumentTitle('Algo salió mal · Akampar')
  const sinRed = !navigator.onLine
  return (
    <section className="contenedor">
      <Estado
        nivel="h1"
        alerta
        foto={sinRed ? 'senal' : 'carpa'}
        titulo={sinRed ? 'Nos quedamos sin señal' : 'Algo salió mal en el camino'}
        texto="No pudimos mostrar esta pantalla. Revisa tu conexión e inténtalo de nuevo."
      >
        <button type="button" className="btn" onClick={() => window.location.reload()}>
          Reintentar
        </button>
      </Estado>
    </section>
  )
}
