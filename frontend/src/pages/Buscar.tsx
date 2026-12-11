import { Estado } from '../components/Estado'
import { Falla } from '../components/Falla'
import { useEffect, useId, useRef, useState, useSyncExternalStore, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Buscador } from '../components/Buscador'
import { Animado } from '../components/Animado'
import { HojaModal } from '../components/HojaModal'
import { IconArrowLeft, IconArrowRight, IconChevronDown, IconClose, IconGrid, IconSearch, IconSliders } from '../components/Icons'
import { ListingCard, TarjetaEsqueleto } from '../components/ListingCard'
import {
  CATEGORIAS_EJEMPLO,
  COLORES,
  consultaDe,
  contarActivos,
  ESTADOS,
  escribirBusqueda,
  fichasActivas,
  FILTROS_VACIOS,
  leerBusqueda,
  ordenesPara,
  type Busqueda,
  type Opciones,
} from '../data/busqueda'
import { useCarga } from '../hooks/useCarga'
import { useCatalogo } from '../hooks/useCatalogo'
import { useZonaActiva } from '../hooks/useZonaActiva'
import type { Categoria } from '../lib/catalogo'
import { useDocumentTitle } from '../hooks/useDocumentTitle'
import { listarPublicaciones, type Facetas, type OpcionFaceta, type Orden, type Tarjeta } from '../lib/publicaciones'
import type { EstadoZona } from '../lib/zona'
import { ChipZona } from '../components/ubicacion/ChipZona'

// Web: 4 columnas × 8 filas (32); móvil: 8 (2 × 4).
const POR_PAGINA_WEB = 32
const POR_PAGINA_MOVIL = 8
/** Opciones visibles de un filtro largo (marcas) antes de «Ver todas». */
const VISIBLES = 8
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

function Grupo({ titulo, children }: Readonly<{ titulo: string; children: ReactNode }>) {
  return (
    <fieldset className="filtro">
      <legend className="filtro__titulo">{titulo}</legend>
      {children}
    </fieldset>
  )
}

const Cantidad = ({ n }: { n?: number }) => (n === undefined ? null : <span className="filtro__cantidad">{n}</span>)

type ListaProps = { opciones: OpcionFaceta[]; marcadas: string[]; onCambio: (v: string) => void }

/** Casillas de una sola elección (categoría) con cuántas publicaciones hay en cada una. */
function Casillas({ opciones, marcadas, onCambio }: Readonly<ListaProps>) {
  return (
    <ul className="filtro__lista">
      {opciones.map((o) => (
        <li key={o.valor}>
          <label className="casilla">
            <input type="checkbox" checked={marcadas.includes(o.valor)} onChange={() => onCambio(o.valor)} />
            <span>{o.texto}</span>
            <Cantidad n={o.cantidad < 0 ? undefined : o.cantidad} />
          </label>
        </li>
      ))}
    </ul>
  )
}

/** Fichas de varias elecciones. Las listas largas muestran las más comunes y «Ver todas». */
function Fichas({ opciones, marcadas, onCambio }: Readonly<ListaProps>) {
  const [todas, setTodas] = useState(false)
  const visibles = todas ? opciones : opciones.filter((o, i) => i < VISIBLES || marcadas.includes(o.valor))
  return (
    <>
      <div className="filtro__fichas">
        {visibles.map((o) => (
          <button key={o.valor} type="button" className="ficha" aria-pressed={marcadas.includes(o.valor)} onClick={() => onCambio(o.valor)}>
            {o.texto}
            <Cantidad n={o.cantidad < 0 ? undefined : o.cantidad} />
          </button>
        ))}
      </div>
      {opciones.length > visibles.length && (
        <button type="button" className="filtro__mas" onClick={() => setTodas(true)}>
          Ver todas ({opciones.length})
        </button>
      )}
    </>
  )
}

function Colores({ opciones, marcadas, onCambio }: Readonly<ListaProps>) {
  return (
    <div className="filtro__colores">
      {opciones.map((o) => {
        const muestra = COLORES.find((c) => c.nombre === o.valor)?.muestra ?? 'transparent'
        return (
          <button
            key={o.valor}
            type="button"
            className="color"
            aria-pressed={marcadas.includes(o.valor)}
            aria-label={`${o.texto}, ${o.cantidad} ${o.cantidad === 1 ? 'publicación' : 'publicaciones'}`}
            title={o.texto}
            onClick={() => onCambio(o.valor)}
          >
            <span className="color__muestra" style={{ background: muestra }} aria-hidden />
            <span className="color__nombre" aria-hidden>
              {o.texto}
            </span>
          </button>
        )
      })}
    </div>
  )
}

