import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { img } from '../images'
import { IconChevrons } from './Icons'

/**
 * Comparador antes/después. Se mueve solo (vaivén suave) hasta que la persona lo toca;
 * a partir de ahí se controla con el dedo, el ratón o las flechas del teclado (es un slider).
 */
export function PhotoCompare() {
  const [pos, setPos] = useState(50)
  const [manual, setManual] = useState(false)
  const caja = useRef<HTMLDivElement>(null)
  const arrastrando = useRef(false)

  useEffect(() => {
    if (manual) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let frame = 0
    let visible = false
    const inicio = performance.now()
    const tick = (t: number) => {
      if (visible) setPos(50 + Math.sin((t - inicio) / 1400) * 32)
      frame = requestAnimationFrame(tick)
    }
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting))
    if (caja.current) io.observe(caja.current)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
    }
  }, [manual])

  const moverA = (clientX: number) => {
    const r = caja.current?.getBoundingClientRect()
    if (!r) return
    setPos(Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100)))
  }

  return (
    <section id="fotos-pro" className="seccion fotos" aria-labelledby="fotos-titulo">
      <div className="contenedor fotos__grid">
        <div>
          <span className="eyebrow">Fotos pro, sin esfuerzo</span>
          <h2 id="fotos-titulo" className="titulo-seccion">
            Tu foto real, con fondo de catálogo
          </h2>
          <p className="texto-seccion">
            Toma la foto donde estés. Akampar recorta el producto y le pone el fondo de la marca, para que tu
            publicación destaque sin dejar de ser real.
          </p>
          <p className="fotos__pista">
            <IconChevrons /> Se mueve solo, o deslízalo tú
          </p>
        </div>

        <div
          ref={caja}
          className="comparador"
          style={{ '--pos': `${pos}%` } as CSSProperties}
          onPointerDown={(e) => {
            setManual(true)
            arrastrando.current = true
            e.currentTarget.setPointerCapture(e.pointerId)
            moverA(e.clientX)
          }}
          onPointerMove={(e) => arrastrando.current && moverA(e.clientX)}
          onPointerUp={() => (arrastrando.current = false)}
          onPointerCancel={() => (arrastrando.current = false)}
        >
          <div className="comparador__lado comparador__lado--despues">
            <img src={img.botasRecorte} alt="Las mismas botas recortadas sobre el fondo de Akampar" loading="lazy" width={800} height={800} />
            <span className="comparador__etiqueta comparador__etiqueta--fogata">En Akampar</span>
          </div>
          <div className="comparador__lado comparador__lado--antes">
            <img src={img.botasFoto} alt="Foto original de unas botas de montaña sobre un piso de madera" loading="lazy" width={800} height={800} />
            <span className="comparador__etiqueta">Foto del vendedor</span>
          </div>
          <div className="comparador__linea" aria-hidden />
          <input
            className="comparador__control"
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(pos)}
            aria-label="Comparar foto del vendedor y foto en Akampar"
            aria-valuetext={`${Math.round(pos)}% foto del vendedor`}
            onChange={(e) => {
              setManual(true)
              setPos(Number(e.target.value))
            }}
          />
          <span className="comparador__mango" aria-hidden>
            <IconChevrons />
          </span>
        </div>
      </div>
    </section>
  )
}
