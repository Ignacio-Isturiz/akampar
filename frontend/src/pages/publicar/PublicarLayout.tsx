import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router'
import { EsqueletoPagina } from '../../components/Esqueletos'
import { IconArrowLeft } from '../../components/Icons'
import { useCatalogo } from '../../hooks/useCatalogo'
import { useDocumentTitle } from '../../hooks/useDocumentTitle'
import { destinoSeguro } from '../../lib/validacion'
import { useSesion } from '../../lib/sesion'

export const MAX_FOTOS = 10

export type Foto = { id: string; url: string; archivo: File }
export type Entrega = 'persona' | 'envio' | 'ambas'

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
  entrega: Entrega
}

export type ContextoPublicar = {
  borrador: Borrador
  catalogo: ReturnType<typeof useCatalogo>
  cambiar: (parcial: Partial<Borrador>) => void
  agregarFotos: (archivos: File[]) => void
  quitarFoto: (id: string) => void
  hacerPrincipal: (id: string) => void
  publicado: boolean
  publicar: () => void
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
  entrega: 'ambas',
}

const PASOS = [
  { ruta: '/publicar', nombre: 'Fotos' },
  { ruta: '/publicar/informacion', nombre: 'Información' },
  { ruta: '/publicar/precio', nombre: 'Precio y entrega' },
] as const

const TITULOS: Record<string, string> = {
  '/publicar': 'Vender un artículo',
  '/publicar/informacion': 'Vender un artículo',
  '/publicar/precio': 'Vender un artículo',
  '/publicar/vista-previa': 'Vista previa',
}

/** Estado del borrador compartido por los pasos: fotos, información, precio y entrega. */
export function PublicarLayout() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const { usuario } = useSesion()
  const catalogo = useCatalogo()
  const [borrador, setBorrador] = useState<Borrador>(INICIAL)
  const [publicado, setPublicado] = useState(false)
  const urls = useRef(new Set<string>())
  useDocumentTitle(`${TITULOS[pathname] ?? 'Vender'} · Akampar`)

  // Libera las vistas previas de las fotos al salir del flujo.
  useEffect(() => {
    const guardadas = urls.current
    return () => guardadas.forEach((u) => URL.revokeObjectURL(u))
  }, [])

  const cambiar = useCallback((parcial: Partial<Borrador>) => setBorrador((b) => ({ ...b, ...parcial })), [])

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
    // TODO(backend): enviar el borrador al API con api() (multipart) cuando exista el endpoint.
    setPublicado(true)
    void navigate('/publicar/publicado', { replace: true })
  }, [navigate])

  const contexto = useMemo<ContextoPublicar>(
    () => ({ borrador, catalogo, cambiar, agregarFotos, quitarFoto, hacerPrincipal, publicado, publicar }),
    [borrador, catalogo, cambiar, agregarFotos, quitarFoto, hacerPrincipal, publicado, publicar],
  )

  if (!usuario) return <Navigate to={`/ingresar?volver=${encodeURIComponent(destinoSeguro('/publicar'))}`} replace />

  const indice = PASOS.findIndex((p) => p.ruta === pathname)
  const enPaso = indice >= 0

  return (
    <div className="contenedor publicar">
      {enPaso && (
        <>
          <header className="publicar__movil">
            <button type="button" className="oferta__atras" aria-label="Volver" onClick={() => void (indice > 0 ? navigate(PASOS[indice - 1].ruta) : navigate(-1))}>
              <IconArrowLeft />
            </button>
            <h1>Publicar artículo</h1>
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
            <b>Vender un artículo</b>
          </nav>
          <h1 className="publicar__titulo">Vender un artículo</h1>
          <ol className="publicar__pasos" aria-label="Progreso">
            {PASOS.map((p, i) => (
              <li key={p.ruta} className={i === indice ? 'actual' : i < indice ? 'hecho' : ''} aria-current={i === indice ? 'step' : undefined}>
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
