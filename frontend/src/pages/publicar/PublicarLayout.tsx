import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate, useParams } from 'react-router'
import { EsqueletoPagina } from '../../components/Esqueletos'
import { IconArrowLeft } from '../../components/Icons'
import { nombreCiudad } from '../../data/ciudades'
import { useCarga } from '../../hooks/useCarga'
import { useCatalogo } from '../../hooks/useCatalogo'
import { useAutorrelleno, type AutorrellenoIA } from '../../hooks/useAutorrelleno'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { elegida, valorDe } from '../../lib/catalogo'
import { cerrarExito, mostrarEspera, mostrarExito } from '../../lib/exito'
import {
  borradorDesde,
  crearPublicacion,
  exitoDe,
  guardarPublicacion,
  volverTrasEditar,
  mensajeDeError,
  miPublicacion,
  type DatosPublicacion,
  type Editable,
  type Situacion,
} from '../../lib/publicaciones'
import { useSesion } from '../../lib/sesion'
import { miUltimoLugar, moverPublicaciones, type UbicacionExacta } from '../../lib/ubicacion'
import { destinoSeguro } from '../../lib/validacion'

export const MAX_FOTOS = 10

/** Una foto del borrador: nueva (con archivo, aún sin subir) o ya guardada en la publicación (con clave). */
export type Foto = { id: string; url: string; archivo?: File; clave?: string }

export type Borrador = {
  fotos: Foto[]
  titulo: string
  /** Identificadores estables (slug) de lo elegido en el catálogo del panel. */
  categoria: string
  subcategoria: string
  /** Valores por identificador de atributo. */
  atributos: Record<string, string>
  estado: string
  descripcion: string
  precio: number
  aceptaOfertas: boolean
  precioMinimo: number
  /** Uno de la paleta fija de Buscar; vacío = sin indicar. */
  color: string
  /** Dónde está el artículo (punto exacto; los demás solo ven la zona). */
  ubicacion: UbicacionExacta | null
  /** Al guardar, llevar el nuevo lugar a las demás publicaciones. */
  usarEnTodas: boolean
}

/** Lo que se muestra al terminar: la publicación creada o la editada. */
export type Resultado = {
  id: string
  titulo: string
  ciudad: string
  situacion?: Situacion
  /** Cambió de lugar al editar: puede llevarse a las demás publicaciones. */
  lugarNuevo?: UbicacionExacta
}

export type ContextoPublicar = {
  borrador: Borrador
  catalogo: ReturnType<typeof useCatalogo>
  cambiar: (parcial: Partial<Borrador>) => void
  agregarFotos: (archivos: File[]) => void
  quitarFoto: (id: string) => void
  hacerPrincipal: (id: string) => void
  /** Ruta del primer paso: `/publicar` o `/publicacion/<id>/editar`. Los demás pasos cuelgan de ella. */
  base: string
  /** Se está editando una publicación ya guardada (no publicando una nueva). */
  editando: boolean
  /** La publicación creada o guardada; null mientras no se haya enviado. */
  /** Al editar, el artículo cambió de sitio. */
  lugarCambio: boolean
  enviando: boolean
  /** Fotos subidas hasta ahora, mientras se publica. */
  progreso: { hechas: number; total: number } | null
  error: string
  /** Municipio donde aparece la publicación (el del punto marcado). */
  ciudad: string
  publicar: () => void
  /** Autorrelleno con IA al subir la foto (con permiso previo de la persona). Solo al publicar. */
  ia: AutorrellenoIA
}

const INICIAL: Borrador = {
  fotos: [],
  titulo: '',
  categoria: '',
  subcategoria: '',
  atributos: {},
  estado: '',
  descripcion: '',
  precio: 0,
  aceptaOfertas: true,
  precioMinimo: 0,
  color: '',
  ubicacion: null,
  usarEnTodas: false,
}

const PASOS = [
  { ruta: '', nombre: 'Fotos' },
  { ruta: '/informacion', nombre: 'Información' },
  { ruta: '/precio', nombre: 'Precio' },
] as const

/** Publicar (`/publicar`) o editar una publicación propia (`/publicacion/:id/editar`): mismos pasos. */
export function PublicarLayout() {
  const { id } = useParams()
  const { usuario } = useSesion()
  const { pathname } = useLocation()
  if (!usuario) return <Navigate to={`/ingresar?volver=${encodeURIComponent(destinoSeguro(pathname))}`} replace />
  return id ? <CargarEditable id={id} /> : <Flujo />
}

