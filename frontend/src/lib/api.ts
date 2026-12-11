/**
 * Cliente único para hablar con el backend.
 *
 * Toda llamada al API pasa por aquí para que funcione igual en web y en móvil:
 * - Web (dev y prod): VITE_API_URL vacío → rutas relativas `/api/...`, que
 *   resuelve el proxy de Vite (dev) o nginx (prod).
 * - Móvil (Capacitor): la app corre en `https://localhost` dentro del teléfono,
 *   así que necesita la URL absoluta del backend. Se define en `.env.mobile`
 *   (o `.env.mobile.local` para tu IP) y se usa con `npm run build:mobile`.
 */

import { sinBarraFinal } from './url'

const API_URL = sinBarraFinal(import.meta.env.VITE_API_URL ?? '')

export class ApiError extends Error {
  readonly status: number
  readonly body: unknown

  constructor(status: number, message: string, body: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

/** Construye la URL final. `path` debe empezar por `/api/`. */
export function apiUrl(path: string): string {
  const ruta = path.startsWith('/') ? path : `/${path}`
  return `${API_URL}${ruta}`
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  const response = await fetch(apiUrl(path), { ...init, headers })
  const isJson = response.headers.get('Content-Type')?.includes('application/json') ?? false
  // Un 204 no trae cuerpo, aunque anuncie JSON.
  const leer = () => (isJson ? response.json() : response.text())
  const body: unknown = response.status === 204 ? undefined : await leer()

  if (!response.ok) {
    const detail =
      typeof body === 'object' && body !== null && 'detail' in body ? String(body.detail) : response.statusText
    throw new ApiError(response.status, detail, body)
  }
  return body as T
}
