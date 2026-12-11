import { useEffect, useEffectEvent, useRef, type CSSProperties, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'
import { useEvento } from '../hooks/useEvento'
import { cerrarConAtras } from '../lib/botonAtras'

// Hojas abiertas, de abajo arriba (una suspensión puede llegar con otra hoja puesta).
const abiertas: symbol[] = []
let desplazamientoPrevio = ''

type Props = {
  /** id del título del diálogo (`aria-labelledby`). */
  tituloId: string
  /** Se llama con Escape, «atrás» de Android o un toque fuera de la hoja. */
  alCerrar: () => void
  /** Si un toque fuera debe hacer otra cosa que cerrar (p. ej. no perder lo escrito). */
  alTocarFuera?: () => void
  /** id del texto que explica el diálogo (`aria-describedby`), si lo hay. */
  descripcionId?: string
  /** `alertdialog` para avisos que la persona debe leer (una sanción). */
  rol?: 'dialog' | 'alertdialog'
  /** Al cambiar, el foco vuelve al elemento marcado con `data-foco` (útil en flujos por pasos). */
  paso?: string
  /** A dónde vuelve el foco al cerrar. Sin él, a lo enfocado al abrir (Safari no enfoca un botón al tocarlo). */
  volverA?: RefObject<HTMLElement | null>
  /** Clase y estilo del fondo, para hojas con otro aspecto (el recorrido guiado). */
  clase?: string
  estilo?: CSSProperties
  /** Se dibuja detrás de la hoja (lo que se ilumina). */
  fondo?: ReactNode
  children: ReactNode
}

/**
 * Hoja inferior en móvil y diálogo centrado en escritorio. Mientras está abierta, la página de atrás
 * no se desplaza ni recibe foco (ni con Tab ni con el lector de pantalla); al cerrarse, el foco vuelve
 * a donde estaba. Se monta solo cuando debe verse.
 */
export function HojaModal(props: Props) {
  const { tituloId, descripcionId, alCerrar, alTocarFuera = alCerrar, rol = 'dialog', paso, volverA, clase, estilo, fondo, children } = props
  const hoja = useRef<HTMLDivElement>(null)
  const exterior = useRef<HTMLDivElement>(null)
  useEvento(exterior, 'click', (e) => e.target === e.currentTarget && alTocarFuera())
  const cerrar = useEffectEvent(() => alCerrar())
  const focoPrevio = useEffectEvent(
    () => volverA?.current ?? (document.activeElement instanceof HTMLElement ? document.activeElement : null),
  )
  const alTeclear = useEffectEvent((e: KeyboardEvent) => {
    if (e.key === 'Escape') alCerrar()
  })

  useEffect(() => {
    const raiz = document.getElementById('root')
    const esta = Symbol('hoja')
    const previo = focoPrevio()
    if (!abiertas.length) desplazamientoPrevio = document.body.style.overflow
    abiertas.push(esta)
    document.body.style.overflow = 'hidden'
    if (raiz) raiz.inert = true
    // Con dos hojas, Escape solo cierra la de arriba.
    const alPulsar = (e: KeyboardEvent) => {
      if (abiertas.at(-1) === esta) alTeclear(e)
    }
    document.addEventListener('keydown', alPulsar)
    // En Android, «atrás» cierra la hoja en vez de salir de la pantalla.
    const quitarAtras = cerrarConAtras(cerrar)
    return () => {
      quitarAtras()
      document.removeEventListener('keydown', alPulsar)
      abiertas.splice(abiertas.indexOf(esta), 1)
      // La página de atrás se libera al cerrarse la última.
      if (!abiertas.length) {
        if (raiz) raiz.inert = false
        document.body.style.overflow = desplazamientoPrevio
      }
      previo?.focus()
    }
  }, [])

  useEffect(() => {
    const destino = hoja.current?.querySelector<HTMLElement>('[data-foco]') ?? hoja.current
    destino?.focus()
  }, [paso])

  return createPortal(
    <div ref={exterior} className={clase ? `reportar-modal ${clase}` : 'reportar-modal'} style={estilo}>
      {fondo}
      <div
        ref={hoja}
        className="reportar-modal__hoja"
        role={rol}
        aria-modal="true"
        aria-labelledby={tituloId}
        aria-describedby={descripcionId}
        tabIndex={-1}
      >
        {children}
      </div>
    </div>,
    document.body,
  )
}
