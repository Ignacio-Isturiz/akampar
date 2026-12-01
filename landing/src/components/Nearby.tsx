import { APP_URL } from '../config'
import { img } from '../images'
import { IconArrowRight, IconPin } from './Icons'

const PRODUCTOS = [
  { nombre: 'Botas de montaña T. 42', precio: '$320.000', km: 2, foto: img.prodBotas, banda: 'naranja' },
  { nombre: 'Bicicleta MTB GW Zeta', precio: '$1.200.000', km: 3, foto: img.prodBici, banda: 'verde' },
  { nombre: 'Mochila trekking 50 L', precio: '$280.000', km: 1, foto: img.prodMochila, banda: 'verde' },
  { nombre: 'Carpa domo 4 personas', precio: '$450.000', km: 5, foto: img.prodCarpa, banda: 'naranja' },
] as const

export function Nearby() {
  return (
    <section id="cerca" className="seccion cerca" aria-labelledby="cerca-titulo">
      <div className="contenedor cerca__grid">
        <div>
          <span className="eyebrow eyebrow--claro">Cerca de ti</span>
          <h2 id="cerca-titulo" className="titulo-seccion">
            Equipo a pocos kilómetros, listo para salir
          </h2>
          <p className="texto-seccion">
            Ve primero lo que está en tu barrio. Recoge en persona el mismo día o pide envío si está más lejos.
          </p>
          <a href={APP_URL} className="btn btn--fogata cerca__cta">
            Ver qué hay cerca <IconArrowRight />
          </a>
        </div>

        <ul className="cerca__productos" aria-label="Ejemplos de artículos cerca">
          {PRODUCTOS.map((p) => (
            <li key={p.nombre} className="producto">
              <div className={`producto__foto producto__foto--${p.banda}`}>
                <span className="producto__km">
                  <IconPin /> {p.km} km
                </span>
                <img src={p.foto} alt="" loading="lazy" width={400} height={300} />
              </div>
              <h3 className="producto__nombre">{p.nombre}</h3>
              <p className="producto__precio">{p.precio}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
