import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { IconArrowLeft, IconArrowRight, IconClose, IconSearch } from '../components/Icons'
import { ListingCard, TarjetaEsqueleto } from '../components/ListingCard'
import { CATEGORIAS_EJEMPLO, contarActivos, ESTADOS, FILTROS_VACIOS, ORDENES, type Opciones } from '../data/busqueda'
import { nombreCiudad } from '../data/ciudades'
import { useCarga } from '../hooks/useCarga'
import { useCatalogo } from '../hooks/useCatalogo'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { listarPublicaciones, type Orden, type Tarjeta } from '../lib/publicaciones'
import { useSesion } from '../lib/sesion'

// Web: 4 columnas × 8 filas (32); móvil: 8 (2 × 4).
const POR_PAGINA_WEB = 32
const POR_PAGINA_MOVIL = 8
const consultaWeb = '(min-width: 900px)'
const suscribirWeb = (cb: () => void) => {
  const mq = window.matchMedia(consultaWeb)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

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

function Fichas({ valores, marcadas, onCambio }: { valores: readonly string[]; marcadas: string[]; onCambio: (v: string) => void }) {
  return (
    <div className="filtro__fichas">
      {valores.map((v) => (
        <button key={v} type="button" className="ficha" aria-pressed={marcadas.includes(v)} onClick={() => onCambio(v)}>
          {v}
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

/** Las categorías activas del panel; mientras llegan, las de arranque. */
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
function useOpciones(pedida: string | null, categoria: string | undefined, cerca: boolean) {
  const inicial = (): Opciones => ({ ...FILTROS_VACIOS, categoria: categoria ?? '', cerca })
  const [opc, setOpc] = useState<Opciones>(inicial)
  const [aplicada, setAplicada] = useState({ pedida, categoria })
  if (pedida !== aplicada.pedida || categoria !== aplicada.categoria) {
    setAplicada({ pedida, categoria })
    if (pedida !== aplicada.pedida) setOpc(inicial())
    else if (categoria) setOpc((o) => ({ ...o, categoria }))
  }
  return [opc, setOpc] as const
}

/** Cajón de filtros móvil: Escape lo cierra y se bloquea el scroll de fondo mientras está abierto. */
function useCajon() {
  const [cajon, setCajon] = useState(false)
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
  return [cajon, setCajon] as const
}

function ErrorCarga({ onReintentar }: { onReintentar: () => void }) {
  return (
    <div className="buscar__vacio" role="alert">
      <h2>No pudimos cargar los resultados</h2>
      <p>Revisa tu conexión e inténtalo de nuevo.</p>
      <button type="button" className="btn" onClick={onReintentar}>
        Reintentar
      </button>
    </div>
  )
}

function SinResultados({ filtrado, onLimpiar }: { filtrado: boolean; onLimpiar: () => void }) {
  return (
    <div className="buscar__vacio">
      <span aria-hidden>
        <IconSearch />
      </span>
      <h2>{filtrado ? 'Sin resultados' : 'Aún no hay publicaciones'}</h2>
      <p>{filtrado ? 'Prueba quitando algún filtro o buscando con otras palabras.' : 'Sé el primero en publicar tu equipo outdoor.'}</p>
      {filtrado ? (
        <button type="button" className="btn" onClick={onLimpiar}>
          Limpiar filtros
        </button>
      ) : (
        <Link to="/publicar" className="btn">
          Vender un artículo
        </Link>
      )}
      <Link to="/" className="buscar__enlace">
        Volver al inicio
      </Link>
    </div>
  )
}

function Paginacion({ pagina, total, onIr }: { pagina: number; total: number; onIr: (n: number) => void }) {
  if (total <= 1) return null
  return (
    <nav className="paginacion buscar__paginacion" aria-label="Páginas de resultados">
      <button type="button" className="paginacion__flecha" aria-label="Página anterior" disabled={pagina === 0} onClick={() => onIr(pagina - 1)}>
        <IconArrowLeft />
      </button>
      <ol>
        {Array.from({ length: total }, (_, i) => (
          <li key={i}>
            <button type="button" className="paginacion__numero" aria-label={`Página ${i + 1} de ${total}`} aria-current={i === pagina ? 'page' : undefined} onClick={() => onIr(i)}>
              {i + 1}
            </button>
          </li>
        ))}
      </ol>
      <button type="button" className="paginacion__flecha" aria-label="Página siguiente" disabled={pagina === total - 1} onClick={() => onIr(pagina + 1)}>
        <IconArrowRight />
      </button>
    </nav>
  )
}

interface PropsPanel {
  abierto: boolean
  onCerrar: () => void
  filtros: Opciones
  activos: number
  cantidad: number
  ciudad: string | undefined
  slugs: string[]
  nombreDe: (slug: string) => string
  cambiar: (parte: Partial<Opciones>) => void
  onLimpiar: () => void
}

function PanelFiltros({ abierto, onCerrar, filtros: opc, activos, cantidad, ciudad, slugs, nombreDe, cambiar, onLimpiar }: PropsPanel) {
  const filtros = opc
  return (
      <aside className={abierto ? 'buscar__filtros buscar__filtros--abierto' : 'buscar__filtros'} aria-label="Filtros">
      <div className="buscar__filtros-cabeza">
        <h2>Filtros</h2>
        <button type="button" className="buscar__limpiar" onClick={() => onLimpiar()} disabled={!activos}>
          Limpiar
        </button>
        <button type="button" className="buscar__cerrar" onClick={() => onCerrar()} aria-label="Cerrar filtros">
          <IconClose />
        </button>
      </div>

      <Grupo titulo="Categoría">
        <Casillas
          valores={slugs}
          nombre={nombreDe}
          marcadas={filtros.categoria ? [filtros.categoria] : []}
          onCambio={(v) => cambiar({ categoria: filtros.categoria === v ? '' : v })}
        />
      </Grupo>

      <Grupo titulo="Precio (COP)">
        <div className="filtro__precio">
          <label>
            <span className="sr-only">Precio mínimo</span>
            <input type="text" inputMode="numeric" placeholder="Mín" value={opc.min === null ? '' : opc.min} onChange={(e) => cambiar({ min: aNumero(e.target.value) })} />
          </label>
          <span aria-hidden>–</span>
          <label>
            <span className="sr-only">Precio máximo</span>
            <input type="text" inputMode="numeric" placeholder="Máx" value={opc.max === null ? '' : opc.max} onChange={(e) => cambiar({ max: aNumero(e.target.value) })} />
          </label>
        </div>
      </Grupo>

      <Grupo titulo="Estado">
        <Fichas valores={ESTADOS} marcadas={opc.estados} onCambio={(v) => cambiar({ estados: alternar(opc.estados, v) })} />
      </Grupo>

      <div className="filtro filtro--interruptores">
        {ciudad && <Interruptor texto={`Solo en ${ciudad}`} activo={opc.cerca} onCambio={(v) => cambiar({ cerca: v })} />}
        <Interruptor texto="Acepta ofertas" activo={opc.ofertas} onCambio={(v) => cambiar({ ofertas: v })} />
        <Interruptor texto="Con envío" activo={opc.envio} onCambio={(v) => cambiar({ envio: v })} />
      </div>

      <div className="buscar__ver">
        <button type="button" className="btn" onClick={() => onCerrar()}>
          Ver {cantidad} {cantidad === 1 ? 'resultado' : 'resultados'}
        </button>
      </div>
    </aside>
  )
}

interface ParamsResultados {
  q: string
  filtros: Opciones
  orden: Orden
  ciudad: string | undefined
}

/** Resultados del API paginados; vuelve a la página 1 cuando cambia la búsqueda, un filtro o el orden. */
function useResultados({ q, filtros, orden, ciudad }: ParamsResultados) {
  const esWeb = useSyncExternalStore(suscribirWeb, () => window.matchMedia(consultaWeb).matches, () => false)
  const porPagina = esWeb ? POR_PAGINA_WEB : POR_PAGINA_MOVIL
  const clave = JSON.stringify([q, filtros, orden, porPagina])
  const [actual, setActual] = useState({ clave: '', pagina: 0 })
  const pagina = actual.clave === clave ? actual.pagina : 0
  const carga = useCarga(
    () =>
      listarPublicaciones({
        q,
        categoria: filtros.categoria,
        min: filtros.min,
        max: filtros.max,
        estados: filtros.estados,
        envio: filtros.envio,
        ofertas: filtros.ofertas,
        ciudad: filtros.cerca ? ciudad : undefined,
        orden,
        pagina: pagina + 1,
        porPagina,
      }),
    `${clave}|${pagina}`,
  )
  const total = Math.max(1, Math.ceil((carga.datos?.total ?? 0) / porPagina))
  const panel = useRef<HTMLElement>(null)
  const irAPagina = (n: number) => {
    setActual({ clave, pagina: n })
    // Cada página empieza arriba del panel de resultados (el sidebar no se mueve).
    panel.current?.scrollTo({ top: 0 })
    if (panel.current && window.matchMedia('(max-width: 899px)').matches) window.scrollTo({ top: 0 })
  }
  return { ...carga, porPagina, pagina, total, clave, irAPagina, panel }
}

interface PropsCabeza {
  titulo: string
  texto: string
  activos: number
  orden: Orden
  onOrden: (o: Orden) => void
  onAbrir: () => void
}

function CabezaResultados({ titulo, texto, activos, orden, onOrden, onAbrir }: PropsCabeza) {
  const idOrden = useId()
  return (
    <header className="buscar__cabeza">
      <div>
        <h1 id="buscar-titulo">{titulo}</h1>
        <p aria-live="polite">{texto}</p>
      </div>
      <div className="buscar__acciones">
        <button type="button" className="buscar__abrir" onClick={onAbrir}>
          Filtros{activos > 0 && <b>{activos}</b>}
        </button>
        <label className="buscar__orden" htmlFor={idOrden}>
          <span className="sr-only">Ordenar por</span>
          <select id={idOrden} value={orden} onChange={(e) => onOrden(e.target.value as Orden)}>
            {ORDENES.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.texto}
              </option>
            ))}
          </select>
        </label>
      </div>
    </header>
  )
}

const etiquetaDe = (a: Tarjeta) => (a.envio ? 'Envío' : a.negociable ? 'Negociable' : undefined)

function textoDeCantidad(cargando: boolean, cantidad: number, ciudad: string | undefined) {
  if (cargando) return 'Buscando…'
  return `${cantidad} ${cantidad === 1 ? 'resultado' : 'resultados'}${ciudad ? ` en ${ciudad}` : ''}`
}

interface PropsLista {
  clave: string
  items: Tarjeta[]
  pagina: number
  total: number
  onIr: (n: number) => void
}

function ListaResultados({ clave, items, pagina, total, onIr }: PropsLista) {
  return (
    <>
      <div key={clave} className="buscar__lista">
        {items.map((a) => (
          <ListingCard key={a.id} p={a} etiqueta={etiquetaDe(a)} />
        ))}
      </div>
      <Paginacion pagina={pagina} total={total} onIr={onIr} />
    </>
  )
}

/** Texto buscado y filtros activos, tomados de la dirección y de lo que la persona marca. */
function useBusqueda() {
  const [params] = useSearchParams()
  const { usuario } = useSesion()
  const ciudad = nombreCiudad(usuario?.ciudad)
  const q = params.get('q')?.slice(0, 80) ?? ''
  const { slugs, nombreDe } = useCategorias()
  // `?categoria=` llega desde categorías, colecciones y banners; solo se aceptan las conocidas
  const categoria = slugs.find((c) => c === params.get('categoria'))
  const [opc, setOpc] = useOpciones(params.get('categoria'), categoria, params.get('cerca') === '1' && Boolean(ciudad))
  useDocumentTitle(q ? `${q} · Buscar · Akampar` : 'Buscar · Akampar')
  // Una categoría que el panel quitó deja de filtrar.
  const filtros: Opciones = { ...opc, categoria: slugs.includes(opc.categoria) ? opc.categoria : '' }
  return { q, ciudad, slugs, nombreDe, filtros, activos: contarActivos(filtros), setOpc }
}

/** Buscar: filtros a la izquierda (panel con scroll propio) y resultados a la derecha (otro scroll). En móvil, los filtros van en un cajón. */
export function Buscar() {
  const { q, ciudad, slugs, nombreDe, filtros, activos, setOpc } = useBusqueda()
  const [orden, setOrden] = useState<Orden>('recientes')
  const [cajon, setCajon] = useCajon()
  const { datos, cargando, fallo, reintentar, porPagina, pagina, total, clave, irAPagina, panel } = useResultados({ q, filtros, orden, ciudad })
  const resultados = datos?.items ?? []
  const cantidad = datos?.total ?? 0

  const cambiar = (parte: Partial<Opciones>) => setOpc((o) => ({ ...o, ...parte }))

  const textoCantidad = textoDeCantidad(cargando, cantidad, filtros.cerca ? ciudad : undefined)

  return (
    <div className="buscar">
      {cajon && <div className="buscar__velo" onClick={() => setCajon(false)} aria-hidden />}

      <PanelFiltros
        abierto={cajon}
        onCerrar={() => setCajon(false)}
        filtros={filtros}
        activos={activos}
        cantidad={cantidad}
        ciudad={ciudad}
        slugs={slugs}
        nombreDe={nombreDe}
        cambiar={cambiar}
        onLimpiar={() => setOpc(FILTROS_VACIOS)}
      />

      <section ref={panel} className="buscar__resultados" aria-labelledby="buscar-titulo">
        <CabezaResultados
          titulo={q || (filtros.categoria ? nombreDe(filtros.categoria) : 'Todo el equipo')}
          texto={textoCantidad}
          activos={activos}
          orden={orden}
          onOrden={setOrden}
          onAbrir={() => setCajon(true)}
        />

        {cargando && (
          <div className="buscar__lista" aria-busy>
            {Array.from({ length: porPagina }, (_, i) => (
              <TarjetaEsqueleto key={i} />
            ))}
          </div>
        )}

        {fallo && <ErrorCarga onReintentar={reintentar} />}

        {datos && resultados.length > 0 && <ListaResultados clave={`${clave}-${pagina}`} items={resultados} pagina={pagina} total={total} onIr={irAPagina} />}

        {datos && resultados.length === 0 && <SinResultados filtrado={Boolean(activos || q)} onLimpiar={() => setOpc(FILTROS_VACIOS)} />}
      </section>
    </div>
  )
}
