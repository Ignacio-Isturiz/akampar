/** Publicaciones reales: lectura pública, publicar con fotos, gestión de las propias y reportes. */
import { api, ApiError } from './api'
import { apiConSesion } from './sesionApi'
import { comprimirFoto, ErrorFoto } from './fotos'
import type { UbicacionExacta, Zona } from './ubicacion'
import { cabeceraDeZona, type Radio } from './zona'
import { subirConFirma } from './subida'
import type { Reputacion } from './resenas'

export type Situacion = 'revision' | 'activa' | 'pausada' | 'vendida' | 'oculta' | 'rechazada'
export type Orden = 'relevantes' | 'recientes' | 'cercanos' | 'menor' | 'mayor'

export type Tarjeta = {
  id: string
  titulo: string
  precio: number
  estado: string
  ciudad: string
  barrio?: string | null
  /** Zona aproximada donde está; nunca el punto exacto. */
  zona?: Zona | null
  foto: string | null
  /** Producto recortado de la foto principal (WebP transparente), si se pudo; se pinta sobre una banda de color. */
  recorte: string | null
  tono: 'verde' | 'naranja'
  negociable: boolean
  /** Tiene un acuerdo en plazo: no recibe ofertas. */
  reservada?: boolean
  creadaEn: string
}
export type Referencia = { slug: string; nombre: string }
export type Detalle = Tarjeta & {
  descripcion: string
  categoria: Referencia
  subcategoria: Referencia | null
  fotos: string[]
  ficha: [string, string][]
  vendedor: { id: string; nombre: string; ciudad: string | null; foto?: string | null; reputacion?: Reputacion | null }
}
export type Mia = Tarjeta & {
  situacion: Situacion
  precioMinimo: number
  /** Solo si el equipo la ocultó o la rechazó: por qué. */
  motivoOcultacion?: string | null
}
/** Lo que cualquiera ve de un vendedor: sin correo ni teléfono. */
export type PerfilPublico = {
  id: string
  nombre: string
  ciudad: string | null
  foto: string | null
  /** Fecha ISO en que creó la cuenta. */
  desde: string
  reputacion?: Reputacion
  publicaciones: Tarjeta[]
}
/** Una opción de filtro con cuántas publicaciones hay si se elige (contando los demás filtros puestos). */
export type OpcionFaceta = { valor: string; texto: string; cantidad: number }
export type FacetaAtributo = { clave: string; nombre: string; opciones: OpcionFaceta[] }
export type Facetas = {
  categorias: OpcionFaceta[]
  subcategorias: OpcionFaceta[]
  ciudades: OpcionFaceta[]
  colores: OpcionFaceta[]
  /** Los datos de la ficha que el panel marcó como filtro (marca, talla…), según la categoría elegida. */
  atributos: FacetaAtributo[]
}
export type Pagina = {
  items: Tarjeta[]
  total: number
  pagina: number
  porPagina: number
  /** El texto tenía un error y se buscó esto en su lugar. */
  correccion?: string | null
  facetas?: Facetas | null
}
export type ItemActividad = { id: number; accion: string; objetoId: string; titulo: string; creadaEn: string }
export type PaginaActividad = { items: ItemActividad[]; total: number; pagina: number; porPagina: number }

export type Consulta = {
  q?: string
  categoria?: string
  subcategoria?: string
  min?: number | null
  max?: number | null
  estados?: string[]
  ofertas?: boolean
  ciudad?: string
  colores?: string[]
  /** Datos de la ficha por clave: `{ marca: ['trek', 'gw'] }` (valores tal como los da la faceta). */
  atributos?: Record<string, string[]>
  ids?: string[]
  orden?: Orden
  pagina?: number
  porPagina?: number
  /** Pide también los conteos de cada filtro (pantalla Buscar). */
  facetas?: boolean
  /** Dónde busca la persona y hasta cuántos kilómetros. Viaja en una cabecera, no en la URL. */
  desde?: { lat: number; lon: number } | null
  radio?: Radio
}

type Escritor = (c: Consulta) => string | undefined
const lista = (valores?: string[]) => (valores?.length ? valores.join(',') : undefined)
const si = (activo?: boolean) => (activo ? 'true' : undefined)

