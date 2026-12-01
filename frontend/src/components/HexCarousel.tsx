import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type WheelEvent } from 'react'
import { Link } from 'react-router'
import type { Coleccion } from '../data/mock'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { IconArrowLeft, IconArrowRight, IconPause, IconPlay } from './Icons'

// Hexágono redondeado con puntas arriba y abajo (310 × 232 en el diseño), coordenadas 0–1
const HEXAGONO =
  'M0.6051,0.0420 L0.9320,0.1728 Q1,0.2 1,0.2948 L1,0.7052 Q1,0.8 0.9320,0.8272 L0.6051,0.9580 Q0.5,1 0.3949,0.9580 L0.0680,0.8272 Q0,0.8 0,0.7052 L0,0.2948 Q0,0.2 0.0680,0.1728 L0.3949,0.0420 Q0.5,0 0.6051,0.0420 Z'
// Tarjeta «Ver colección»: hexágono aplanado (297 × 92 en el diseño)
const FORMA_TARJETA =
  'M188.33,3.70 L283.06,12.50 Q297,13.8 297,27.8 L297,43.04 Q297,57.04 283.37,60.25 L193.28,81.46 Q148.5,92 103.72,81.46 L13.63,60.25 Q0,57.04 0,43.04 L0,27.8 Q0,13.8 13.94,12.50 L108.67,3.70 Q148.5,0 188.33,3.70 Z'

// La misma tarjeta en coordenadas 0–1, para recortar el vidrio esmerilado
const FORMA_TARJETA_0_1 =
  'M0.6341,0.0402 L0.9531,0.1359 Q1,0.15 1,0.3022 L1,0.4678 Q1,0.62 0.9541,0.6549 L0.6508,0.8854 Q0.5,1 0.3492,0.8854 L0.0459,0.6549 Q0,0.62 0,0.4678 L0,0.3022 Q0,0.15 0.0469,0.1359 L0.3659,0.0402 Q0.5,0 0.6341,0.0402 Z'

const UMBRAL_ARRASTRE = 48 // px para cambiar de colección al soltar
const PAUSA_TRAS_INTERACCION = 6000 // ms sin avanzar solo después de que la persona lo mueve

type Props = {
  colecciones: Coleccion[]
  inicial?: number
  /** Tiempo entre cambios automáticos (ms) */
  intervalo?: number
}

/**
 * Carrusel hexagonal del inicio (diseño 02B / Web · Inicio).
 * Avanza solo cada ~3 s; se desliza con el dedo, el ratón o el scroll lateral del trackpad;
 * flechas, puntos y teclado. Se pausa al pasar el ratón, con foco dentro, fuera de pantalla,
 * con «reducir movimiento» o con el botón de pausa (WCAG 2.2.2).
 */
