/** Perfil propio: datos que se pueden cambiar y foto de perfil (pública, junto a las publicaciones). */
import { ApiError } from './api'
import { mensajeDeError, type Usuario } from './auth'
import { ErrorFoto, fotoDePerfil } from './fotos'
import { aUsuario, apiConSesion, type UsuarioApi } from './sesionApi'
import { subirConFirma } from './subida'

export type DatosPerfil = {
  nombre: string
  /** Id de la ciudad de la lista o el nombre propio que escribió la persona; `null` si no pone ninguna. */
  ciudad: string | null
  /** Solo dígitos; vacío para no guardar ninguno. */
  telefono: string
}

const CUENTA = '/api/v1/cuenta'

export async function editarPerfil({ nombre, ciudad, telefono }: DatosPerfil): Promise<Usuario> {
  const cuerpo = { nombre: nombre.trim(), ciudad, telefono }
  return aUsuario(await apiConSesion<UsuarioApi>(CUENTA, { method: 'PATCH', body: JSON.stringify(cuerpo) }))
}

/** El celular es obligatorio: lo piden las cuentas que llegaron sin él (Google, Apple). */
export async function guardarCelular(telefono: string): Promise<Usuario> {
  return aUsuario(await apiConSesion<UsuarioApi>(`${CUENTA}/celular`, { method: 'PUT', body: JSON.stringify({ telefono }) }))
}

/** Recorta la foto en cuadrado, la sube y la deja como foto de perfil. La anterior se borra en el servidor. */
export async function cambiarFotoPerfil(archivo: File): Promise<Usuario> {
  const clave = await subirConFirma(`${CUENTA}/foto/firma`, await fotoDePerfil(archivo))
  return aUsuario(await apiConSesion<UsuarioApi>(`${CUENTA}/foto`, { method: 'PUT', body: JSON.stringify({ clave }) }))
}

export async function quitarFotoPerfil(): Promise<Usuario> {
  return aUsuario(await apiConSesion<UsuarioApi>(`${CUENTA}/foto`, { method: 'DELETE' }))
}

/** «Ana María Pérez» → «AM»: lo que se ve en el círculo cuando no hay foto. */
export function iniciales(nombre: string): string {
  return nombre
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join('')
}

export function mensajeDeFoto(error: unknown): string {
  if (error instanceof ErrorFoto) return error.message
  if (error instanceof ApiError && error.status === 503) return 'Las fotos no están disponibles por ahora. Inténtalo más tarde.'
  return mensajeDeError(error)
}