function Interruptor({ texto, activo, onCambio }: Readonly<{ texto: string; activo: boolean; onCambio: (v: boolean) => void }>) {
  return (
    <label className="interruptor">
      <span>{texto}</span>
      <input type="checkbox" role="switch" checked={activo} onChange={(e) => onCambio(e.target.checked)} />
      <i aria-hidden />
    </label>
  )
}

/** Sin zona no se muestra nada: lo publicado se ve por cercanía. */
function NadaQueVer({ desde, filtrado, onLimpiar }: Readonly<{ desde: EstadoZona; filtrado: boolean; onLimpiar: () => void }>) {
  if (desde.zona) return <SinResultados filtrado={filtrado} onLimpiar={onLimpiar} />
  return (
    <Estado foto="brujula" titulo="Elige tu zona para ver artículos cerca" texto="Te mostramos lo que está cerca de donde buscas.">
      <ChipZona className="btn" />
    </Estado>
  )
}

function SinResultados({ filtrado, onLimpiar }: Readonly<{ filtrado: boolean; onLimpiar: () => void }>) {
  return (
    <Estado
      compacto
      foto={filtrado ? 'binoculares' : 'fogata'}
      titulo={filtrado ? 'Sin resultados' : 'Aún no hay artículos cerca'}
      texto={filtrado ? 'Prueba quitando algún filtro o con otras palabras.' : 'Sé el primero en publicar tu equipo outdoor.'}
    >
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
    </Estado>
  )
}

