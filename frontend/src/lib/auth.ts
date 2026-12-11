import { api, ApiError } from './api'
import { aplicarSesion, apiConSesion, olvidarTokens, tipoCliente, type RespuestaSesion } from './sesionApi'
import { avisarSiSuspendida } from './suspension'

/** Servicio de cuentas: las pantallas solo hablan con estas funciones. */

export type Proveedor = 'correo' | 'google' | 'apple'

export type Usuario = {
  id: string
  nombre: string
  correo: string
  telefono?: string
  ciudad?: string
  proveedor: Proveedor
  /** URL pública de la foto de perfil; sin ella se muestran las iniciales. */
  foto?: string
}

export type DatosRegistro = {
  nombre: string
  correo: string
  telefono: string
  ciudad: string | null
  contrasena: string
  /** Fecha ISO en que aceptó términos, privacidad y tratamiento de datos (Ley 1581). */
  aceptaTerminos: string
}

/**
 * Google y Apple: el backend ya verifica sus tokens, pero faltan las credenciales y el plugin
 * nativo. Hasta entonces sus botones no se muestran.
 */
export const SOCIAL_DISPONIBLE: boolean = false

/** Código de error que el backend devuelve en `body.codigo`. */
export const CORREO_NO_VERIFICADO = 'correo_no_verificado'

const enviar = <T>(path: string, datos: object) => api<T>(path, { method: 'POST', body: JSON.stringify(datos) })

async function abrirSesion(path: string, datos: object): Promise<Usuario> {
  try {
    return await aplicarSesion(await enviar<RespuestaSesion>(path, { ...datos, cliente: tipoCliente() }))
  } catch (e) {
    avisarSiSuspendida(e) // una cuenta suspendida ve el motivo en un aviso, además del error
    throw e
  }
}

export function iniciarSesion(correo: string, contrasena: string): Promise<Usuario> {
  return abrirSesion('/api/v1/auth/login', { correo: correo.trim(), contrasena })
}

export function entrarConProveedor(_proveedor: Exclude<Proveedor, 'correo'>): Promise<Usuario> {
  return Promise.reject(new ApiError(503, 'Esta forma de ingreso todavía no está disponible.', null))
}

/** Envía el código al correo y devuelve el identificador necesario para confirmarlo. */
export async function registrar(datos: DatosRegistro): Promise<string> {
  return (await enviar<{ registroId: string }>('/api/v1/auth/registro', datos)).registroId
}

export function verificarCorreo(registroId: string, codigo: string): Promise<Usuario> {
  return abrirSesion('/api/v1/auth/verificar-correo', { registroId, codigo })
}

export async function reenviarCodigoRegistro(correo: string, registroId: string): Promise<void> {
  await enviar('/api/v1/auth/reenviar-codigo', { correo, registroId })
}

/** Responde igual exista o no la cuenta. También sirve para reenviar el código. */
export async function solicitarRecuperacion(correo: string): Promise<void> {
  await enviar('/api/v1/auth/recuperar', { correo })
}

/** Devuelve el token de un solo uso para crear la contraseña nueva. */
export async function verificarCodigoRecuperacion(correo: string, codigo: string): Promise<string> {
  return (await enviar<{ token: string }>('/api/v1/auth/recuperar/verificar', { correo, codigo })).token
}

/** Cierra todas las sesiones de la cuenta. */
export async function restablecerContrasena(token: string, contrasena: string): Promise<void> {
  await enviar('/api/v1/auth/recuperar/nueva', { token, contrasena })
}

export async function cambiarContrasena(actual: string, nueva: string): Promise<void> {
  await apiConSesion('/api/v1/cuenta/contrasena', { method: 'POST', body: JSON.stringify({ actual, nueva }) })
}

/** Borra la cuenta y sus datos en el servidor. */
export async function eliminarCuenta(contrasena?: string): Promise<void> {
  await apiConSesion('/api/v1/cuenta', { method: 'DELETE', body: JSON.stringify({ contrasena }) })
  await olvidarTokens()
}

/** Mensaje legible para cualquier error de las funciones de arriba. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ApiError && error.status < 500) return error.message
  if (error instanceof ApiError && datoDeError(error, 'codigo')) return error.message
  if (error instanceof TypeError) return 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.'
  return 'Algo salió mal. Inténtalo de nuevo en un momento.'
}

/** Campo de texto del cuerpo de un error del API. */
export function datoDeError(error: unknown, campo: 'codigo' | 'registroId'): string | undefined {
  if (!(error instanceof ApiError)) return undefined
  const body = error.body
  if (typeof body !== 'object' || body === null) return undefined
  const valor = (body as Record<string, unknown>)[campo]
  return typeof valor === 'string' ? valor : undefined
}