/** Cada parámetro y cuándo viaja. Lo que no se eligió no se envía. */
const ESCRITORES: [string, Escritor][] = [
  ['q', (c) => c.q?.trim() || undefined],
  ['categoria', (c) => c.categoria || undefined],
  ['subcategoria', (c) => c.subcategoria || undefined],
  ['min', (c) => (c.min == null ? undefined : String(c.min))],
  ['max', (c) => (c.max == null ? undefined : String(c.max))],
  ['estados', (c) => lista(c.estados)],
  ['ofertas', (c) => si(c.ofertas)],
  ['ciudad', (c) => c.ciudad || undefined],
  ['colores', (c) => lista(c.colores)],
  ['ids', (c) => lista(c.ids)],
  ['orden', (c) => (c.orden && c.orden !== 'recientes' ? c.orden : undefined)],
  ['pagina', (c) => (c.pagina && c.pagina > 1 ? String(c.pagina) : undefined)],
  ['porPagina', (c) => (c.porPagina ? String(c.porPagina) : undefined)],
  ['facetas', (c) => si(c.facetas)],
  ['radio', (c) => (c.desde && c.radio ? String(c.radio) : undefined)],
]

/** Solo viaja lo que la persona eligió: la dirección queda corta y cacheable. */
export function aParametros(c: Consulta): string {
  const p = new URLSearchParams()
  for (const [nombre, escribir] of ESCRITORES) {
    const valor = escribir(c)
    if (valor !== undefined) p.set(nombre, valor)
  }
  // «|» separa valores: uno puede llevar coma («27,5»).
  for (const [clave, valores] of Object.entries(c.atributos ?? {})) if (valores.length) p.append('atr', `${clave}:${valores.join('|')}`)
  const texto = p.toString()
  return texto ? `?${texto}` : ''
}

const conZona = (desde: Consulta['desde'], init: RequestInit = {}): RequestInit =>
  desde ? { ...init, headers: cabeceraDeZona(desde) } : init

export const listarPublicaciones = (c: Consulta = {}) => api<Pagina>(`/api/v1/publicaciones${aParametros(c)}`, conZona(c.desde))

// ----------------------------- Sugerencias -----------------------------

export type CategoriaSugerida = { categoria: string; subcategoria: string | null; ruta: string }
export type PublicacionSugerida = { id: string; titulo: string; precio: number; foto: string | null }
export type Sugerencias = {
  busquedas: string[]
  categorias: CategoriaSugerida[]
  publicaciones: PublicacionSugerida[]
  correccion?: string | null
}

/** Lo que se ofrece mientras la persona escribe. Todo sale de lo publicado de verdad. */
export const sugerir = (q: string, signal?: AbortSignal, desde?: Consulta['desde'], radio?: Radio) => {
  const p = new URLSearchParams({ q: q.trim().slice(0, 80) })
  if (desde && radio) p.set('radio', String(radio))
  return api<Sugerencias>(`/api/v1/publicaciones/sugerencias?${p}`, conZona(desde, { signal }))
}

/** Valores ya usados de un dato de texto de la ficha (la marca), para autocompletar al publicar. */
export const valoresUsados = (atributo: string, q: string, signal?: AbortSignal) =>
  api<{ valores: string[] }>(`/api/v1/publicaciones/valores?${new URLSearchParams({ atributo, q: q.trim().slice(0, 80) })}`, {
    signal,
  }).then((r) => r.valores)

export const detallePublicacion = (id: string) => api<Detalle>(`/api/v1/publicaciones/${encodeURIComponent(id)}`)

/** Favoritos: se piden juntos y salen en el orden guardado; lo vendido, oculto o borrado se omite. */
export async function listarPorIds(ids: string[]): Promise<Tarjeta[]> {
  if (!ids.length) return []
  const { items } = await listarPublicaciones({ ids: ids.slice(0, 48), porPagina: 48 })
  const porId = new Map(items.map((t) => [t.id, t]))
  return ids.flatMap((id) => porId.get(id) ?? [])
}

// ----------------------------- Publicar -----------------------------

export type DatosPublicacion = {
  titulo: string
  descripcion: string
  estado: string
  categoria: string
  subcategoria: string
  atributos: Record<string, string>
  precio: number
  aceptaOfertas: boolean
  precioMinimo: number
  /** Uno de `COLORES` (data/busqueda); vacío = sin indicar. */
  color?: string
  /** Dónde está el artículo. Obligatoria al publicar. */
  ubicacion?: UbicacionExacta | null
}

