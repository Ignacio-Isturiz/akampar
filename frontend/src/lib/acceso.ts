import { destinoSeguro } from './validacion'

/**
 * Pantallas que solo ve quien inició sesión: lo personal (chat, favoritos, avisos, operaciones,
 * cuenta) y las acciones (publicar, editar, ofertar). Inicio, buscar, categorías y el detalle de una
 * publicación son públicos: Apple exige dejar ver el contenido sin registrarse (5.1.1).
 */
export const RUTAS_PRIVADAS = [
  '/chat',
  '/favoritos',
  '/notificaciones',
  '/publicar',
  '/perfil/operaciones',
  '/perfil/editar',
  '/perfil/contrasena',
  '/perfil/eliminar-cuenta',
] as const

const OFERTA = /^\/publicacion\/[^/]+\/oferta\/?$/
const EDITAR_PUBLICACION = /^\/publicacion\/[^/]+\/editar(\/|$)/

/** Editar una publicación propia: `/publicacion/<id>/editar` y sus pasos. */
export function esEdicion(ruta: string): boolean {
  return EDITAR_PUBLICACION.test(ruta)
}

export function esPrivada(ruta: string): boolean {
  return OFERTA.test(ruta) || esEdicion(ruta) || RUTAS_PRIVADAS.some((p) => ruta === p || ruta.startsWith(`${p}/`))
}

/** Acciones de compra y venta: piden tener el celular guardado (Google y Apple no lo entregan). */
export function pideCelular(ruta: string): boolean {
  return OFERTA.test(ruta) || esEdicion(ruta) || ['/publicar', '/chat'].some((p) => ruta === p || ruta.startsWith(`${p}/`))
}

/** Completar el perfil y, al guardar, volver adonde iba. */
export function rutaCompletarPerfil(ruta: string, busqueda = ''): string {
  return `/perfil/editar?volver=${encodeURIComponent(destinoSeguro(ruta + busqueda))}`
}

/** A dónde mandar a quien llega sin sesión: ingresar y, al terminar, volver adonde iba. */
export function rutaIngreso(ruta: string, busqueda = ''): string {
  return `/ingresar?volver=${encodeURIComponent(destinoSeguro(ruta + busqueda))}`
}
