import { useEffect, useId, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IconArrowLeft, IconArrowRight, IconClose, IconSearch, IconStar } from '../components/Icons'
import { ListingCard } from '../components/ListingCard'
import {
  CATEGORIAS_EJEMPLO,
  COLORES,
  contarActivos,
  DISTANCIAS,
  ESTADOS,
  FILTROS_VACIOS,
  MARCAS_BUSQUEDA,
  buscar,
  ORDENES,
  TALLAS,
  type Filtros,
  type Orden,
} from '../data/busqueda'
import { UBICACION } from '../data/mock'
import { useCatalogo } from '../hooks/useCatalogo'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

// Web: 4 columnas × 8 filas (32); móvil: 8 (2 × 4).
const POR_PAGINA_WEB = 32
const POR_PAGINA_MOVIL = 8
const consultaWeb = '(min-width: 900px)'
const suscribirWeb = (cb: () => void) => {
  const mq = window.matchMedia(consultaWeb)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

type Opciones = Omit<Filtros, 'q'>

/** Alterna un valor dentro de una lista. */
const alternar = <T,>(lista: T[], v: T) => (lista.includes(v) ? lista.filter((x) => x !== v) : [...lista, v])

/** Número del campo de precio: vacío = sin límite. */
const aNumero = (s: string) => {
  const n = Number(s.replace(/\D/g, ''))
  return s.trim() && Number.isFinite(n) ? n : null
}

function Grupo({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <fieldset className="filtro">
      <legend className="filtro__titulo">{titulo}</legend>
      {children}
    </fieldset>
  )
}

type CasillasProps = { valores: readonly string[]; marcadas: string[]; onCambio: (v: string) => void; nombre?: (v: string) => string }

function Casillas({ valores, marcadas, onCambio, nombre = (v) => v }: CasillasProps) {
  return (
    <ul className="filtro__lista">
      {valores.map((v) => (
        <li key={v}>
          <label className="casilla">
            <input type="checkbox" checked={marcadas.includes(v)} onChange={() => onCambio(v)} />
            <span>{nombre(v)}</span>
          </label>
        </li>
      ))}
    </ul>
  )
}

function Fichas({ valores, marcadas, onCambio, sufijo = '' }: { valores: readonly (string | number)[]; marcadas: (string | number)[]; onCambio: (v: string | number) => void; sufijo?: string }) {
  return (
    <div className="filtro__fichas">
      {valores.map((v) => (
        <button key={v} type="button" className="ficha" aria-pressed={marcadas.includes(v)} onClick={() => onCambio(v)}>
          {v}
          {sufijo}
        </button>
      ))}
    </div>
  )
}

function Interruptor({ texto, activo, onCambio }: { texto: string; activo: boolean; onCambio: (v: boolean) => void }) {
  return (
    <label className="interruptor">
      <span>{texto}</span>
      <input type="checkbox" role="switch" checked={activo} onChange={(e) => onCambio(e.target.checked)} />
      <i aria-hidden />
    </label>
  )
}

/** Las categorías activas del panel; mientras llegan, las de las publicaciones de ejemplo. */
function useCategorias() {
  const categorias = useCatalogo().categorias ?? CATEGORIAS_EJEMPLO
  return {
    slugs: categorias.map((c) => c.slug),
    nombreDe: (slug: string) => categorias.find((c) => c.slug === slug)?.nombre ?? '',
  }
}

/**
 * Filtros elegidos. Otra categoría en la dirección empieza de cero; si solo cambió el catálogo
 * (llegó, o el panel quitó algo), se conserva lo demás que la persona marcó.
 */
function useOpciones(pedida: string | null, categoria: string | undefined) {
  const inicial = (): Opciones => ({ ...FILTROS_VACIOS, categorias: categoria ? [categoria] : [] })
  const [opc, setOpc] = useState<Opciones>(inicial)
  const [aplicada, setAplicada] = useState({ pedida, categoria })
  if (pedida !== aplicada.pedida || categoria !== aplicada.categoria) {
    setAplicada({ pedida, categoria })
    if (pedida !== aplicada.pedida) setOpc(inicial())
    else if (categoria) setOpc((o) => ({ ...o, categorias: [categoria] }))
  }
  return [opc, setOpc] as const
}

/** Buscar: filtros a la izquierda (panel con scroll propio) y resultados a la derecha (otro scroll). En móvil, los filtros van en un cajón. */
export function Buscar() {
  const [params] = useSearchParams()
  const q = params.get('q')?.slice(0, 80) ?? ''
  const { slugs, nombreDe } = useCategorias()
  // `?categoria=` llega desde categorías, colecciones y banners; solo se aceptan las conocidas
  const categoria = slugs.find((c) => c === params.get('categoria'))
  const [opc, setOpc] = useOpciones(params.get('categoria'), categoria)
  const [orden, setOrden] = useState<Orden>('cercanos')
  const [cajon, setCajon] = useState(false)
  const idOrden = useId()
  useDocumentTitle(q ? `${q} · Buscar · Akampar` : 'Buscar · Akampar')

  // Una categoría que el panel quitó deja de filtrar.
  const filtros: Filtros = { q, ...opc, categorias: opc.categorias.filter((c) => slugs.includes(c)) }
  const resultados = buscar(filtros, orden)
  const activos = contarActivos(filtros)

  const esWeb = useSyncExternalStore(suscribirWeb, () => window.matchMedia(consultaWeb).matches, () => false)
  const POR_PAGINA = esWeb ? POR_PAGINA_WEB : POR_PAGINA_MOVIL
  // Paginación (32 en web, 8 en móvil): vuelve a la página 1 cuando cambia la búsqueda, un filtro o el orden.
  const clave = JSON.stringify([filtros, orden])
  const [actual, setActual] = useState({ clave: '', pagina: 0 })
  const total = Math.max(1, Math.ceil(resultados.length / POR_PAGINA))
  const pagina = actual.clave === clave ? Math.min(actual.pagina, total - 1) : 0
  const visibles = resultados.slice(pagina * POR_PAGINA, (pagina + 1) * POR_PAGINA)
  const panel = useRef<HTMLElement>(null)
  const irAPagina = (n: number) => {
    setActual({ clave, pagina: n })
    // Cada página empieza arriba del panel de resultados (el sidebar no se mueve).
    panel.current?.scrollTo({ top: 0 })
    if (panel.current && window.matchMedia('(max-width: 899px)').matches) window.scrollTo({ top: 0 })
  }

  const cambiar = (parte: Partial<Opciones>) => setOpc((o) => ({ ...o, ...parte }))

  // Cajón móvil: Escape lo cierra y se bloquea el scroll de fondo mientras está abierto.
  useEffect(() => {
    if (!cajon) return
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && setCajon(false)
    document.addEventListener('keydown', alTeclear)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', alTeclear)
      document.body.style.overflow = ''
    }
  }, [cajon])

  return (
    <div className="buscar">
      {cajon && <div className="buscar__velo" onClick={() => setCajon(false)} aria-hidden />}

      <aside className={cajon ? 'buscar__filtros buscar__filtros--abierto' : 'buscar__filtros'} aria-label="Filtros">
        <div className="buscar__filtros-cabeza">
          <h2>Filtros</h2>
          <button type="button" className="buscar__limpiar" onClick={() => setOpc(FILTROS_VACIOS)} disabled={!activos}>
            Limpiar
          </button>
          <button type="button" className="buscar__cerrar" onClick={() => setCajon(false)} aria-label="Cerrar filtros">
            <IconClose />
          </button>
        </div>

        <Grupo titulo="Categoría">
          <Casillas valores={slugs} nombre={nombreDe} marcadas={filtros.categorias} onCambio={(v) => cambiar({ categorias: alternar(filtros.categorias, v) })} />
        </Grupo>

        <Grupo titulo="Precio (COP)">
          <div className="filtro__precio">
            <label>
              <span className="sr-only">Precio mínimo</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Mín"
                value={opc.min === null ? '' : opc.min}
                onChange={(e) => cambiar({ min: aNumero(e.target.value) })}
              />
            </label>
            <span aria-hidden>–</span>
            <label>
              <span className="sr-only">Precio máximo</span>
              <input
                type="text"
                inputMode="numeric"
                placeholder="Máx"
                value={opc.max === null ? '' : opc.max}
                onChange={(e) => cambiar({ max: aNumero(e.target.value) })}
              />
            </label>
          </div>
        </Grupo>

        <Grupo titulo="Estado">
          <Fichas valores={ESTADOS} marcadas={opc.estados} onCambio={(v) => cambiar({ estados: alternar(opc.estados, v as (typeof ESTADOS)[number]) })} />
        </Grupo>

        <Grupo titulo="Distancia">
          <Fichas
            valores={DISTANCIAS}
            marcadas={opc.distancia === null ? [] : [opc.distancia]}
            sufijo=" km"
            onCambio={(v) => cambiar({ distancia: opc.distancia === v ? null : (v as number) })}
          />
          <p className="filtro__nota">Desde {UBICACION.zona}</p>
        </Grupo>

        <Grupo titulo="Calificación del vendedor">
          <ul className="filtro__lista">
            {[4, 3].map((n) => (
              <li key={n}>
                <label className="casilla">
                  <input type="radio" name="calificacion" checked={opc.calificacion === n} onChange={() => cambiar({ calificacion: n })} />
                  <span className="estrellas">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <IconStar key={i} className={i <= n ? 'estrellas__on' : 'estrellas__off'} />
                    ))}
                    <span>o más</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {opc.calificacion > 0 && (
            <button type="button" className="buscar__enlace" onClick={() => cambiar({ calificacion: 0 })}>
              Quitar calificación
            </button>
          )}
        </Grupo>

        <Grupo titulo="Marca">
          <Casillas valores={MARCAS_BUSQUEDA} marcadas={opc.marcas} onCambio={(v) => cambiar({ marcas: alternar(opc.marcas, v) })} />
        </Grupo>

        <Grupo titulo="Talla">
          <Fichas valores={TALLAS} marcadas={opc.tallas} onCambio={(v) => cambiar({ tallas: alternar(opc.tallas, String(v)) })} />
        </Grupo>

        <Grupo titulo="Color">
          <div className="filtro__colores">
            {COLORES.map((c) => (
              <button
                key={c.nombre}
                type="button"
                className="color"
                style={{ '--c': c.hex } as CSSProperties}
                aria-pressed={opc.colores.includes(c.nombre)}
                aria-label={c.nombre}
                title={c.nombre}
                onClick={() => cambiar({ colores: alternar(opc.colores, c.nombre) })}
              />
            ))}
          </div>
        </Grupo>

        <div className="filtro filtro--interruptores">
          <Interruptor texto="Acepta ofertas" activo={opc.ofertas} onCambio={(v) => cambiar({ ofertas: v })} />
          <Interruptor texto="Con envío" activo={opc.envio} onCambio={(v) => cambiar({ envio: v })} />
        </div>

        <div className="buscar__ver">
          <button type="button" className="btn" onClick={() => setCajon(false)}>
            Ver {resultados.length} {resultados.length === 1 ? 'resultado' : 'resultados'}
          </button>
        </div>
      </aside>

      <section ref={panel} className="buscar__resultados" aria-labelledby="buscar-titulo">
        <header className="buscar__cabeza">
          <div>
            <h1 id="buscar-titulo">{q || (filtros.categorias.length === 1 ? nombreDe(filtros.categorias[0]) : 'Todo el equipo')}</h1>
            <p aria-live="polite">
              {resultados.length} {resultados.length === 1 ? 'resultado' : 'resultados'} cerca de {UBICACION.zona.split(',')[0]}
            </p>
          </div>
          <div className="buscar__acciones">
            <button type="button" className="buscar__abrir" onClick={() => setCajon(true)}>
              Filtros{activos > 0 && <b>{activos}</b>}
            </button>
            <label className="buscar__orden" htmlFor={idOrden}>
              <span className="sr-only">Ordenar por</span>
              <select id={idOrden} value={orden} onChange={(e) => setOrden(e.target.value as Orden)}>
                {ORDENES.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        {resultados.length ? (
          <>
            <div key={`${clave}-${pagina}`} className="buscar__lista">
              {visibles.map((a) => (
                <ListingCard key={a.id} p={a} etiqueta={a.envio ? 'Envío' : a.negociable ? 'Negociable' : undefined} />
              ))}
            </div>
            {total > 1 && (
              <nav className="paginacion buscar__paginacion" aria-label="Páginas de resultados">
                <button type="button" className="paginacion__flecha" aria-label="Página anterior" disabled={pagina === 0} onClick={() => irAPagina(pagina - 1)}>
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
                <button type="button" className="paginacion__flecha" aria-label="Página siguiente" disabled={pagina === total - 1} onClick={() => irAPagina(pagina + 1)}>
                  <IconArrowRight />
                </button>
              </nav>
            )}
          </>
        ) : (
          <div className="buscar__vacio">
            <span aria-hidden>
              <IconSearch />
            </span>
            <h2>Sin resultados</h2>
            <p>Prueba quitando algún filtro o buscando con otras palabras.</p>
            <button type="button" className="btn" onClick={() => setOpc(FILTROS_VACIOS)}>
              Limpiar filtros
            </button>
            <Link to="/" className="buscar__enlace">
              Volver al inicio
            </Link>
          </div>
        )}
      </section>
    </div>
  )
}