function Paginacion({ pagina, total, onIr }: Readonly<{ pagina: number; total: number; onIr: (n: number) => void }>) {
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

/** Categorías con su cantidad; mientras llegan los conteos, las del catálogo sin número. */
function opcionesDeCategoria(facetas: Facetas | null, categorias: { slug: string; nombre: string }[], elegida: string): OpcionFaceta[] {
  if (!facetas) return categorias.map((c) => ({ valor: c.slug, texto: c.nombre, cantidad: -1 }))
  const conteo = new Map(facetas.categorias.map((o) => [o.valor, o.cantidad]))
  // Solo las que tienen resultados, en el orden del catálogo, y siempre la elegida.
  return categorias
    .filter((c) => conteo.has(c.slug) || c.slug === elegida)
    .map((c) => ({ valor: c.slug, texto: c.nombre, cantidad: conteo.get(c.slug) ?? 0 }))
}

interface PropsPanel {
  abierto: boolean
  onCerrar: () => void
  filtros: Opciones
  facetas: Facetas | null
  categorias: { slug: string; nombre: string }[]
  activos: number
  cantidad: number
  cambiar: (parte: Partial<Opciones>) => void
  onLimpiar: () => void
}

function FiltrosDeFicha({ filtros: f, facetas, cambiar }: Readonly<Pick<PropsPanel, 'filtros' | 'facetas' | 'cambiar'>>) {
  return (
    <>
      {facetas?.atributos.map((a) => {
        const marcadas = f.atributos[a.clave] ?? []
        return (
          <Grupo key={a.clave} titulo={a.nombre}>
            <Fichas opciones={a.opciones} marcadas={marcadas} onCambio={(v) => cambiar({ atributos: { ...f.atributos, [a.clave]: alternar(marcadas, v) } })} />
          </Grupo>
        )
      })}
      {Boolean(facetas?.colores.length) && (
        <Grupo titulo="Color">
          <Colores opciones={facetas?.colores ?? []} marcadas={f.colores} onCambio={(v) => cambiar({ colores: alternar(f.colores, v) })} />
        </Grupo>
      )}
    </>
  )
}

function RangoPrecio({ filtros: f, cambiar }: Readonly<Pick<PropsPanel, 'filtros' | 'cambiar'>>) {
  return (
    <div className="filtro__precio">
      <label>
        <span className="sr-only">Precio mínimo</span>
        <input type="text" inputMode="numeric" placeholder="Mín" value={f.min ?? ''} onChange={(e) => cambiar({ min: aNumero(e.target.value) })} />
      </label>
      <span aria-hidden>–</span>
      <label>
        <span className="sr-only">Precio máximo</span>
        <input type="text" inputMode="numeric" placeholder="Máx" value={f.max ?? ''} onChange={(e) => cambiar({ max: aNumero(e.target.value) })} />
      </label>
    </div>
  )
}

type PropsBarra = Pick<PropsPanel, 'filtros' | 'facetas' | 'categorias' | 'activos' | 'cantidad' | 'cambiar'> & {
  q: string
  orden: Orden
  onOrden: (o: Orden) => void
  onTodos: () => void
}

type Ficha = { id: string; texto: string; puesto: boolean; contenido: ReactNode; unaSola?: boolean }

/** Las fichas de la barra: una por filtro, con lo elegido a la vista. */
function fichasDe({ filtros: f, facetas, categorias, cambiar }: PropsBarra, cerrar: () => void): Ficha[] {
  const conCuenta = (texto: string, n: number) => (n ? `${texto} · ${n}` : texto)
  const categoria = categorias.find((c) => c.slug === f.categoria)
  return [
    {
      id: 'categoria',
      texto: categoria?.nombre ?? 'Categoría',
      puesto: Boolean(categoria),
      unaSola: true,
      contenido: (
        <Casillas
          opciones={opcionesDeCategoria(facetas, categorias, f.categoria)}
          marcadas={f.categoria ? [f.categoria] : []}
          onCambio={(v) => {
            cambiar({ categoria: f.categoria === v ? '' : v, subcategoria: '', atributos: {} })
            cerrar()
          }}
        />
      ),
    },
    ...(f.categoria && facetas?.subcategorias.length
      ? [
          {
            id: 'subcategoria',
            texto: facetas.subcategorias.find((o) => o.valor === f.subcategoria)?.texto ?? 'Tipo',
            puesto: Boolean(f.subcategoria),
            unaSola: true,
            contenido: (
              <Fichas
                opciones={facetas.subcategorias}
                marcadas={f.subcategoria ? [f.subcategoria] : []}
                onCambio={(v) => {
                  cambiar({ subcategoria: f.subcategoria === v ? '' : v })
                  cerrar()
                }}
              />
            ),
          },
        ]
      : []),
    ...(facetas?.atributos ?? []).map((a) => {
      const marcadas = f.atributos[a.clave] ?? []
      return {
        id: a.clave,
        texto: conCuenta(a.nombre, marcadas.length),
        puesto: marcadas.length > 0,
        contenido: <Fichas opciones={a.opciones} marcadas={marcadas} onCambio={(v) => cambiar({ atributos: { ...f.atributos, [a.clave]: alternar(marcadas, v) } })} />,
      }
    }),
    { id: 'precio', texto: 'Precio', puesto: f.min !== null || f.max !== null, contenido: <RangoPrecio filtros={f} cambiar={cambiar} /> },
    ...(facetas?.colores.length
      ? [
          {
            id: 'color',
            texto: conCuenta('Color', f.colores.length),
            puesto: f.colores.length > 0,
            contenido: <Colores opciones={facetas.colores} marcadas={f.colores} onCambio={(v) => cambiar({ colores: alternar(f.colores, v) })} />,
          },
        ]
      : []),
    {
      id: 'estado',
      texto: conCuenta('Estado', f.estados.length),
      puesto: f.estados.length > 0,
      contenido: <Fichas opciones={ESTADOS.map((e) => ({ valor: e, texto: e, cantidad: -1 }))} marcadas={f.estados} onCambio={(v) => cambiar({ estados: alternar(f.estados, v) })} />,
    },
  ]
}

/** Teléfono: cada filtro a un toque, en una fila que se desliza, y el orden en los cuatro cuadros. */
export function BarraFiltros(props: Readonly<PropsBarra>) {
  const { filtros, activos, cantidad, cambiar, q, orden, onOrden, onTodos } = props
  const [abierta, setAbierta] = useState('')
  const cerrar = () => setAbierta('')
  const fichas = fichasDe(props, cerrar)
  const ordenando = abierta === 'orden'
  const ficha = fichas.find((x) => x.id === abierta)
  const titulo = ordenando ? 'Ordenar por' : ficha?.texto.split(' · ')[0]

  return (
    <div className="barra-filtros">
      <button type="button" className="barra-filtros__icono" aria-label="Todos los filtros" onClick={onTodos}>
        <IconSliders />
        {activos > 0 && <b>{activos}</b>}
      </button>
      <ul className="barra-filtros__fichas">
        {fichas.map((x) => (
          <li key={x.id}>
            <button type="button" className="barra-filtros__ficha" data-puesto={x.puesto || undefined} aria-haspopup="dialog" onClick={() => setAbierta(x.id)}>
              {x.texto} <IconChevronDown />
            </button>
          </li>
        ))}
        <li>
          <button type="button" className="barra-filtros__ficha" data-puesto={filtros.ofertas || undefined} aria-pressed={filtros.ofertas} onClick={() => cambiar({ ofertas: !filtros.ofertas })}>
            Acepta ofertas
          </button>
        </li>
      </ul>
      <button type="button" className="barra-filtros__icono" aria-label="Ordenar" aria-haspopup="dialog" onClick={() => setAbierta('orden')}>
        <IconGrid />
      </button>

      {(ordenando || ficha) && (
        <HojaModal tituloId="hoja-filtro-titulo" alCerrar={cerrar} clase="hoja-filtro">
          <div className="hoja-filtro__cabeza">
            <h2 id="hoja-filtro-titulo">{titulo}</h2>
            <button type="button" className="hoja-filtro__cerrar" aria-label="Cerrar" onClick={cerrar}>
              <IconClose />
            </button>
          </div>
          <div className="hoja-filtro__cuerpo">
            {ordenando ? (
              <ul className="hoja-filtro__orden">
                {ordenesPara(q).map((o) => (
                  <li key={o.valor}>
                    <button
                      type="button"
                      aria-pressed={o.valor === orden}
                      onClick={() => {
                        onOrden(o.valor)
                        cerrar()
                      }}
                    >
                      {o.texto}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              ficha?.contenido
            )}
            {ficha && !ficha.unaSola && (
              <button type="button" className="btn hoja-filtro__ver" onClick={cerrar}>
                Ver {cantidad} {cantidad === 1 ? 'resultado' : 'resultados'}
              </button>
            )}
          </div>
        </HojaModal>
      )}
    </div>
  )
}

function PanelFiltros({ abierto, onCerrar, filtros: f, facetas, categorias, activos, cantidad, cambiar, onLimpiar }: Readonly<PropsPanel>) {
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
          opciones={opcionesDeCategoria(facetas, categorias, f.categoria)}
          marcadas={f.categoria ? [f.categoria] : []}
          // Otra categoría trae otros filtros de ficha: se empiezan de cero.
          onCambio={(v) => cambiar({ categoria: f.categoria === v ? '' : v, subcategoria: '', atributos: {} })}
        />
      </Grupo>

      {f.categoria && Boolean(facetas?.subcategorias.length) && (
        <Grupo titulo="Subcategoría">
          <Fichas
            opciones={facetas?.subcategorias ?? []}
            marcadas={f.subcategoria ? [f.subcategoria] : []}
            onCambio={(v) => cambiar({ subcategoria: f.subcategoria === v ? '' : v })}
          />
        </Grupo>
      )}

      <FiltrosDeFicha filtros={f} facetas={facetas} cambiar={cambiar} />

      <Grupo titulo="Zona">
        <ChipZona />
      </Grupo>

      <Grupo titulo="Precio (COP)">
        <RangoPrecio filtros={f} cambiar={cambiar} />
      </Grupo>

      <Grupo titulo="Estado">
        <Fichas
          opciones={ESTADOS.map((e) => ({ valor: e, texto: e, cantidad: -1 }))}
          marcadas={f.estados}
          onCambio={(v) => cambiar({ estados: alternar(f.estados, v) })}
        />
      </Grupo>

      <div className="filtro filtro--interruptores">
        <Interruptor texto="Acepta ofertas" activo={f.ofertas} onCambio={(v) => cambiar({ ofertas: v })} />
      </div>

      <div className="buscar__ver">
        <button type="button" className="btn" onClick={() => onCerrar()}>
          Ver {cantidad} {cantidad === 1 ? 'resultado' : 'resultados'}
        </button>
      </div>
    </aside>
  )
}

/** Resultados del API paginados; vuelve a la página 1 cuando cambia la búsqueda, un filtro o el orden. */
function useResultados(busqueda: Busqueda, { zona, radio }: EstadoZona) {
  const esWeb = useSyncExternalStore(suscribirWeb, () => window.matchMedia(consultaWeb).matches, () => false)
  const porPagina = esWeb ? POR_PAGINA_WEB : POR_PAGINA_MOVIL
  const clave = JSON.stringify([busqueda, porPagina, zona?.lat, zona?.lon, radio])
  const [actual, setActual] = useState({ clave: '', pagina: 0 })
  const pagina = actual.clave === clave ? actual.pagina : 0
  const carga = useCarga(
    // Sin zona no se pide nada.
    () =>
      zona
        ? listarPublicaciones({ ...consultaDe(busqueda), desde: zona, radio, pagina: pagina + 1, porPagina })
        : Promise.resolve({ items: [], total: 0, pagina: 1, porPagina, facetas: null, correccion: null }),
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

/** Los conteos de la última respuesta: mientras llega la siguiente, los filtros no desaparecen. */
function useUltimasFacetas(nuevas: Facetas | null | undefined) {
  const [ultimas, setUltimas] = useState<Facetas | null>(null)
  if (nuevas && nuevas !== ultimas) setUltimas(nuevas)
  return nuevas ?? ultimas
}

interface PropsCabeza {
  titulo: string
  texto: string
  q: string
  orden: Orden
  onOrden: (o: Orden) => void
}

function CabezaResultados({ titulo, texto, q, orden, onOrden }: Readonly<PropsCabeza>) {
  const idOrden = useId()
  return (
    <header className="buscar__cabeza">
      <div>
        <h1 id="buscar-titulo">{titulo}</h1>
        <p aria-live="polite">
          {texto.endsWith('…') && <IconSearch className="buscando-lupa" />}
          <Animado>{texto}</Animado>
        </p>
      </div>
      <div className="buscar__acciones">
        <label className="buscar__orden" htmlFor={idOrden}>
          <span className="sr-only">Ordenar por</span>
          <select id={idOrden} value={orden} onChange={(e) => onOrden(e.target.value as Orden)}>
            {ordenesPara(q).map((o) => (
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

function Correccion({ escrito, corregido, onUsar }: Readonly<{ escrito: string; corregido: string; onUsar: () => void }>) {
  return (
    <p className="buscar__correccion">
      <output>
        No encontramos «{escrito}». Te mostramos resultados de <b>«{corregido}»</b>.{' '}
        <button type="button" className="buscar__enlace" onClick={onUsar}>
          Buscar «{corregido}»
        </button>
      </output>
    </p>
  )
}

function FiltrosActivos({ filtros, nombres, cambiar }: Readonly<{ filtros: Opciones; nombres: (grupo: string, valor: string) => string; cambiar: (f: Opciones) => void }>) {
  const fichas = fichasActivas(filtros, nombres)
  if (!fichas.length) return null
  return (
    <ul className="buscar__activos" aria-label="Filtros puestos">
      {fichas.map((ficha) => (
        <li key={ficha.id}>
          <button type="button" className="ficha ficha--activa" onClick={() => cambiar(ficha.quitar(filtros))} aria-label={`Quitar filtro: ${ficha.texto}`}>
            {ficha.texto} <IconClose />
          </button>
        </li>
      ))}
    </ul>
  )
}

function etiquetaDe(a: Tarjeta) {
  if (a.reservada) return 'Reservado'
  return a.negociable ? 'Negociable' : undefined
}

function textoDeCantidad(cargando: boolean, cantidad: number, { zona }: EstadoZona) {
  if (cargando) return 'Buscando…'
  if (!zona) return 'Falta elegir tu zona'
  return `${cantidad} ${cantidad === 1 ? 'resultado' : 'resultados'} cerca de ${zona.nombre}`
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

/**
 * La búsqueda vive en la dirección (`/buscar?q=…&categoria=…&atr=marca:trek`): se comparte, sobrevive al
 * botón «atrás» y abre igual en la app. Una categoría que el panel quitó deja de filtrar.
 */
function useBusqueda() {
  const [params, setParams] = useSearchParams()
  const arbol = useCatalogo().categorias
  const categorias = arbol ?? CATEGORIAS_EJEMPLO
  const leida = leerBusqueda(params)
  const valida = categorias.some((c) => c.slug === leida.filtros.categoria)
  const busqueda: Busqueda = valida ? leida : { ...leida, filtros: { ...leida.filtros, categoria: '', subcategoria: '' } }
  const ir = (nueva: Busqueda) => setParams(escribirBusqueda(nueva), { replace: true })
  return { busqueda, ir, categorias, arbol }
}

/** Cómo se llama lo elegido (para el título y las fichas de filtros puestos). */
function nombresDe(f: Opciones, categorias: { slug: string; nombre: string }[], arbol: Categoria[] | null, facetas: Facetas | null) {
  const nombreCategoria = categorias.find((c) => c.slug === f.categoria)?.nombre ?? ''
  const subcategorias = arbol?.find((c) => c.slug === f.categoria)?.subcategorias ?? []
  const nombreSub =
    facetas?.subcategorias.find((o) => o.valor === f.subcategoria)?.texto ?? subcategorias.find((s) => s.slug === f.subcategoria)?.nombre ?? ''
  const nombres = (grupo: string, valor: string) => {
    if (grupo === 'categoria') return nombreCategoria || valor
    if (grupo === 'subcategoria') return nombreSub || valor
    return facetas?.atributos.find((a) => a.clave === grupo)?.opciones.find((o) => o.valor === valor)?.texto ?? valor
  }
  return { nombreCategoria, nombreSub, nombres }
}

/** Buscar: filtros a la izquierda (panel con scroll propio) y resultados a la derecha (otro scroll). En móvil, los filtros van en un cajón. */
export function Buscar() {
  const { busqueda, ir, categorias, arbol } = useBusqueda()
  const desde = useZonaActiva()
  const { q, orden, filtros } = busqueda
  const [cajon, setCajon] = useCajon()
  const { datos, cargando, fallo, reintentar, porPagina, pagina, total, clave, irAPagina, panel } = useResultados(busqueda, desde)
  const facetas = useUltimasFacetas(datos?.facetas)
  const resultados = datos?.items ?? []
  const cantidad = datos?.total ?? 0
  const activos = contarActivos(filtros)

  const cambiarFiltros = (f: Opciones) => ir({ ...busqueda, filtros: f })
  const cambiar = (parte: Partial<Opciones>) => cambiarFiltros({ ...filtros, ...parte })
  const limpiar = () => cambiarFiltros(FILTROS_VACIOS)

  const { nombreCategoria, nombreSub, nombres } = nombresDe(filtros, categorias, arbol, facetas)
  useDocumentTitle(q ? `${q} · Buscar · Akampar` : 'Buscar · Akampar')

  return (
    <div className="buscar">
      {cajon && <div className="buscar__velo" onClick={() => setCajon(false)} aria-hidden />}

      <PanelFiltros
        abierto={cajon}
        onCerrar={() => setCajon(false)}
        filtros={filtros}
        facetas={facetas}
        categorias={categorias}
        activos={activos}
        cantidad={cantidad}
        cambiar={cambiar}
        onLimpiar={limpiar}
      />

      <section ref={panel} className="buscar__resultados" aria-labelledby="buscar-titulo">
        {/* En el teléfono la cabecera no tiene buscador: va aquí, con las mismas sugerencias. */}
        <Buscador key={q} className="buscar__buscador" etiqueta="Buscar equipo" placeholder="¿Qué equipo buscas?" inicial={q} />

        <CabezaResultados
          titulo={q || nombreSub || nombreCategoria || 'Todo el equipo'}
          texto={textoDeCantidad(cargando, cantidad, desde)}
          q={q}
          orden={orden}
          onOrden={(o) => ir({ ...busqueda, orden: o })}
        />

        <BarraFiltros
          filtros={filtros}
          facetas={facetas}
          categorias={categorias}
          activos={activos}
          cantidad={cantidad}
          cambiar={cambiar}
          q={q}
          orden={orden}
          onOrden={(o) => ir({ ...busqueda, orden: o })}
          onTodos={() => setCajon(true)}
        />

        {datos?.correccion && <Correccion escrito={q} corregido={datos.correccion} onUsar={() => ir({ ...busqueda, q: datos.correccion ?? q })} />}


        <FiltrosActivos filtros={filtros} nombres={nombres} cambiar={cambiarFiltros} />

        {cargando && (
          <div className="buscar__lista" aria-busy>
            {Array.from({ length: porPagina }, (_, i) => (
              <TarjetaEsqueleto key={i} />
            ))}
          </div>
        )}

        {fallo && <Falla compacto titulo="No pudimos cargar los resultados" onReintentar={reintentar} />}

        {datos && resultados.length > 0 && (
          <>
            <div key={`${clave}-${pagina}`} className="buscar__lista">
              {resultados.map((a) => (
                <ListingCard key={a.id} p={a} etiqueta={etiquetaDe(a)} />
              ))}
            </div>
            <Paginacion pagina={pagina} total={total} onIr={irAPagina} />
          </>
        )}

        {datos && resultados.length === 0 && (
          <NadaQueVer desde={desde} filtrado={Boolean(activos || q)} onLimpiar={limpiar} />
        )}
      </section>
    </div>
  )
}
