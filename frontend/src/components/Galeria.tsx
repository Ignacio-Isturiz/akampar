import { useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { usePunteroFino } from '../hooks/usePunteroFino'
import { lupa, type Lupa } from '../lib/zoom'
import { Imagen } from './Imagen'
import { VisorFotos } from './VisorFotos'

type Props = {
  fotos: string[]
  titulo: string
  /** Botones sobre la foto (favorito, reportar). */
  controles?: ReactNode
}

/** Distancia mínima (px) para que un arrastre horizontal cuente como deslizar a otra foto. */
const DESLIZAR = 40

/**
 * Galería del detalle. Con ratón: lupa verde sobre la foto y la ampliación en un cuadro que tapa
 * la columna derecha. En pantallas táctiles: deslizar cambia de foto. Tocar o hacer clic abre el
 * visor a pantalla completa. Devuelve dos hijos de la rejilla: la galería y el cuadro de zoom.
 */
export function Galeria({ fotos, titulo, controles }: Readonly<Props>) {
  const [actual, setActual] = useState(0)
  const [visor, setVisor] = useState(false)
  const [zoom, setZoom] = useState<Lupa | null>(null)
  const marco = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const inicio = useRef<{ x: number; y: number } | null>(null)
  const deslizo = useRef(false)
  const conRaton = usePunteroFino()

  const total = fotos.length
  const indice = Math.min(actual, Math.max(0, total - 1))
  const foto = fotos[indice]
  const ir = (i: number) => setActual((i + total) % total)

  const mover = (e: PointerEvent<HTMLButtonElement>) => {
    if (!conRaton || e.pointerType !== 'mouse' || !marco.current || !panel.current) return
    const m = marco.current.getBoundingClientRect()
    const p = panel.current.getBoundingClientRect()
    setZoom(lupa({ x: e.clientX - m.left, y: e.clientY - m.top }, m, p))
  }

  const bajar = (e: PointerEvent<HTMLButtonElement>) => {
    inicio.current = { x: e.clientX, y: e.clientY }
    deslizo.current = false
  }

  const soltar = (e: PointerEvent<HTMLButtonElement>) => {
    const i = inicio.current
    inicio.current = null
    if (!i || total < 2) return
    const dx = e.clientX - i.x
    if (Math.abs(dx) > DESLIZAR && Math.abs(dx) > Math.abs(e.clientY - i.y)) {
      deslizo.current = true
      ir(indice + (dx < 0 ? 1 : -1))
    }
  }

  const abrir = () => {
    if (deslizo.current) {
      deslizo.current = false
      return
    }
    setZoom(null)
    setVisor(true)
  }

  return (
    <>
      <section className="galeria" aria-label="Fotos del producto">
        <div ref={marco} className="galeria__principal galeria__principal--real">
          {total > 1 && (
            <div className="galeria__progreso" aria-hidden>
              {fotos.map((f, i) => (
                <span key={f} className={i === indice ? 'activo' : ''} />
              ))}
            </div>
          )}
          {controles}
          {foto && (
            <button
              type="button"
              className="galeria__ampliar"
              aria-label={`Ampliar foto ${indice + 1} de ${total}`}
              aria-haspopup="dialog"
              onClick={abrir}
              onPointerDown={bajar}
              onPointerUp={soltar}
              onPointerCancel={() => (inicio.current = null)}
              onPointerMove={mover}
              onPointerLeave={() => setZoom(null)}
            >
              <Imagen key={foto} src={foto} alt={`${titulo}, foto ${indice + 1} de ${total}`} width={800} height={600} prioridad draggable={false} />
            </button>
          )}
          {zoom && (
            <span
              className="galeria__lupa"
              aria-hidden
              style={{ left: zoom.lupa.x, top: zoom.lupa.y, width: zoom.lupa.ancho, height: zoom.lupa.alto }}
            />
          )}

          {total > 1 && (
            <ul className="galeria__miniaturas">
              {fotos.map((f, i) => (
                <li key={f}>
                  <button type="button" className={i === indice ? 'activa' : ''} aria-label={`Ver foto ${i + 1}`} aria-pressed={i === indice} onClick={() => setActual(i)}>
                    <Imagen src={f} alt="" width={96} height={96} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Siempre en la rejilla (para medir su tamaño); solo se ve mientras el ratón está sobre la foto. */}
      <div ref={panel} className={`galeria__zoom${zoom ? ' galeria__zoom--visible' : ''}`} aria-hidden>
        {zoom && foto && (
          <div
            className="galeria__zoom-lienzo"
            style={{ width: zoom.lienzo.ancho, height: zoom.lienzo.alto, transform: `translate(${zoom.lienzo.x}px, ${zoom.lienzo.y}px)` }}
          >
            <img src={foto} alt="" draggable={false} />
          </div>
        )}
      </div>

      {visor && <VisorFotos fotos={fotos} titulo={titulo} inicial={indice} onCambiar={setActual} onCerrar={() => setVisor(false)} />}
    </>
  )
}
