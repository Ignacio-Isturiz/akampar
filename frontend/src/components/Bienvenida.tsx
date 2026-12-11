import { App } from '@capacitor/app'
import { useEffect, useRef, useState } from 'react'
import encontrar from '../assets/img/bienvenida-encontrar.webp'
import negociar from '../assets/img/bienvenida-negociar.webp'
import vender from '../assets/img/bienvenida-vender.webp'
import { useEvento } from '../hooks/useEvento'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { cerrarConAtras } from '../lib/botonAtras'
import { debeVerBienvenida, marcarBienvenida, vioBienvenida } from '../lib/instalacion'
import { PasoOrigen } from './bienvenida/PasoOrigen'
import { PasoUbicacion } from './bienvenida/PasoUbicacion'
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

type Paso = 'presentacion' | 'ubicacion' | 'origen'
const ANTERIOR = { ubicacion: 'presentacion', origen: 'ubicacion' } as const

/**
 * Tres pantallas de presentación, la ubicación y de dónde llegó la persona. Cuándo salen lo decide
 * `debeVerBienvenida`; la pregunta del origen se hace una sola vez por instalación.
 */
export function Bienvenida({ conSesion = false, alTerminar }: Readonly<{ conSesion?: boolean; alTerminar?: () => void }>) {
  const [visible, setVisible] = useState(() => debeVerBienvenida(conSesion))
  const [preguntarOrigen] = useState(() => !vioBienvenida())
  const [paso, setPaso] = useState<Paso>('presentacion')
  const dialogo = useRef<HTMLDialogElement>(null)

  // Foco dentro del diálogo en cada paso y la página de atrás quieta mientras se ve.
  useEffect(() => {
    if (visible) dialogo.current?.querySelector<HTMLElement>('.bienvenida__abajo button')?.focus()
  }, [visible, paso])

  // «Atrás» de Android retrocede un paso; en el primero sale de la app.
  useEffect(() => {
    if (!visible) return
    return cerrarConAtras(() => (paso === 'presentacion' ? void App.exitApp() : setPaso(ANTERIOR[paso])))
  }, [visible, paso])

  useEffect(() => {
    if (!visible) return
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previo
    }
  }, [visible])

  // Escape solo se salta la presentación.
  useEvento(dialogo, 'keydown', (e) => e.key === 'Escape' && paso === 'presentacion' && setPaso('ubicacion'))

  if (!visible) return null

  const terminar = () => {
    marcarBienvenida()
    setVisible(false)
    alTerminar?.()
  }
  // «Saltar» y Escape solo se saltan la presentación: el permiso de ubicación siempre se explica.
  const alUbicacion = () => setPaso('ubicacion')

  return (
    <dialog ref={dialogo} className="bienvenida" open aria-modal="true" aria-label="Bienvenida a Akampar">
      <div className="bienvenida__arriba">
        <Logo />
        {paso === 'presentacion' && (
          <button type="button" className="bienvenida__saltar" onClick={alUbicacion}>
            Saltar
          </button>
        )}
      </div>
      {paso === 'presentacion' && <Presentacion alTerminar={alUbicacion} />}
      {paso === 'ubicacion' && <PasoUbicacion alSeguir={() => (preguntarOrigen ? setPaso('origen') : terminar())} />}
      {paso === 'origen' && <PasoOrigen alSeguir={terminar} />}
    </dialog>
  )
}

function Presentacion({ alTerminar }: Readonly<{ alTerminar: () => void }>) {
  const [actual, setActual] = useState(0)
  const pista = useRef<HTMLDivElement>(null)
  const quieto = usePrefersReducedMotion()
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
    <>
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
        <button type="button" className="btn bienvenida__seguir" onClick={() => (ultima ? alTerminar() : ir(actual + 1))}>
          {ultima ? 'Empezar' : 'Siguiente'}
        </button>
      </div>
    </>
  )
}