/** Trae la publicación guardada antes de abrir los pasos con sus datos. */
function CargarEditable({ id }: Readonly<{ id: string }>) {
  useDocumentTitle('Editar publicación · Akampar')
  const { datos, fallo, error, reintentar } = useCarga(() => miPublicacion(id), id)
  if (datos) return <Flujo key={datos.id} original={datos} />
  if (!fallo) return <EsqueletoPagina />
  return (
    <section className="contenedor publicar">
      <div className="listado-aviso" role="alert">
        <h1 className="publicar__titulo">No se puede editar esta publicación</h1>
        <p>{mensajeDeError(error)}</p>
        <button type="button" className="btn btn--contorno" onClick={reintentar}>
          Reintentar
        </button>
        <Link to="/perfil" className="btn">
          Mis publicaciones
        </Link>
      </div>
    </section>
  )
}

const lugarCambiado = (antes: UbicacionExacta | null | undefined, ahora: UbicacionExacta | null | undefined) =>
  ahora && (antes?.lat !== ahora.lat || antes.lon !== ahora.lon) ? ahora : undefined

function clasePaso(i: number, actual: number) {
  if (i === actual) return 'actual'
  return i < actual ? 'hecho' : ''
}

/** Estado del borrador compartido por los pasos: fotos, información y precio. */
function Flujo({ original }: Readonly<{ original?: Editable }>) {
  const { pathname, state: estadoRuta } = useLocation()
  const navigate = useNavigate()
  const { usuario } = useSesion()
  const catalogo = useCatalogo()
  const editando = Boolean(original)
  const base = original ? `/publicacion/${original.id}/editar` : '/publicar'
  const [borrador, setBorrador] = useState<Borrador>(() => (original ? borradorDesde(original) : INICIAL))
  // Dónde empezó la edición en el historial, para volver a la pantalla de antes al guardar.
  const [entrada] = useState(() => ({
    indice: (window.history.state as { idx?: number } | null)?.idx,
    desdeDetalle: Boolean((estadoRuta as { desdeDetalle?: boolean } | null)?.desdeDetalle),
  }))
  const [enviando, setEnviando] = useState(false)
  const [progreso, setProgreso] = useState<ContextoPublicar['progreso']>(null)
  const [error, setError] = useState('')
  const ciudad = borrador.ubicacion?.municipio ?? nombreCiudad(original ? original.ciudad : usuario?.ciudad) ?? 'Colombia'
  const urls = useRef(new Set<string>())
  const paso = pathname.slice(base.length).replace(/\/$/, '')
  const titulo = editando ? 'Editar publicación' : 'Vender un artículo'
  useDocumentTitle(`${paso === '/vista-previa' ? 'Vista previa' : titulo} · Akampar`)

  // Libera las vistas previas de las fotos al salir del flujo.
  useEffect(() => {
    const guardadas = urls.current
    return () => guardadas.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const cambiarBorrador = useCallback((parcial: Partial<Borrador>) => setBorrador((b) => ({ ...b, ...parcial })), [])

  // Al publicar se propone el último lugar usado: no hay que marcarlo cada vez.
  useEffect(() => {
    if (editando) return
    let vigente = true
    miUltimoLugar().then(
      (ultimo) => vigente && ultimo && setBorrador((b) => (b.ubicacion ? b : { ...b, ubicacion: ultimo })),
      () => undefined,
    )
    return () => {
      vigente = false
    }
  }, [editando])
  const ia = useAutorrelleno({
    // Al editar la ficha ya está escrita: no se analiza nada con IA.
    principal: editando ? undefined : borrador.fotos[0]?.archivo,
    borrador,
    categorias: catalogo.categorias ?? [],
    cambiar: cambiarBorrador,
  })
  const { editados } = ia
  /** Cambios de la persona: lo que edite deja de marcarse como «sugerido por IA». */
  const cambiar = useCallback(
    (parcial: Partial<Borrador>) => {
      editados(parcial)
      cambiarBorrador(parcial)
    },
    [cambiarBorrador, editados],
  )

  const agregarFotos = useCallback((archivos: File[]) => {
    const nuevas = archivos
      .filter((a) => a.type.startsWith('image/'))
      .map((archivo) => {
        const url = URL.createObjectURL(archivo)
        urls.current.add(url)
        return { id: `${url}`, url, archivo }
      })
    setBorrador((b) => ({ ...b, fotos: [...b.fotos, ...nuevas].slice(0, MAX_FOTOS) }))
  }, [])

  const quitarFoto = useCallback((id: string) => {
    setBorrador((b) => ({ ...b, fotos: b.fotos.filter((f) => f.id !== id) }))
  }, [])

  const hacerPrincipal = useCallback((id: string) => {
    setBorrador((b) => {
      const f = b.fotos.find((x) => x.id === id)
      return f ? { ...b, fotos: [f, ...b.fotos.filter((x) => x.id !== id)] } : b
    })
  }, [])

  const publicar = useCallback(() => {
    if (enviando) return
    const { atributos: definidos } = elegida(catalogo.categorias ?? [], borrador)
    const atributos = Object.fromEntries(
      definidos.flatMap((a) => {
        const valor = valorDe(a, borrador.atributos)
        return valor ? [[a.id, valor] as [string, string]] : []
      }),
    )
    setEnviando(true)
    setError('')
    const datos: DatosPublicacion = {
      titulo: borrador.titulo.trim(),
      descripcion: borrador.descripcion.trim(),
      estado: borrador.estado,
      categoria: borrador.categoria,
      subcategoria: borrador.subcategoria,
      atributos,
      precio: borrador.precio,
      aceptaOfertas: borrador.aceptaOfertas,
      precioMinimo: borrador.aceptaOfertas ? borrador.precioMinimo : 0,
      color: borrador.color,
      ubicacion: borrador.ubicacion,
    }
    const espera = original ? 'Guardando cambios…' : 'Publicando tu artículo…'
    mostrarEspera(espera)
    const avance = (hechas: number, total: number) => {
      setProgreso(total ? { hechas, total } : null)
      mostrarEspera(espera, total ? `Subiendo fotos ${hechas}/${total}` : undefined)
    }
    const envio: Promise<Resultado> = original
      ? guardarPublicacion(original, datos, borrador.fotos, avance).then((situacion) => ({
          id: original.id,
          titulo: datos.titulo,
          ciudad,
          situacion,
          lugarNuevo: lugarCambiado(original.ubicacion, datos.ubicacion),
        }))
      : crearPublicacion(
          datos,
          borrador.fotos.flatMap((f) => (f.archivo ? [f.archivo] : [])),
          avance,
        )
    envio.then(
      async (resultado) => {
        const { encabezado, texto } = exitoDe(resultado, Boolean(original))
        let aviso = texto
        if (resultado.lugarNuevo && borrador.usarEnTodas) {
          await moverPublicaciones(resultado.lugarNuevo).catch(() => {
            aviso = `${texto} No pudimos llevar el lugar a las demás.`
          })
        }
        setEnviando(false)
        mostrarExito(encabezado, aviso)
        // Lo nuevo termina en el inicio; lo editado vuelve a donde se estaba.
        const actual = (window.history.state as { idx?: number } | null)?.idx
        const destino = original ? volverTrasEditar(entrada, actual, resultado.situacion) : '/'
        if (typeof destino === 'number') void navigate(destino)
        else void navigate(destino, { replace: true })
      },
      (error_: unknown) => {
        cerrarExito()
        setError(mensajeDeError(error_))
        setEnviando(false)
      },
    )
  }, [borrador, catalogo.categorias, ciudad, enviando, entrada, navigate, original])

  const lugarCambio = Boolean(original && lugarCambiado(original.ubicacion, borrador.ubicacion))
  const contexto = useMemo<ContextoPublicar>(
    () => ({ borrador, catalogo, cambiar, agregarFotos, quitarFoto, hacerPrincipal, base, editando, lugarCambio, enviando, progreso, error, ciudad, publicar, ia }),
    [borrador, catalogo, cambiar, agregarFotos, quitarFoto, hacerPrincipal, base, editando, lugarCambio, enviando, progreso, error, ciudad, publicar, ia],
  )

  const indice = PASOS.findIndex((p) => p.ruta === paso)
  const enPaso = indice >= 0

  return (
    <div className="contenedor publicar">
      {enPaso && (
        <>
          <header className="publicar__movil">
            <button type="button" className="oferta__atras" aria-label="Volver" onClick={() => void (indice > 0 ? navigate(base + PASOS[indice - 1].ruta) : navigate(-1))}>
              <IconArrowLeft />
            </button>
            <h1>{editando ? 'Editar publicación' : 'Publicar artículo'}</h1>
          </header>
          <div className="publicar__barras" aria-hidden>
            {PASOS.map((p, i) => (
              <span key={p.ruta} className={i <= indice ? 'activa' : ''} />
            ))}
          </div>
          <p className="publicar__paso-movil">
            Paso {indice + 1} de 3 · {PASOS[indice].nombre}
          </p>

          <nav className="detalle__migas publicar__migas" aria-label="Ruta">
            <Link to="/">Inicio</Link>
            <span aria-hidden>/</span>
            {editando && (
              <>
                <Link to="/perfil">Mi perfil</Link>
                <span aria-hidden>/</span>
              </>
            )}
            <b>{titulo}</b>
          </nav>
          <h1 className="publicar__titulo">{titulo}</h1>
          <ol className="publicar__pasos" aria-label="Progreso">
            {PASOS.map((p, i) => (
              <li key={p.ruta} className={clasePaso(i, indice)} aria-current={i === indice ? 'step' : undefined}>
                <span className="publicar__num">{i + 1}</span>
                <span className="publicar__paso-nombre">{p.nombre}</span>
              </li>
            ))}
          </ol>
        </>
      )}
      <Suspense fallback={<EsqueletoPagina />}>
        <Outlet context={contexto} />
      </Suspense>
    </div>
  )
}
