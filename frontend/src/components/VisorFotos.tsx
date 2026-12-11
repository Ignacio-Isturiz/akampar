import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useEvento } from '../hooks/useEvento'
import { useGestosZoom } from '../hooks/useGestosZoom'
import { cerrarConAtras } from '../lib/botonAtras'
import { IconArrowLeft, IconArrowRight, IconClose } from './Icons'
import { Imagen } from './Imagen'

type Props = {
  fotos: string[]
  titulo: string
  inicial: number
  /** Avisa a la galería qué foto quedó elegida, para volver a ella al cerrar. */
  onCambiar: (i: number) => void
  onCerrar: () => void
}

/**
 * Visor de fotos. En el teléfono ocupa toda la pantalla con las miniaturas abajo; en escritorio es
 * una ventana con la foto grande y, a la derecha, el título y las miniaturas. Pellizcar o tocar dos
 * veces amplía; deslizar o las flechas cambian de foto; Escape, la X o tocar fuera cierran.
 */
export function VisorFotos({ fotos, titulo, inicial, onCambiar, onCerrar }: Props) {
  const [actual, setActual] = useState(inicial)
  const total = fotos.length
  const cerrar = useRef<HTMLButtonElement>(null)
  const fondo = useRef<HTMLDivElement>(null)
  useEvento(fondo, 'click', (e) => e.target === e.currentTarget && onCerrar())

  const gestos = useGestosZoom((paso) => ir(actual + paso))
  function ir(i: number) {
    const siguiente = (i + total) % total
    setActual(siguiente)
    onCambiar(siguiente)
    gestos.reiniciar()
  }
  const { vista, arrastre } = gestos

  const alCerrar = useEffectEvent(() => onCerrar())
  const alTeclear = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape') onCerrar()
    else if (e.key === 'ArrowRight' && total > 1) ir(actual + 1)
    else if (e.key === 'ArrowLeft' && total > 1) ir(actual - 1)
  })

  // Mientras está abierto la página de atrás no se desplaza ni recibe foco; al cerrar, el foco vuelve.
  useEffect(() => {
    const raiz = document.getElementById('root')
    const antes = document.body.style.overflow
    const previo = document.activeElement as HTMLElement | null
    document.body.style.overflow = 'hidden'
    if (raiz) raiz.inert = true
    document.addEventListener('keydown', alTeclear)
    // En Android, «atrás» cierra el visor en vez de salir de la publicación.
    const quitarAtras = cerrarConAtras(alCerrar)
    cerrar.current?.focus()
    return () => {
      quitarAtras()
      document.removeEventListener('keydown', alTeclear)
      if (raiz) raiz.inert = false
      document.body.style.overflow = antes
      previo?.focus()
    }
  }, [])

  const ampliada = vista.escala > 1
  const transformacion = ampliada
    ? `translate(${vista.x}px, ${vista.y}px) scale(${vista.escala})`
    : `translateX(${arrastre}px)`

  return createPortal(
    <div ref={fondo} className="visor">
      <dialog className="visor__hoja" open aria-modal="true" aria-label={`Fotos de ${titulo}`}>
        <header className="visor__cabecera">
          <button ref={cerrar} type="button" className="visor__cerrar" aria-label="Cerrar fotos" onClick={onCerrar}>
            <IconClose />
          </button>
          <span className="visor__cuenta" aria-live="polite">
            {actual + 1} / {total}
          </span>
        </header>

        <div className="visor__cuerpo">
          <div
            className={`visor__escenario${ampliada ? ' visor__escenario--ampliada' : ''}`}
            {...gestos.manejadores}
            onDoubleClick={(e) => e.preventDefault()}
          >
            <img
              key={fotos[actual]}
              src={fotos[actual]}
              alt={`${titulo}, foto ${actual + 1} de ${total}`}
              draggable={false}
              style={{ transform: transformacion, transition: arrastre ? 'none' : undefined }}
            />
            {total > 1 && (
              <>
                <button type="button" className="visor__flecha visor__flecha--antes" aria-label="Foto anterior" onClick={() => ir(actual - 1)}>
                  <IconArrowLeft />
                </button>
                <button type="button" className="visor__flecha visor__flecha--despues" aria-label="Foto siguiente" onClick={() => ir(actual + 1)}>
                  <IconArrowRight />
                </button>
              </>
            )}
            <p className="visor__ayuda" aria-hidden>
              <span className="solo-movil">Toca dos veces o pellizca para {ampliada ? 'alejar' : 'ampliar'}</span>
              <span className="solo-web">Doble clic para {ampliada ? 'alejar' : 'ampliar'}</span>
            </p>
          </div>

          <aside className="visor__lado">
            <h2 className="visor__titulo">{titulo}</h2>
            {total > 1 && (
              <ul className="visor__miniaturas">
                {fotos.map((f, i) => (
                  <li key={f}>
                    <button type="button" className={i === actual ? 'activa' : ''} aria-label={`Ver foto ${i + 1}`} aria-pressed={i === actual} onClick={() => ir(i)}>
                      <Imagen src={f} alt="" width={96} height={96} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </aside>
        </div>
      </dialog>
    </div>,
    document.body,
  )
}
