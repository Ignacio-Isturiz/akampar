import { api, ApiError } from './api'
import { borrarTokenRenovacion, esApp, guardarTokenRenovacion, leerTokenRenovacion } from './almacenSeguro'
import type { Usuario } from './auth'
import { avisarSiSuspendida } from './suspension'

/**
 * Tokens de la sesión. El de acceso (15 min) vive solo en memoria; el de renovación va en
 * cookie HttpOnly (web) o en el almacenamiento seguro del sistema (app).
 */
/** El usuario como lo devuelve el API: los datos que faltan llegan como null. */
export type UsuarioApi = Omit<Usuario, 'telefono' | 'ciudad' | 'foto'> & {
  telefono: string | null
  ciudad: string | null
  foto?: string | null
}

export type RespuestaSesion = {
  usuario: UsuarioApi
  token: string
  tokenRenovacion: string | null
}

export const aUsuario = ({ telefono, ciudad, foto, ...resto }: UsuarioApi): Usuario => ({
  ...resto,
  telefono: telefono ?? undefined,
  ciudad: ciudad ?? undefined,
  foto: foto ?? undefined,
})

const PAUSA_CONCURRENCIA = 800

let acceso: string | null = null
let renovando: Promise<Usuario | null> | null = null
// Cambia al cerrar sesión: una renovación que llegue tarde ya no cuenta.
let generacion = 0
const alExpirar = new Set<() => void>()

export const tipoCliente = () => (esApp() ? 'app' : 'web')

/** Avisa cuando el servidor da la sesión por terminada. Devuelve cómo dejar de escuchar. */
export function escucharExpiracion(aviso: () => void): () => void {
  alExpirar.add(aviso)
  return () => {
    alExpirar.delete(aviso)
  }
}

export async function aplicarSesion({ usuario, token, tokenRenovacion }: RespuestaSesion): Promise<Usuario> {
  acceso = token
  if (tokenRenovacion) await guardarTokenRenovacion(tokenRenovacion)
  return aUsuario(usuario)
}

export async function olvidarTokens(): Promise<void> {
  generacion += 1
  acceso = null
  if (esApp()) await borrarTokenRenovacion()
}

/** Cuerpo y cabeceras para renovar o cerrar; null si la app no tiene ningún token guardado. */
async function peticionConRenovacion(): Promise<RequestInit | null> {
  if (!esApp()) return { method: 'POST', body: '{}', headers: { 'X-Akampar-Cliente': 'web' } }
  const tokenRenovacion = await leerTokenRenovacion()
  return tokenRenovacion ? { method: 'POST', body: JSON.stringify({ tokenRenovacion }) } : null
}

async function darPorTerminada(): Promise<null> {
  await olvidarTokens()
  alExpirar.forEach((aviso) => aviso())
  return null
}

async function pedirRenovacion(reintentar: boolean): Promise<Usuario | null> {
  const inicio = generacion
  const peticion = await peticionConRenovacion()
  if (!peticion) return darPorTerminada()
  try {
    const respuesta = await api<RespuestaSesion>('/api/v1/auth/renovar', peticion)
    return inicio === generacion ? await aplicarSesion(respuesta) : null
  } catch (e) {
    if (inicio !== generacion) return null
    if (!(e instanceof ApiError)) throw e
    // 409: otra pestaña está renovando; el token nuevo llega en un instante.
    if (e.status === 409 && reintentar) {
      await new Promise((r) => setTimeout(r, PAUSA_CONCURRENCIA))
      return pedirRenovacion(false)
    }
    // 423: la cuenta se suspendió mientras tenía la sesión; se avisa el motivo y se cierra.
    if (e.status !== 401 && !avisarSiSuspendida(e)) throw e
    return darPorTerminada()
  }
}

/** Devuelve el usuario si la sesión sigue viva, o null si terminó. Lanza si no hay conexión. */
export function renovarSesion(): Promise<Usuario | null> {
  renovando ??= pedirRenovacion(true).finally(() => {
    renovando = null
  })
  return renovando
}

const sesionTerminada = () => new ApiError(401, 'Tu sesión terminó. Inicia sesión de nuevo.', null)

/** Como `api()`, con la sesión del usuario; renueva el token de acceso si hace falta. */
export async function apiConSesion<T>(path: string, init: RequestInit = {}, reintentar = true): Promise<T> {
  if (!acceso && !(await renovarSesion())) throw sesionTerminada()
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${acceso}`)
  try {
    return await api<T>(path, { ...init, headers })
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401 || !reintentar) throw e
    acceso = null
    return apiConSesion<T>(path, init, false)
  }
}

export async function cerrarSesion(): Promise<void> {
  const peticion = await peticionConRenovacion()
  await olvidarTokens()
  if (peticion) await api('/api/v1/auth/salir', peticion)
}

/**
 * Pregunta al servidor si la sesión sigue viva. Si terminó (cuenta eliminada o suspendida),
 * `apiConSesion` avisa a quien escuche la expiración. Sin conexión no pasa nada.
 */
export async function comprobarSesion(): Promise<Usuario | null> {
  try {
    // Devuelve el perfil al día: la foto o el nombre pudieron cambiar en otro dispositivo.
    return aUsuario(await apiConSesion<UsuarioApi>('/api/v1/cuenta', { signal: AbortSignal.timeout(15_000) }))
  } catch {
    // Un corte de red no cierra la sesión.
    return null
  }
}
