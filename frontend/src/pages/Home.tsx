import { Link } from 'react-router'
import { BannerInicio } from '../components/BannerInicio'
import { BannerPromo, FilaColecciones } from '../components/Banners'
import { Listados } from '../components/Listados'
import { DUO, TARJETAS } from '../data/banners'
import { CATEGORIAS, PORTADA } from '../data/mock'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useDragScroll } from '../hooks/useDragScroll'
import { Imagen } from '../components/Imagen'

export function Home() {
  useDocumentTitle('Akampar · Compra, vende y negocia equipo outdoor')
  const filaCategorias = useDragScroll<HTMLUListElement>()

  return (
    <>
      <div className="inicio-banda">
        <section className="inicio-hero contenedor" aria-labelledby="inicio-titulo">
          <h1 id="inicio-titulo" className="sr-only">
            Equipo outdoor para tu próxima aventura
          </h1>
          <BannerInicio diapositivas={PORTADA} categorias={CATEGORIAS} />
        </section>
      </div>

      <section className="contenedor bloque" aria-labelledby="categorias-titulo">
        <div className="bloque__cabeza">
          <h2 id="categorias-titulo">Categorías</h2>
        </div>
        <ul ref={filaCategorias} className="categorias">
          {CATEGORIAS.map((c) => (
            <li key={c.slug}>
              <Link to={`/categoria/${c.slug}`} className="categoria" draggable={false}>
                <Imagen src={c.icono} alt="" width={120} height={120} draggable={false} />
                <span>{c.nombre}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="contenedor bloque" aria-label="Publicaciones">
        <Listados />
      </section>

      <section className="contenedor bloque" aria-labelledby="colecciones-titulo">
        <div className="bloque__cabeza">
          <h2 id="colecciones-titulo">Compra por colección</h2>
        </div>
        <FilaColecciones tarjetas={TARJETAS} />
      </section>

      <section className="contenedor bloque promo-duo" aria-label="Destacados">
        {DUO.map((b) => (
          <BannerPromo key={b.id} banner={b} variante="medio" />
        ))}
      </section>
    </>
  )
}