export function HexCarousel({ colecciones, inicial = 1, intervalo = 3000 }: Props) {
  const n = colecciones.length
  const [activa, setActiva] = useState(inicial)
  const [pausaManual, setPausaManual] = useState(false)
  const [encima, setEncima] = useState(false)
  const [visible, setVisible] = useState(true)
  const [arrastre, setArrastre] = useState(0)
  const [esperaHasta, setEsperaHasta] = useState(0)
  const reducido = usePrefersReducedMotion()
  const raiz = useRef<HTMLDivElement>(null)
  const gesto = useRef<{ x: number; y: number; id: number; horizontal: boolean } | null>(null)
  const acabaDeArrastrar = useRef(false)
  const rueda = useRef({ acumulado: 0, bloqueado: false })

  const autoplay = !pausaManual && !encima && visible && !reducido && arrastre === 0

  const ir = useCallback(
    (i: number, manual = true) => {
      setActiva(((i % n) + n) % n)
      if (manual) setEsperaHasta(Date.now() + PAUSA_TRAS_INTERACCION)
    },
    [n],
  )

  // Avance automático: se reprograma en cada cambio, así una acción manual reinicia la cuenta
  useEffect(() => {
    if (!autoplay) return
    const espera = Math.max(intervalo, esperaHasta - Date.now())
    const t = window.setTimeout(() => setActiva((a) => (a + 1) % n), espera)
    return () => window.clearTimeout(t)
  }, [autoplay, activa, intervalo, esperaHasta, n])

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
    // Se soltó el botón fuera del carrusel: el gesto quedó colgado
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
    if (dx <= -UMBRAL_ARRASTRE) ir(activa + 1)
    else if (dx >= UMBRAL_ARRASTRE) ir(activa - 1)
  }

  // Scroll lateral del trackpad / rueda horizontal
  const onWheel = (e: WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return
    const r = rueda.current
    if (r.bloqueado) return
    r.acumulado += e.deltaX
    if (Math.abs(r.acumulado) > 60) {
      ir(activa + (r.acumulado > 0 ? 1 : -1))
      r.acumulado = 0
      r.bloqueado = true
      window.setTimeout(() => (r.bloqueado = false), 450)
    }
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') ir(activa + 1)
    else if (e.key === 'ArrowLeft') ir(activa - 1)
    else return
    e.preventDefault()
  }

  // Posición relativa a la activa: −4 … 3 (con 8 colecciones), dando la vuelta
  const mitad = Math.floor(n / 2)
  const desfase = (i: number) => ((i - activa + n + mitad) % n) - mitad
  const actual = colecciones[activa]

  return (
    <div
      ref={raiz}
      className={`hexcar${arrastre !== 0 ? ' hexcar--arrastrando' : ''}`}
      role="region"
      aria-roledescription="carrusel"
      aria-label="Colecciones destacadas"
      style={{ '--arrastre': `${arrastre}px` } as CSSProperties}
      onPointerEnter={(e) => e.pointerType === 'mouse' && setEncima(true)}
      onPointerLeave={(e) => e.pointerType === 'mouse' && setEncima(false)}
      onFocus={(e) => e.target.matches(':focus-visible') && setEncima(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setEncima(false)}
      onKeyDown={onKeyDown}
    >
      <svg width="0" height="0" className="hexcar__defs" aria-hidden>
        <clipPath id="hexcar-hexagono" clipPathUnits="objectBoundingBox">
          <path d={HEXAGONO} />
        </clipPath>
        <clipPath id="hexcar-tarjeta" clipPathUnits="objectBoundingBox">
          <path d={FORMA_TARJETA_0_1} />
        </clipPath>
      </svg>

      <p className="sr-only" aria-live={autoplay ? 'off' : 'polite'} aria-atomic>
        Colección {activa + 1} de {n}: {actual.titulo}
      </p>

      {/* Arco de categorías: la activa arriba, las vecinas giradas a los lados */}
      <div className="hexcar__chips">
        {colecciones.map((c, i) => {
          const o = desfase(i)
          return (
            <button
              key={c.slug}
              type="button"
              className={`hexcar__chip${o === 0 ? ' hexcar__chip--activa' : ''}`}
              data-o={o}
              tabIndex={Math.abs(o) <= 1 && o !== 0 ? 0 : -1}
              aria-hidden={Math.abs(o) > 2 || undefined}
              aria-label={`Ver ${c.titulo}`}
              onClick={() => ir(i)}
            >
              {c.chip}
            </button>
          )
        })}
      </div>

      <div
        className="hexcar__escena"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={terminarGesto}
        onPointerCancel={terminarGesto}
        onWheel={onWheel}
        onClickCapture={(e) => {
          // Solo el clic de puntero que cierra un arrastre (el de teclado tiene detail 0)
          if (acabaDeArrastrar.current && e.detail > 0) e.preventDefault()
          acabaDeArrastrar.current = false
        }}
      >
        {colecciones.map((c, i) => {
          const o = desfase(i)
          return (
            <div
              key={c.slug}
              className="hexcar__hex"
              data-o={o}
              style={{ '--o': o, background: c.fondo } as CSSProperties}
              aria-hidden={o !== 0 || undefined}
            >
              <img src={c.imagen} alt="" width={720} height={540} draggable={false} decoding="async" />
            </div>
          )
        })}

        <div className="hexcar__tarjeta">
          <span className="hexcar__vidrio" aria-hidden />
          <svg className="hexcar__forma" viewBox="0 0 297 92" preserveAspectRatio="none" aria-hidden>
            <path d={FORMA_TARJETA} />
          </svg>
          <h2 key={actual.slug} className="hexcar__titulo">
            {actual.titulo}
          </h2>
          <Link to={`/coleccion/${actual.slug}`} className="hexcar__ver" draggable={false}>
            Ver colección <IconArrowRight />
            <span className="sr-only">: {actual.titulo}</span>
          </Link>
        </div>

        <button type="button" className="btn-neo hexcar__flecha hexcar__flecha--izq" aria-label="Colección anterior" onClick={() => ir(activa - 1)}>
          <IconArrowLeft />
        </button>
        <button type="button" className="btn-neo hexcar__flecha hexcar__flecha--der" aria-label="Colección siguiente" onClick={() => ir(activa + 1)}>
          <IconArrowRight />
        </button>
      </div>

      <div className="hexcar__control">
        <div className="hexcar__puntos">
          {colecciones.map((c, i) => (
            <button
              key={c.slug}
              type="button"
              className="hexcar__punto"
              aria-label={`Ir a ${c.titulo}`}
              aria-current={i === activa || undefined}
              onClick={() => ir(i)}
            />
          ))}
        </div>
        {!reducido && (
          <button
            type="button"
            className="hexcar__pausa"
            aria-label={pausaManual ? 'Reanudar el carrusel' : 'Pausar el carrusel'}
            aria-pressed={pausaManual}
            onClick={() => setPausaManual((v) => !v)}
          >
            {pausaManual ? <IconPlay /> : <IconPause />}
          </button>
        )}
      </div>
    </div>
  )
}
