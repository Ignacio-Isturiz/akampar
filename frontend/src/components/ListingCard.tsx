import { Link } from 'react-router'
import { formatoPrecio } from '../data/mock'
import { useZonaActiva } from '../hooks/useZonaActiva'
import type { Tarjeta } from '../lib/publicaciones'
import { lineaDeLugar } from '../lib/zona'
import { BotonFavorito } from './BotonFavorito'
import { Imagen } from './Imagen'

type Props = {
  p: Tarjeta
  /** Etiqueta sobre la foto (p. ej. «Negociable») */
  etiqueta?: string
  /** Para una publicación que ya nadie ve (oculta): no tiene sentido guardarla. */
  sinFavorito?: boolean
}

/** Tarjeta de publicación: foto real del vendedor, precio grande, estado y dónde está (zona aproximada). */
export function ListingCard({ p, etiqueta, sinFavorito }: Readonly<Props>) {
  const { zona } = useZonaActiva()
  return (
    <article className="producto">
      <Link to={`/publicacion/${p.id}`} className="producto__enlace">
        <div className={p.recorte ? `producto__foto producto__foto--${p.tono}` : 'producto__foto producto__foto--real'}>
          {p.recorte || p.foto ? <Imagen src={p.recorte ?? p.foto ?? ''} alt="" width={400} height={300} /> : <span className="producto__sin-foto">Sin foto</span>}
          {etiqueta && <span className="producto__etiqueta">{etiqueta}</span>}
        </div>
        <h3 className="producto__titulo">{p.titulo}</h3>
        <p className="producto__precio">{formatoPrecio(p.precio)}</p>
        <p className="producto__meta">
          {p.estado} · {lineaDeLugar(p, zona)}
        </p>
      </Link>
      {!sinFavorito && <BotonFavorito id={p.id} titulo={p.titulo} />}
    </article>
  )
}

/** Marcador de posición mientras llegan las publicaciones. */
export function TarjetaEsqueleto() {
  return (
    <div className="producto producto--esqueleto" aria-hidden>
      <div className="producto__foto producto__foto--real" />
      <span className="esqueleto-linea" />
      <span className="esqueleto-linea esqueleto-linea--corta" />
    </div>
  )
}
