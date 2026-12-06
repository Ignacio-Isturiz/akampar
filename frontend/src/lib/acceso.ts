import { destinoSeguro } from './validacion'

/**
 * Pantallas que solo ve quien inició sesión: lo personal (chat, favoritos, avisos, operaciones,
 * cuenta) y las acciones (publicar, ofertar). Inicio, buscar, categorías y el detalle de una
 * publicación son públicos: Apple exige dejar ver el contenido sin registrarse (5.1.1).
 */
export const RUTAS_PRIVADAS = [
  '/chat',
  '/favoritos',
  '/notificaciones',
  '/publicar',
  '/perfil/operaciones',
  '/perfil/contrasena',
  '/perfil/eliminar-cuenta',
] as const

const OFERTA = /^\/publicacion\/[^/]+\/oferta\/?$/

export function esPrivada(ruta: string): boolean {
  return OFERTA.test(ruta) || RUTAS_PRIVADAS.some((p) => ruta === p || ruta.startsWith(`${p}/`))
}

/** A dónde mandar a quien llega sin sesión: ingresar y, al terminar, volver adonde iba. */
export function rutaIngreso(ruta: string, busqueda = ''): string {
  return `/ingresar?volver=${encodeURIComponent(destinoSeguro(ruta + busqueda))}`
}
