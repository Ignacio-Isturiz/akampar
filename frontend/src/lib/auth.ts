import { ApiError } from './api'

/**
 * Servicio de cuentas — HOY SIMULADO (no hay backend de autenticación todavía).
 *
 * Las vistas solo hablan con estas funciones. Cuando exista el backend, cada una pasa a
 * llamar a `api('/api/auth/...')` (ver el comentario «Backend:» de cada función) sin tocar
 * las pantallas. Los errores ya se lanzan como `ApiError`, igual que lo hará `api()`.
 *
 * Casos de prueba de la simulación:
 * - Código de verificación / recuperación válido: `123456`.
 * - `error@akampar.com` → credenciales incorrectas.
 * - `sinverificar@akampar.com` → cuenta con el correo sin confirmar.
 * - `existe@akampar.com` → al registrarse, el correo ya está en uso.
 * - Contraseña actual `incorrecta` → falla el cambio de contraseña.
 */

export type Proveedor = 'correo' | 'google' | 'apple'

export type Usuario = {
  id: string
  nombre: string
  correo: string
  telefono?: string
  ciudad?: string
  proveedor: Proveedor
}

export type DatosRegistro = {
  nombre: string
  correo: string
  telefono: string
  ciudad: string
  contrasena: string
  /** Fecha ISO en que aceptó términos, privacidad y tratamiento de datos (Ley 1581). */
  aceptaTerminos: string
}

export const CODIGO_SIMULADO = '123456'
export const ES_SIMULADO = true

/** Código de error que el backend devolverá en `body.codigo`. */
export const CORREO_NO_VERIFICADO = 'correo_no_verificado'

// randomUUID solo existe en contextos seguros (HTTPS o localhost); al probar por IP en HTTP no.
const nuevoId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`
const esperar = (ms = 700) => new Promise((r) => setTimeout(r, ms))
const normalizar = (correo: string) => correo.trim().toLowerCase()
const fallo = (status: number, mensaje: string, codigo?: string) => new ApiError(status, mensaje, { detail: mensaje, codigo })
const nombreDesdeCorreo = (correo: string) => {
  const base = correo.split('@')[0].replace(/[._-]+/g, ' ')
  return base.charAt(0).toUpperCase() + base.slice(1)
}

// Registros esperando confirmar el correo (solo en memoria mientras se simula).
const pendientes = new Map<string, Usuario>()

/** Backend: POST /api/auth/login { correo, contrasena } → { usuario, token } */
export async function iniciarSesion(correo: string, _contrasena: string): Promise<Usuario> {
  await esperar()
  const c = normalizar(correo)
  if (c === 'error@akampar.com') throw fallo(401, 'Correo o contraseña incorrectos.')
  if (c === 'sinverificar@akampar.com') {
    throw fallo(403, 'Confirma tu correo para continuar.', CORREO_NO_VERIFICADO)
  }
  return pendientes.get(c) ?? { id: nuevoId(), nombre: nombreDesdeCorreo(c), correo: c, proveedor: 'correo' }
}

/**
 * Backend: Google Identity Services / Sign in with Apple (web) o el plugin nativo de cada
 * uno en Capacitor → POST /api/auth/{proveedor} { id_token } → { usuario, token }.
 * Apple solo entrega el nombre la primera vez y puede ocultar el correo (relay).
 */
export async function entrarConProveedor(proveedor: Exclude<Proveedor, 'correo'>): Promise<Usuario> {
  await esperar(900)
  return {
    id: nuevoId(),
    nombre: proveedor === 'google' ? 'Juan Pérez' : 'Usuario de Apple',
    correo: proveedor === 'google' ? 'juan@gmail.com' : 'oculto@privaterelay.appleid.com',
    proveedor,
  }
}

/** Backend: POST /api/auth/registro DatosRegistro → 201 (envía el código al correo) */
export async function registrar(datos: DatosRegistro): Promise<void> {
  await esperar()
  const correo = normalizar(datos.correo)
  if (correo === 'existe@akampar.com') throw fallo(409, 'Ya existe una cuenta con este correo. Inicia sesión o recupera tu contraseña.')
  pendientes.set(correo, {
    id: nuevoId(),
    nombre: datos.nombre.trim(),
    correo,
    telefono: datos.telefono,
    ciudad: datos.ciudad,
    proveedor: 'correo',
  })
}

/** Backend: POST /api/auth/verificar-correo { correo, codigo } → { usuario, token } */
export async function verificarCorreo(correo: string, codigo: string): Promise<Usuario> {
  await esperar()
  if (codigo !== CODIGO_SIMULADO) throw fallo(400, 'El código no es correcto o ya venció. Revisa el correo o pide uno nuevo.')
  const c = normalizar(correo)
  return pendientes.get(c) ?? { id: nuevoId(), nombre: nombreDesdeCorreo(c), correo: c, proveedor: 'correo' }
}

/** Backend: POST /api/auth/reenviar-codigo { correo, motivo } (con límite de envíos) */
export async function reenviarCodigo(_correo: string, _motivo: 'verificacion' | 'recuperacion'): Promise<void> {
  await esperar(500)
}

/**
 * Backend: POST /api/auth/recuperar { correo } → 202 siempre, exista o no la cuenta,
 * para no revelar qué correos están registrados.
 */
export async function solicitarRecuperacion(_correo: string): Promise<void> {
  await esperar()
}

/** Backend: POST /api/auth/recuperar/verificar { correo, codigo } → { token } (de un solo uso, corta duración) */
export async function verificarCodigoRecuperacion(_correo: string, codigo: string): Promise<string> {
  await esperar()
  if (codigo !== CODIGO_SIMULADO) throw fallo(400, 'El código no es correcto o ya venció. Pide uno nuevo si lo necesitas.')
  return nuevoId()
}

/** Backend: POST /api/auth/recuperar/nueva { token, contrasena } (cierra las demás sesiones) */
export async function restablecerContrasena(_token: string, _contrasena: string): Promise<void> {
  await esperar()
}

/** Backend: POST /api/cuenta/contrasena { actual, nueva } (requiere sesión) */
export async function cambiarContrasena(actual: string, _nueva: string): Promise<void> {
  await esperar()
  if (actual === 'incorrecta') throw fallo(400, 'La contraseña actual no es correcta.')
}

/**
 * Backend: DELETE /api/cuenta { contrasena? } (requiere sesión). Borra perfil, publicaciones,
 * fotos, mensajes, favoritos y reseñas; conserva solo lo que exige la ley (ver privacidad).
 */
export async function eliminarCuenta(contrasena?: string): Promise<void> {
  await esperar(900)
  if (contrasena === 'incorrecta') throw fallo(400, 'La contraseña no es correcta.')
}

/** Mensaje legible para cualquier error de las funciones de arriba. */
export function mensajeDeError(error: unknown): string {
  if (error instanceof ApiError) return error.message
  if (error instanceof TypeError) return 'No pudimos conectarnos. Revisa tu conexión e inténtalo de nuevo.'
  return 'Algo salió mal. Inténtalo de nuevo en un momento.'
}

export function codigoDeError(error: unknown): string | undefined {
  if (!(error instanceof ApiError)) return undefined
  const body = error.body
  return typeof body === 'object' && body !== null && 'codigo' in body && typeof body.codigo === 'string' ? body.codigo : undefined
}