/** Fotos ya subidas, por archivo: el autorrelleno las sube antes y al publicar no se repiten. */
const subidas = new WeakMap<File, string>()

/** Comprime la foto y la sube directo al almacenamiento con la URL firmada que da el API. */
export async function subirFoto(archivo: File): Promise<string> {
  const ya = subidas.get(archivo)
  if (ya) return ya
  const clave = await subirConFirma('/api/v1/publicaciones/fotos', await comprimirFoto(archivo))
  subidas.set(archivo, clave)
  return clave
}

/** Lo que propone la IA a partir de las fotos; categoría y subcategoría ya vienen validadas contra el catálogo. */
export type Sugerencia = { titulo: string; descripcion: string; categoria: string | null; subcategoria: string | null }

/** Solo la foto principal se envía a la IA: basta para proponer la ficha y cuida la cuota del proveedor. */
export const MAX_FOTOS_IA = 1

/** Pide al servidor que proponga la ficha con las primeras fotos. Solo se llama cuando la persona toca el botón. */
export async function autorrellenar(archivos: File[]): Promise<Sugerencia> {
  const claves = await Promise.all(archivos.slice(0, MAX_FOTOS_IA).map(subirFoto))
  return apiConSesion<Sugerencia>('/api/v1/publicaciones/autorrellenar', {
    method: 'POST',
    body: JSON.stringify({ claves }),
  })
}

/** Mensaje claro cuando falla el autorrelleno: nunca bloquea, la persona puede completar a mano. */
export function mensajeDeAutorrelleno(error: unknown): string {
  if (error instanceof ErrorFoto) return error.message
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Tu sesión venció. Vuelve a ingresar para continuar.'
    // El servidor ya explica cada caso (IA ocupada, foto pesada, demasiados intentos) en español.
    return error.message
  }
  return 'No pudimos autorrellenar. Revisa tu conexión o completa los datos a mano.'
}

/** El recorte es un adorno: si falla (sin créditos, sin red, sin objeto claro) se publica con la foto original. */
async function recortarPrincipal(clave: string | undefined): Promise<string | undefined> {
  if (!clave) return undefined
  try {
    return (await apiConSesion<{ clave: string }>('/api/v1/publicaciones/recorte', { method: 'POST', body: JSON.stringify({ clave }) })).clave
  } catch {
    return undefined
  }
}

type Avance = (hechas: number, total: number) => void

/**
 * Sube de tres en tres las fotos nuevas (las que traen archivo) y devuelve todas las claves en orden.
 * Las que ya estaban subidas (edición) conservan su clave. `alAvanzar` cuenta solo las nuevas.
 */
async function claves(fotos: { archivo?: File; clave?: string }[], alAvanzar: Avance): Promise<string[]> {
  const nuevas = fotos.filter((f) => !f.clave && f.archivo)
  const subidasAhora = new Map<File, string>()
  let hechas = 0
  alAvanzar(0, nuevas.length)
  // De tres en tres: cada tanda espera a la anterior.
  const subirDesde = async (i: number): Promise<void> => {
    if (i >= nuevas.length) return
    await Promise.all(
      nuevas.slice(i, i + 3).map(async ({ archivo }) => {
        subidasAhora.set(archivo as File, await subirFoto(archivo as File))
        alAvanzar(++hechas, nuevas.length)
      }),
    )
    await subirDesde(i + 3)
  }
  await subirDesde(0)
  return fotos.map((f) => f.clave ?? subidasAhora.get(f.archivo as File) ?? '')
}

const cuerpo = (datos: DatosPublicacion, fotos: string[], recorte: string | undefined) =>
  JSON.stringify({ ...datos, subcategoria: datos.subcategoria || null, color: datos.color || null, fotos, recorte })

/** Sube las fotos (de tres en tres) y crea la publicación. `alAvanzar` informa cuántas van. */
export async function crearPublicacion(
  datos: DatosPublicacion,
  archivos: File[],
  alAvanzar: Avance = () => undefined,
): Promise<Detalle> {
  const fotos = await claves(
    archivos.map((archivo) => ({ archivo })),
    alAvanzar,
  )
  const recorte = await recortarPrincipal(fotos[0])
  return apiConSesion<Detalle>('/api/v1/publicaciones', { method: 'POST', body: cuerpo(datos, fotos, recorte) })
}

