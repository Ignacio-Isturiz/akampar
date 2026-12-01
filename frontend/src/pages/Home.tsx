import { Link } from 'react-router'
import { HexCarousel } from '../components/HexCarousel'
import { IconArrowRight } from '../components/Icons'
import { Listados } from '../components/Listados'
import { CATEGORIAS, COLECCIONES } from '../data/mock'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { useDragScroll } from '../hooks/useDragScroll'

export function Home() {
  useDocumentTitle('Akampar · Compra, vende y negocia equipo outdoor usado')
  const filaCategorias = useDragScroll<HTMLUListElement>()

  return (
    <>
      <div className="inicio-banda">
        <section className="inicio-hero contenedor" aria-labelledby="inicio-titulo">
          <div className="inicio-hero__texto">
            <span className="sello">Compra · Vende · Negocia</span>
            <h1 id="inicio-titulo">Equipo outdoor de segunda para tu próxima aventura</h1>
            <p>
              Bicicletas, carpas, botas y más, de personas cerca de ti. Haz una oferta y negocia el precio desde el
              chat.
            </p>
            <div className="inicio-hero__acciones">
              <Link to="/buscar" className="btn">
                Explorar equipo <IconArrowRight />
              </Link>
              <Link to="/publicar" className="btn btn--contorno">
                Vender lo que no uso
              </Link>
            </div>
          </div>
          <div className="inicio-hero__carrusel">
            <HexCarousel colecciones={COLECCIONES} />
          </div>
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
                <img src={c.icono} alt="" width={120} height={120} loading="lazy" draggable={false} />
                <span>{c.nombre}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="contenedor bloque" aria-label="Publicaciones">
        <Listados />
      </section>
    </>
  )
}
