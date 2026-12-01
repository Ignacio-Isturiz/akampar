import { APP_URL, STATS } from '../config'
import { img } from '../images'
import { IconDownload } from './Icons'

export function Hero() {
  return (
    <section className="hero" aria-labelledby="hero-titulo">
      <img
        className="hero__foto"
        src={img.hero}
        srcSet={`${img.heroMovil} 960w, ${img.hero} 1536w`}
        sizes="100vw"
        width={1536}
        height={1024}
        alt=""
        fetchPriority="high"
        decoding="async"
      />
      <div className="hero__velo" aria-hidden />

      <div className="contenedor hero__contenido">
        <h1 id="hero-titulo" className="hero__titulo">
          El equipo que ya vivió aventuras, listo para <em>la tuya</em>
        </h1>
        <p className="hero__texto">
          Compra y vende bicicletas, carpas, botas y todo tu equipo de montaña con personas cerca de ti.
        </p>
        <div className="hero__acciones">
          <a href="#descargar" className="btn btn--fogata">
            Descargar la app <IconDownload />
          </a>
          <a href={APP_URL} className="btn btn--contorno-claro">
            Explorar equipo
          </a>
        </div>

        <dl className="hero__cifras">
          <div>
            <dt>artículos publicados</dt>
            <dd>{STATS.articulos}</dd>
          </div>
          <div>
            <dt>ciudades</dt>
            <dd>{STATS.ciudades}</dd>
          </div>
          <div>
            <dt>calificación promedio</dt>
            <dd>{STATS.calificacion}</dd>
          </div>
        </dl>
      </div>
    </section>
  )
}