// ----------------------------- Editar -----------------------------

/** Una publicación propia lista para editar: fotos con su clave y atributos por id del catálogo. */
export type Editable = {
  id: string
  situacion: Situacion
  titulo: string
  descripcion: string
  estado: string
  categoria: string
  subcategoria: string | null
  atributos: Record<string, string>
  precio: number
  aceptaOfertas: boolean
  precioMinimo: number
  color: string | null
  ciudad: string
  /** Sin ella, hay que marcar el punto antes de guardar. */
  ubicacion?: UbicacionExacta | null
  fotos: { clave: string; url: string }[]
  recorte: string | null
}

/** El borrador del flujo de publicar a partir de una publicación guardada: cada foto conserva su clave. */
export function borradorDesde(e: Editable) {
  return {
    fotos: e.fotos.map((f) => ({ id: f.clave, url: f.url, clave: f.clave })),
    titulo: e.titulo,
    categoria: e.categoria,
    subcategoria: e.subcategoria ?? '',
    atributos: e.atributos,
    estado: e.estado,
    descripcion: e.descripcion,
    precio: e.precio,
    aceptaOfertas: e.aceptaOfertas,
    precioMinimo: e.aceptaOfertas ? e.precioMinimo : 0,
    color: e.color ?? '',
    ubicacion: e.ubicacion ?? null,
    usarEnTodas: false,
  }
}

const rutaMia = (id: string) => `/api/v1/cuenta/publicaciones/${encodeURIComponent(id)}`

export const miPublicacion = (id: string) => apiConSesion<Editable>(rutaMia(id))

/**
 * Guarda todos los cambios. Sube solo las fotos nuevas; si la principal sigue siendo la misma se conserva su
 * recorte, y si cambió se pide uno nuevo (si falla, la tarjeta usa la foto original).
 * Devuelve en qué quedó: cambiar el contenido la manda otra vez a revisión.
 */
export async function guardarPublicacion(
  original: Pick<Editable, 'id' | 'fotos' | 'recorte'>,
  datos: DatosPublicacion,
  fotos: { archivo?: File; clave?: string }[],
  alAvanzar: Avance = () => undefined,
): Promise<Situacion> {
  const nuevas = await claves(fotos, alAvanzar)
  const mismaPrincipal = nuevas[0] === original.fotos[0]?.clave
  const recorte = mismaPrincipal ? (original.recorte ?? undefined) : await recortarPrincipal(nuevas[0])
  const guardada = await apiConSesion<{ situacion: Situacion }>(rutaMia(original.id), { method: 'PUT', body: cuerpo(datos, nuevas, recorte) })
  return guardada?.situacion ?? 'revision'
}

/** Mensaje claro para la persona, sea cual sea el fallo. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ErrorFoto) return error.message
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Estás publicando muy seguido. Espera un momento e inténtalo de nuevo.'
    if (error.status === 503) return 'Las fotos no están disponibles por ahora. Inténtalo más tarde.'
    if (error.status === 401) return 'Tu sesión venció. Vuelve a ingresar para publicar.'
    return error.message
  }
  return 'No pudimos publicar. Revisa tu conexión e inténtalo de nuevo.'
}

// ------------------------- Mis publicaciones -------------------------

export const misPublicaciones = () => apiConSesion<Mia[]>('/api/v1/cuenta/publicaciones')

export const cambiarSituacion = (id: string, situacion: 'activa' | 'pausada' | 'vendida') =>
  apiConSesion<void>(rutaMia(id), {
    method: 'PATCH',
    body: JSON.stringify({ situacion }),
  })

export const eliminarPublicacion = (id: string) => apiConSesion<void>(rutaMia(id), { method: 'DELETE' })

export const miActividad = (pagina = 1) => {
  const consulta = pagina > 1 ? `?pagina=${pagina}` : ''
  return apiConSesion<PaginaActividad>(`/api/v1/cuenta/actividad${consulta}`)
}

export type MotivoReporte = 'fraude' | 'prohibido' | 'falsificado' | 'enganoso' | 'ubicacion' | 'ofensivo' | 'spam' | 'otro'

/** Opciones del flujo «Reportar», en el orden en que se muestran. Iguales a las del backend. */
export const MOTIVOS_REPORTE: { valor: MotivoReporte; texto: string }[] = [
  { valor: 'fraude', texto: 'Estafa o fraude' },
  { valor: 'prohibido', texto: 'Venta de artículos prohibidos o restringidos' },
  { valor: 'falsificado', texto: 'Artículo falsificado o réplica' },
  { valor: 'enganoso', texto: 'Fotos o descripción engañosas' },
  { valor: 'ubicacion', texto: 'La ubicación no corresponde' },
  { valor: 'ofensivo', texto: 'Contenido ofensivo, violento o sexual' },
  { valor: 'spam', texto: 'Spam o publicación repetida' },
  { valor: 'otro', texto: 'Otro motivo' },
]

