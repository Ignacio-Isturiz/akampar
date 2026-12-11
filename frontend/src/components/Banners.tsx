import { Link } from 'react-router'
import type { Banner, TarjetaColeccion } from '../data/banners'
import { useDragScroll } from '../hooks/useDragScroll'
import { IconArrowRight } from './Icons'
import { Imagen } from './Imagen'

/** Banner con foto y texto encima; todo el bloque es un solo enlace. */
export function BannerPromo({ banner, variante }: Readonly<{ banner: Banner; variante: 'ancho' | 'medio' }>) {
  return (
    <Link to={banner.a} className={`promo promo--${variante}${banner.claro ? ' promo--claro' : ''}`} draggable={false}>
      <Imagen src={banner.foto} alt="" draggable={false} style={{ objectPosition: banner.foco }} />
      <span className="promo__texto">
        <strong>{banner.titulo}</strong>
        {banner.texto && <span>{banner.texto}</span>}
        <span className="promo__accion">
          {banner.accion}
          <IconArrowRight />
        </span>
      </span>
    </Link>
  )
}

/** Fila de tarjetas verticales: se desliza en móvil y reparte el ancho en web. */
export function FilaColecciones({ tarjetas }: Readonly<{ tarjetas: TarjetaColeccion[] }>) {
  const fila = useDragScroll<HTMLUListElement>()
  return (
    <ul ref={fila} className="colecciones">
      {tarjetas.map((t) => (
        <li key={t.id}>
          <Link to={t.a} className={`coleccion coleccion--${t.tinta}`} style={{ backgroundColor: t.fondo }} draggable={false}>
            <strong>{t.titulo}</strong>
            <Imagen src={t.foto} alt="" draggable={false} />
          </Link>
        </li>
      ))}
    </ul>
  )
}
