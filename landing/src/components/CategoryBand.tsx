import { img } from '../images'

const CATEGORIAS = [
  { nombre: 'Fútbol y equipo', icono: img.iconFutbol },
  { nombre: 'Tiro deportivo', icono: img.iconTiro },
  { nombre: 'Ciclismo', icono: img.iconCiclismo },
  { nombre: 'Running', icono: img.iconRunning },
  { nombre: 'Gimnasio', icono: img.iconGimnasio },
  { nombre: 'Acuáticos', icono: img.iconAcuaticos },
  { nombre: 'Montaña y camping', icono: img.iconMontana },
  { nombre: 'Raqueta', icono: img.iconRaqueta },
  { nombre: 'Patinaje', icono: img.iconPatinaje },
  { nombre: 'Combate', icono: img.iconCombate },
  { nombre: 'Invierno', icono: img.iconInvierno },
]

/** Cinta verde de categorías en movimiento continuo (se detiene con reduced-motion). */
export function CategoryBand() {
  const fila = (copia: boolean) => (
    <ul className="cinta__fila" aria-hidden={copia || undefined}>
      {CATEGORIAS.map((c) => (
        <li key={c.nombre} className="cinta__chip">
          <img src={c.icono} alt="" width={40} height={40} loading="lazy" />
          {c.nombre}
        </li>
      ))}
    </ul>
  )

  return (
    <div className="cinta" role="region" aria-label="Categorías de equipo">
      <div className="cinta__pista">
        {fila(false)}
        {fila(true)}
      </div>
    </div>
  )
}