export type MotivoReporteUsuario = 'acoso' | 'estafa' | 'suplantacion' | 'lugar_inseguro' | 'ofensivo' | 'spam' | 'otro'

/** Motivos para reportar a una persona. Iguales a los del backend. */
export const MOTIVOS_REPORTE_USUARIO: { valor: MotivoReporteUsuario; texto: string }[] = [
  { valor: 'acoso', texto: 'Acoso, insultos o amenazas' },
  { valor: 'estafa', texto: 'Intento de estafa' },
  { valor: 'suplantacion', texto: 'Se hace pasar por otra persona' },
  { valor: 'lugar_inseguro', texto: 'Me pidió ir a un lugar inseguro' },
  { valor: 'ofensivo', texto: 'Perfil con contenido ofensivo' },
  { valor: 'spam', texto: 'Spam o publicidad' },
  { valor: 'otro', texto: 'Otro motivo' },
]

/** Lo que escribe quien reporta: opcional y con el mismo tope que el backend. */
export const MAX_DETALLE_REPORTE = 300

const enviarReporte = (ruta: string, motivo: string, detalle?: string) =>
  apiConSesion<void>(ruta, {
    method: 'POST',
    body: JSON.stringify({ motivo, detalle: detalle?.trim() || undefined }),
  })

export const reportarPublicacion = (id: string, motivo: MotivoReporte, detalle?: string) =>
  enviarReporte(`/api/v1/publicaciones/${encodeURIComponent(id)}/reportes`, motivo, detalle)

export const reportarUsuario = (id: string, motivo: MotivoReporteUsuario, detalle?: string) =>
  enviarReporte(`/api/v1/vendedores/${encodeURIComponent(id)}/reportes`, motivo, detalle)

export const reportarResena = (id: string, motivo: MotivoReporteUsuario, detalle?: string) =>
  enviarReporte(`/api/v1/resenas/${encodeURIComponent(id)}/reportes`, motivo, detalle)

export const perfilVendedor = (id: string) => api<PerfilPublico>(`/api/v1/vendedores/${encodeURIComponent(id)}`)

export const ACCIONES: Record<string, string> = {
  publicar: 'Publicaste',
  pausar: 'Pausaste',
  reactivar: 'Reactivaste',
  marcar_vendida: 'Marcaste como vendida',
  eliminar: 'Eliminaste',
  editar: 'Editaste',
}

/** Qué contar al terminar según en qué quedó: nueva o con cambios de contenido va a revisión. */
export function exitoDe({ titulo, situacion = 'revision' }: { titulo: string; situacion?: Situacion }, editando: boolean) {
  if (situacion === 'revision') {
    return {
      encabezado: editando ? 'Cambios en revisión' : '¡Recibimos tu artículo!',
      texto: `Estamos revisando «${titulo}». Nadie la ve todavía: te avisaremos cuando se publique o si no se puede.`,
    }
  }
  return {
    encabezado: '¡Cambios guardados!',
    texto:
      situacion === 'pausada'
        ? `Guardamos los cambios de «${titulo}». Sigue en pausa: reactívala desde tu perfil cuando quieras que se vea.`
        : `Guardamos los cambios de «${titulo}». Los compradores ya ven la versión nueva.`,
  }
}

/**
 * A dónde ir tras guardar una edición: tantos pasos atrás en el historial como haga falta para quedar
 * en la pantalla de antes. Si no la hay, o era la ficha y ya no se ve, a «Mi perfil».
 */
export function volverTrasEditar(entrada: { indice?: number; desdeDetalle: boolean }, actual: number | undefined, situacion?: Situacion): number | string {
  const { indice, desdeDetalle } = entrada
  if (!indice || actual === undefined || (desdeDetalle && situacion !== 'activa')) return '/perfil'
  return indice - 1 - actual
}
