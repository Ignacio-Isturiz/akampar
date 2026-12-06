import { useEffect, useRef, useState } from 'react'
import encontrar from '../assets/img/bienvenida-encontrar.webp'
import negociar from '../assets/img/bienvenida-negociar.webp'
import vender from '../assets/img/bienvenida-vender.webp'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { debeVerBienvenida, marcarBienvenida } from '../lib/instalacion'
import { Logo } from './Logo'

const PANTALLAS = [
  {
    imagen: encontrar,
    titulo: 'Encuentra equipo cerca de ti',
    texto: 'Bicicletas, carpas, botas y mucho más, de deportistas de tu ciudad.',
  },
  {
    imagen: vender,
    titulo: 'Vende en minutos',
    texto: 'Toma unas fotos, pon tu precio y publica. Te ayudamos a llenar la ficha.',
  },
  {
    imagen: negociar,
    titulo: 'Negocia con confianza',
    texto: 'Chatea, recibe ofertas y acuerda la entrega sin salir de Akampar.',
  },
]

/** Tres pantallas que se ven solo la primera vez que se abre la app instalada. */
export function Bienvenida() {
  const [visible, setVisible] = useState(debeVerBienvenida)
  const [actual, setActual] = useState(0)
  const pista = useRef<HTMLDivElement>(null)
  const seguir = useRef<HTMLButtonElement>(null)
  const quieto = usePrefersReducedMotion()

  // Foco dentro del diálogo al abrirse y la página de atrás quieta mientras se ve.
  useEffect(() => {
    if (!visible) return
    seguir.current?.focus()
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previo
    }
  }, [visible])

  if (!visible) return null

  const terminar = () => {
    marcarBienvenida()
    setVisible(false)
  }
  const ir = (n: number) => {
    const ancho = pista.current?.clientWidth ?? 0
    pista.current?.scrollTo({ left: n * ancho, behavior: quieto ? 'auto' : 'smooth' })
    setActual(n)
  }
  const alDeslizar = () => {
    const el = pista.current
    if (el?.clientWidth) setActual(Math.round(el.scrollLeft / el.clientWidth))
  }
  const ultima = actual === PANTALLAS.length - 1

  return (
    <div
      className="bienvenida"
      role="dialog"
      aria-modal="true"
      aria-label="Bienvenida a Akampar"
      onKeyDown={(e) => e.key === 'Escape' && terminar()}
    >
      <div className="bienvenida__arriba">
        <Logo />
        <button type="button" className="bienvenida__saltar" onClick={terminar}>
          Saltar
        </button>
      </div>
      <div className="bienvenida__pista" ref={pista} onScroll={alDeslizar}>
        {PANTALLAS.map((p, n) => (
          <section key={p.titulo} className="bienvenida__pantalla" aria-hidden={n !== actual}>
            <img src={p.imagen} alt="" width={720} height={720} decoding="async" />
            <h2>{p.titulo}</h2>
            <p>{p.texto}</p>
          </section>
        ))}
      </div>
      <div className="bienvenida__abajo">
        <div className="bienvenida__puntos" aria-hidden>
          {PANTALLAS.map((p, n) => (
            <span key={p.titulo} className={n === actual ? 'activo' : ''} />
          ))}
        </div>
        <button ref={seguir} type="button" className="btn bienvenida__seguir" onClick={() => (ultima ? terminar() : ir(actual + 1))}>
          {ultima ? 'Empezar' : 'Siguiente'}
        </button>
      </div>
    </div>
  )
}
