import { Link } from 'react-router'
import { formatoPrecio, type Publicacion } from '../data/mock'
import { BotonFavorito } from './BotonFavorito'
import { Imagen } from './Imagen'

type Props = {
  p: Publicacion
  /** «distancia» (En tu zona) o «ciudad» (Explora más) */
  lugar?: 'distancia' | 'ciudad'
  /** Etiqueta sobre la foto (p. ej. «Envío», «Negociable») */
  etiqueta?: string
}

/** Tarjeta de producto: foto recortada sobre bandas diagonales, precio grande, estado y distancia o ciudad. */
export function ListingCard({ p, lugar = 'distancia', etiqueta }: Props) {
  return (
    <article className="producto">
      <Link to={`/publicacion/${p.id}`} className="producto__enlace">
        <div className={`producto__foto producto__foto--${p.banda}`}>
          <Imagen src={p.foto} alt="" width={400} height={300} />
          {etiqueta && <span className="producto__etiqueta">{etiqueta}</span>}
        </div>
        <h3 className="producto__titulo">{p.titulo}</h3>
        <p className="producto__precio">{formatoPrecio(p.precio)}</p>
        <p className="producto__meta">
          {p.estado} · {lugar === 'distancia' ? `${p.km} km` : p.ciudad}
        </p>
      </Link>
      <BotonFavorito id={p.id} titulo={p.titulo} />
    </article>
  )
}
