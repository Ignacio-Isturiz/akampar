import { img } from '../images'

// Capturas reales de la app (390 × 807 a 2x). Si cambia el diseño de frontend/, hay que volver a tomarlas.
const PANTALLAS = [
  { posicion: 'izq', src: img.pantallaDetalle },
  { posicion: 'centro', src: img.pantallaInicio },
  { posicion: 'der', src: img.pantallaChat },
]

/** Tres pantallas de la app: detalle, inicio y chat. */
export function PhoneMockups() {
  return (
    <section className="telefonos" aria-labelledby="telefonos-titulo">
      <h2 id="telefonos-titulo" className="sr-only">
        Así se ve la app
      </h2>
      <p className="sr-only">
        Detalle de una bicicleta en venta, inicio con categorías y un chat donde se negocia el precio.
      </p>
      <div className="telefonos__fila" aria-hidden>
        {PANTALLAS.map((p) => (
          <div key={p.posicion} className={`telefono telefono--${p.posicion}`}>
            <div className="telefono__pantalla">
              <div className="telefono__estado">
                <span>9:41</span>
                <i />
              </div>
              <img src={p.src} alt="" loading="lazy" width={780} height={1614} />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}
