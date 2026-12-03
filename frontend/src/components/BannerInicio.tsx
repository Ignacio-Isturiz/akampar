import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent, type KeyboardEvent, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Categoria, Diapositiva } from '../data/mock'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { IconArrowRight, IconPause, IconPlay, IconSearch } from './Icons'
import { Imagen } from './Imagen'

const UMBRAL_ARRASTRE = 48 // px para cambiar de diapositiva al soltar
const PAUSA_TRAS_INTERACCION = 8000 // ms sin avanzar solo después de que la persona lo mueve

type Props = {
  diapositivas: Diapositiva[]
  /** Accesos rápidos bajo el buscador (web) */
  categorias: Categoria[]
  /** Tiempo entre cambios automáticos (ms) */
  intervalo?: number
}

/**
 * Portada del inicio. En móvil, solo el banner rectangular; en web, texto y buscador a la
 * izquierda y la foto cuadrada a la derecha. Las fotos pasan una tras otra: avanza solo, se
 * desliza con el dedo, el ratón o el trackpad, y responde a los puntos y al teclado. Se pausa
 * al pasar el ratón, con foco dentro, fuera de pantalla, con «reducir movimiento» o con el
 * botón de pausa (WCAG 2.2.2).
 */
export function BannerInicio({ diapositivas, categorias, intervalo = 4500 }: Props) {
  const n = diapositivas.length
  // `paso` es cuánto se movió en el último cambio: sirve para saber cuáles dan la vuelta
  const [{ activa, paso }, setEstado] = useState({ activa: 0, paso: 0 })
  const [pausaManual, setPausaManual] = useState(false)
  const [ratonEncima, setRatonEncima] = useState(false)
  const [focoDentro, setFocoDentro] = useState(false)
  const [visible, setVisible] = useState(true)
  const [arrastre, setArrastre] = useState(0)
  const [esperaHasta, setEsperaHasta] = useState(0)
  const [consulta, setConsulta] = useState('')
  const navegar = useNavigate()
  const reducido = usePrefersReducedMotion()
  const raiz = useRef<HTMLDivElement>(null)
  const gesto = useRef<{ x: number; y: number; id: number; horizontal: boolean } | null>(null)
  const acabaDeArrastrar = useRef(false)
  const marco = useRef<HTMLDivElement>(null)
  const seguirFoco = useRef(false)

  const autoplay = n > 1 && !pausaManual && !ratonEncima && !focoDentro && visible && !reducido && arrastre === 0

  /** Posición de la diapositiva `i` respecto a la activa `a`, dando la vuelta */
  const desfase = (i: number, a: number) => {
    const mitad = Math.floor(n / 2)
    return ((i - a + n + mitad) % n) - mitad
  }

  const mover = useCallback(
    (destino: (a: number) => number) => {
      setEstado(({ activa: a }) => {
        const nueva = ((destino(a) % n) + n) % n
        const mitad = Math.floor(n / 2)
        return { activa: nueva, paso: ((nueva - a + n + mitad) % n) - mitad }
      })
    },
    [n],
  )

  const ir = (i: number) => {
    if (i === activa) return
    mover(() => i)
    setEsperaHasta(Date.now() + PAUSA_TRAS_INTERACCION)
  }

  // Avance automático: se reprograma en cada cambio, así una acción manual reinicia la cuenta
  useEffect(() => {
    if (!autoplay) return
    const espera = Math.max(intervalo, esperaHasta - Date.now())
    const t = window.setTimeout(() => mover((a) => a + 1), espera)
    return () => window.clearTimeout(t)
  }, [autoplay, activa, intervalo, esperaHasta, mover])

  // Scroll lateral del trackpad / rueda horizontal. Listener nativo no pasivo: con el de React
  // no se puede frenar el gesto «atrás/adelante» del navegador.
  useEffect(() => {
    const el = marco.current
    if (!el) return
    let acumulado = 0
    let bloqueo = 0
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
      e.preventDefault()
      if (Date.now() < bloqueo) return
      acumulado += e.deltaX
      if (Math.abs(acumulado) <= 60) return
      const sentido = Math.sign(acumulado)
      acumulado = 0
      bloqueo = Date.now() + 450
      mover((a) => a + sentido)
      setEsperaHasta(Date.now() + PAUSA_TRAS_INTERACCION)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [mover])

  // Al cambiar con las flechas desde una foto, el foco pasa a la nueva (la anterior sale de pantalla)
  useEffect(() => {
    if (!seguirFoco.current) return
    seguirFoco.current = false
    marco.current?.querySelector<HTMLElement>('.banner__foto:not([aria-hidden])')?.focus({ preventScroll: true })
  }, [activa])

  // Solo avanza si está en pantalla y la pestaña está visible
  useEffect(() => {
    const el = raiz.current
    if (!el) return
    let enPantalla = true
    const actualizar = () => setVisible(enPantalla && document.visibilityState === 'visible')
    const io = new IntersectionObserver(([e]) => {
      enPantalla = e.isIntersecting
      actualizar()
    })
    io.observe(el)
    document.addEventListener('visibilitychange', actualizar)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', actualizar)
    }
  }, [])

  // ---- Deslizar con dedo o ratón (solo gestos horizontales; el vertical hace scroll) ----
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    acabaDeArrastrar.current = false
    gesto.current = { x: e.clientX, y: e.clientY, id: e.pointerId, horizontal: false }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesto.current
    if (!g || g.id !== e.pointerId) return
    // Se soltó el botón fuera del banner: el gesto quedó colgado
    if (e.pointerType === 'mouse' && e.buttons === 0) {
      gesto.current = null
      setArrastre(0)
      return
    }
    const dx = e.clientX - g.x
    const dy = e.clientY - g.y
    if (!g.horizontal) {
      if (Math.abs(dx) > 8 && Math.abs(dx) > Math.abs(dy)) {
        g.horizontal = true
        try {
          e.currentTarget.setPointerCapture(e.pointerId)
        } catch {
          // El puntero ya no está activo: se sigue sin captura
        }
      } else if (Math.abs(dy) > 8) {
        gesto.current = null
        return
      }
    }
    if (g.horizontal) setArrastre(dx)
  }

  const terminarGesto = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesto.current
    gesto.current = null
    if (!g?.horizontal) return
    const dx = e.clientX - g.x
    acabaDeArrastrar.current = true
    setArrastre(0)
    if (dx <= -UMBRAL_ARRASTRE) ir((activa + 1) % n)
    else if (dx >= UMBRAL_ARRASTRE) ir((activa - 1 + n) % n)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') ir((activa + 1) % n)
    else if (e.key === 'ArrowLeft') ir((activa - 1 + n) % n)
    else return
    e.preventDefault()
    seguirFoco.current = (e.target as HTMLElement).classList.contains('banner__foto')
  }

  const buscar = (e: FormEvent) => {
    e.preventDefault()
    const q = consulta.trim()
    navegar(q ? `/buscar?q=${encodeURIComponent(q)}` : '/buscar')
  }

  return (
    <div
      ref={raiz}
      className="portada"
      onPointerEnter={(e) => e.pointerType === 'mouse' && setRatonEncima(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setRatonEncima(false)}
      onFocus={(e) => e.target.matches(':focus-visible, input') && setFocoDentro(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setFocoDentro(false)}
    >
      {/* Columna de texto: solo web */}
      <div className="portada__texto">
        <span className="sello">Compra · Vende · Negocia</span>
        {/* Todos los mensajes ocupan la misma celda: el alto no salta al cambiar */}
        <div className="portada__mensajes">
          {diapositivas.map((d, i) => (
            <div key={d.slug} className="portada__mensaje" data-activa={i === activa || undefined} aria-hidden={i !== activa || undefined}>
              <p className="portada__titulo">
                {d.titulo} <em>{d.destacado}</em>
              </p>
              <p className="portada__detalle">{d.texto}</p>
            </div>
          ))}
        </div>

        <form className="portada__buscador" role="search" onSubmit={buscar}>
          <IconSearch />
          <input
            type="search"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            maxLength={80}
            enterKeyHint="search"
            placeholder="¿Qué necesitas? Carpa, bici, botas…"
            aria-label="Buscar equipo"
          />
          <button type="submit" className="btn">
            Buscar
          </button>
        </form>

        {/* Cinta de categorías: la lista va dos veces para que el giro no tenga costura */}
        <nav className={`portada__cinta${pausaManual ? ' portada__cinta--pausa' : ''}`} aria-label="Categorías rápidas">
          <div className="portada__pista">
            {[false, true].map((copia) => (
              <ul key={String(copia)} aria-hidden={copia || undefined}>
                {categorias.map((c) => (
                  <li key={c.slug}>
                    <Link to={`/categoria/${c.slug}`} tabIndex={copia ? -1 : undefined} draggable={false}>
                      {c.nombre}
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </nav>

        <Link to="/publicar" className="portada__vender">
          ¿Tienes equipo guardado? Véndelo <IconArrowRight />
        </Link>
      </div>

      <div
        className={`banner${arrastre !== 0 ? ' banner--arrastrando' : ''}`}
        role="region"
        aria-roledescription="carrusel"
        aria-label="Colecciones destacadas"
        style={{ '--arrastre': `${arrastre}px` } as CSSProperties}
        onKeyDown={onKeyDown}
      >
        <p className="sr-only" aria-live={autoplay ? 'off' : 'polite'} aria-atomic>
          Imagen {activa + 1} de {n}: {diapositivas[activa].coleccion}
        </p>

        <div
          ref={marco}
          className="banner__marco"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={terminarGesto}
          onPointerCancel={terminarGesto}
          onClickCapture={(e) => {
            // Solo el clic de puntero que cierra un arrastre (el de teclado tiene detail 0)
            if (acabaDeArrastrar.current && e.detail > 0) e.preventDefault()
            acabaDeArrastrar.current = false
          }}
        >
          {diapositivas.map((d, i) => {
            const o = desfase(i, activa)
            // La que salta de un extremo al otro no se anima: si no, cruzaría por encima
            const daLaVuelta = o !== desfase(i, activa - paso) - paso
            return (
              <Link
                key={d.slug}
                to={`/coleccion/${d.slug}`}
                className={`banner__foto${daLaVuelta ? ' banner__foto--salto' : ''}`}
                style={{ '--o': o } as CSSProperties}
                aria-label={`Ver colección: ${d.coleccion}`}
                aria-hidden={o !== 0 || undefined}
                tabIndex={o === 0 ? 0 : -1}
                draggable={false}
              >
                <picture>
                  <source media="(min-width: 900px)" srcSet={d.cuadrada} />
                  <Imagen
                    src={d.ancha}
                    alt=""
                    width={1884}
                    height={835}
                    draggable={false}
                    prioridad={o === 0}
                    loading={Math.abs(o) <= 1 ? 'eager' : 'lazy'}
                    style={{ objectPosition: d.foco }}
                  />
                </picture>
              </Link>
            )
          })}
        </div>

        {n > 1 && (
          <div className="banner__puntos">
            {diapositivas.map((d, i) => (
              <button
                key={d.slug}
                type="button"
                className="banner__punto"
                aria-label={`Ir a ${d.coleccion}`}
                aria-current={i === activa || undefined}
                onClick={() => ir(i)}
              />
            ))}
          </div>
        )}

        {n > 1 && !reducido && (
          <button
            type="button"
            className="banner__pausa"
            aria-label={pausaManual ? 'Reanudar el carrusel' : 'Pausar el carrusel'}
            aria-pressed={pausaManual}
            onClick={() => setPausaManual((v) => !v)}
          >
            <span>{pausaManual ? <IconPlay /> : <IconPause />}</span>
          </button>
        )}
      </div>
    </div>
  )
}
