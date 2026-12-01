import { useRef, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { EXPLORA_MAS, POR_TU_ZONA, UBICACION, type Publicacion } from '../data/mock'
import { IconArrowLeft, IconArrowRight, IconPin } from './Icons'
import { ListingCard } from './ListingCard'

const POR_PAGINA = 8 // 4 × 2 en web, 2 × 4 en móvil

type Vista = 'zona' | 'explora'

const VISTAS: Record<Vista, { label: string; items: Publicacion[]; verTodo: string }> = {
  zona: { label: 'Por tu zona', items: POR_TU_ZONA, verTodo: '/buscar?cerca=1' },
  explora: { label: 'Explora más', items: EXPLORA_MAS, verTodo: '/buscar' },
}
const ORDEN: Vista[] = ['zona', 'explora']

/** Bloque de publicaciones del inicio: pestañas «Por tu zona» / «Explora más» con páginas de 8. */
export function Listados() {
  const [vista, setVista] = useState<Vista>('zona')
  const [paginas, setPaginas] = useState<Record<Vista, number>>({ zona: 0, explora: 0 })
  const tabs = useRef<(HTMLButtonElement | null)[]>([])
  const bloque = useRef<HTMLDivElement>(null)

  const { items, verTodo } = VISTAS[vista]
  const total = Math.ceil(items.length / POR_PAGINA)
  const pagina = paginas[vista]
  const visibles = items.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)

  const irAPagina = (p: number) => {
    setPaginas((prev) => ({ ...prev, [vista]: Math.min(total - 1, Math.max(0, p)) }))
    // Si el inicio del bloque quedó bajo la cabecera, se sube a él para ver la página nueva entera
    const el = bloque.current
    const cabecera = document.querySelector<HTMLElement>('.cabecera')?.offsetHeight ?? 0
    if (el && el.getBoundingClientRect().top < cabecera) {
      const suave = !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      el.scrollIntoView({ block: 'start', behavior: suave ? 'smooth' : 'auto' })
    }
  }

  // Pestañas accesibles: flechas izquierda/derecha
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
    const i = ORDEN.indexOf(vista)
    const sig = (i + (e.key === 'ArrowRight' ? 1 : ORDEN.length - 1)) % ORDEN.length
    setVista(ORDEN[sig])
    tabs.current[sig]?.focus()
  }

  return (
    <div ref={bloque} className="zona">
      <div className="bloque__cabeza zona__cabeza">
        <div className="zona__titulo">
          <div className="zona__pestanas" role="tablist" aria-label="Publicaciones" onKeyDown={onKeyDown}>
            {ORDEN.map((v, i) => (
              <button
                key={v}
                ref={(el) => {
                  tabs.current[i] = el
                }}
                type="button"
                role="tab"
                id={`tab-${v}`}
                aria-selected={vista === v}
                aria-controls="panel-listados"
                tabIndex={vista === v ? 0 : -1}
                className="zona__pestana"
                onClick={() => setVista(v)}
              >
                {VISTAS[v].label}
              </button>
            ))}
          </div>
          <p>
            <IconPin />
            {vista === 'zona' ? (
              <>
                {UBICACION.zona}
                <span className="solo-web"> · a menos de {UBICACION.radioKm} km</span>
              </>
            ) : (
              'Todo Colombia · lo más reciente'
            )}
          </p>
        </div>
        <Link to={verTodo} className="ver-mas" aria-label={`Ver todo: ${VISTAS[vista].label}`}>
          <span className="solo-web" aria-hidden>
            Ver todo
          </span>
          <IconArrowRight />
        </Link>
      </div>

      <div id="panel-listados" role="tabpanel" aria-labelledby={`tab-${vista}`}>
        <div key={`${vista}-${pagina}`} className="zona__lista">
          {visibles.map((p) => (
            <ListingCard key={p.id} p={p} lugar={vista === 'zona' ? 'distancia' : 'ciudad'} />
          ))}
        </div>

        <nav className="paginacion" aria-label={`Páginas de ${VISTAS[vista].label}`}>
          <button
            type="button"
            className="paginacion__flecha"
            aria-label="Página anterior"
            disabled={pagina === 0}
            onClick={() => irAPagina(pagina - 1)}
          >
            <IconArrowLeft />
          </button>
          <ol>
            {Array.from({ length: total }, (_, i) => (
              <li key={i}>
                <button
                  type="button"
                  className="paginacion__numero"
                  aria-label={`Página ${i + 1} de ${total}`}
                  aria-current={i === pagina ? 'page' : undefined}
                  onClick={() => irAPagina(i)}
                >
                  {i + 1}
                </button>
              </li>
            ))}
          </ol>
          <button
            type="button"
            className="paginacion__flecha"
            aria-label="Página siguiente"
            disabled={pagina === total - 1}
            onClick={() => irAPagina(pagina + 1)}
          >
            <IconArrowRight />
          </button>
        </nav>
      </div>
    </div>
  )
}
