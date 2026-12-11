/**
 * Notificaciones push del navegador (Web Push): escritorio, Android y iPhone con la web instalada.
 * La app de las tiendas aún no las tiene: ahí `pushDisponible()` es falso y no se ofrece nada.
 * El aviso lo pinta `public/sw.js`; el servidor solo envía a navegadores con la sesión abierta.
 */
import { Capacitor } from '@capacitor/core'
import { api } from './api'
import { apiConSesion } from './sesionApi'

export type EstadoPush = 'no-disponible' | 'apagado' | 'activo' | 'bloqueado'

export const pushDisponible = () =>
  !Capacitor.isNativePlatform() && Boolean(navigator.serviceWorker) && 'PushManager' in window && 'Notification' in window

const RUTA = '/api/v1/cuenta/push'

// Quién activó los avisos en este navegador: al volver a entrar se reactivan solos.
const clave = (usuarioId: string) => `akampar:push:${usuarioId}`

function recordado(usuarioId: string): boolean {
  try {
    return localStorage.getItem(clave(usuarioId)) === '1'
  } catch {
    return false
  }
}

function recordar(usuarioId: string, activo: boolean) {
  try {
    if (activo) localStorage.setItem(clave(usuarioId), '1')
    else localStorage.removeItem(clave(usuarioId))
  } catch {
    // Sin almacenamiento: habrá que activarlos otra vez al volver a entrar.
  }
}

const clavePublica = () => api<{ clave: string | null }>('/api/v1/push/clave').then((r) => r.clave)

/** base64url → bytes, el formato que pide `pushManager.subscribe`. */
function bytesDe(base64: string): Uint8Array<ArrayBuffer> {
  const relleno = '='.repeat((4 - (base64.length % 4)) % 4)
  const texto = atob((base64 + relleno).replaceAll('-', '+').replaceAll('_', '/'))
  return Uint8Array.from(texto, (c) => c.codePointAt(0) ?? 0)
}

function mismaClave(guardada: ArrayBuffer | null | undefined, bytes: Uint8Array): boolean {
  if (!guardada) return false
  const a = new Uint8Array(guardada)
  return a.length === bytes.length && a.every((v, i) => v === bytes[i])
}

async function suscripcionActual(): Promise<PushSubscription | null> {
  const registro = await navigator.serviceWorker.getRegistration()
  return (await registro?.pushManager.getSubscription()) ?? null
}

async function suscribir(publica: string): Promise<void> {
  const sw = navigator.serviceWorker
  // En desarrollo no se registra al arrancar: se hace aquí, cuando alguien pide los avisos.
  if (!(await sw.getRegistration())) await sw.register('/sw.js')
  const { pushManager } = await sw.ready
  const bytes = bytesDe(publica)
  let suscripcion = await pushManager.getSubscription()
  if (suscripcion && !mismaClave(suscripcion.options.applicationServerKey, bytes)) {
    await suscripcion.unsubscribe() // el servidor cambió de claves: la anterior ya no sirve
    suscripcion = null
  }
  suscripcion ??= await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes })
  const { endpoint, keys } = suscripcion.toJSON()
  await apiConSesion<void>(RUTA, { method: 'PUT', body: JSON.stringify({ endpoint, keys }) })
}

export async function estadoPush(usuarioId: string): Promise<EstadoPush> {
  if (!pushDisponible() || !(await clavePublica())) return 'no-disponible'
  if (Notification.permission === 'denied') return 'bloqueado'
  return Notification.permission === 'granted' && recordado(usuarioId) ? 'activo' : 'apagado'
}

/** Solo desde un toque de la persona: los navegadores no dejan pedir el permiso de otra forma. */
export async function activarPush(usuarioId: string): Promise<EstadoPush> {
  // Lo primero es el permiso, mientras el toque sigue «fresco» (Safari lo exige).
  const permiso = await Notification.requestPermission()
  if (permiso !== 'granted') return permiso === 'denied' ? 'bloqueado' : 'apagado'
  const publica = await clavePublica()
  if (!publica) return 'no-disponible'
  await suscribir(publica)
  recordar(usuarioId, true)
  return 'activo'
}

/** Al abrir la sesión: si ya los había activado aquí, el navegador queda asociado a esta sesión. */
export async function sincronizarPush(usuarioId: string): Promise<void> {
  if (!pushDisponible() || Notification.permission !== 'granted' || !recordado(usuarioId)) return
  const publica = await clavePublica()
  if (publica) await suscribir(publica)
}

export async function desactivarPush(usuarioId: string): Promise<EstadoPush> {
  const suscripcion = await suscripcionActual()
  if (suscripcion) {
    await suscripcion.unsubscribe()
    // Aquí ya no llega nada; si este aviso falla, el servidor la borra al primer envío rechazado.
    await apiConSesion<void>(RUTA, { method: 'DELETE', body: JSON.stringify({ endpoint: suscripcion.endpoint }) }).catch(() => {})
  }
  recordar(usuarioId, false)
  return 'apagado'
}

/** Al cerrar sesión: este navegador deja de recibir, aunque no haya conexión para avisar al servidor. */
export async function soltarPush(): Promise<void> {
  if (!pushDisponible()) return
  await (await suscripcionActual())?.unsubscribe()
}

/**
 * Por qué no se pudo. `AbortError` es el navegador sin poder registrarse en su propio servicio de
 * avisos (Brave lo trae apagado; en incógnito no existe): reintentar no sirve.
 */
export function motivoDeFalloPush(error: unknown): string {
  if ((error as { name?: string } | null)?.name === 'AbortError') {
    return 'Tu navegador no pudo conectarse con su servicio de notificaciones. Prueba fuera del modo incógnito; en Brave, activa «Usar los servicios de Google para mensajes push».'
  }
  return 'No pudimos cambiar las notificaciones. Revisa tu conexión e inténtalo de nuevo.'
}
