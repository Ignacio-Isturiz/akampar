/**
 * Cliente del API del panel. El token de acceso vive solo en memoria; la sesión se mantiene
 * con una cookie HttpOnly que el código de la página no puede leer.
 */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export type Administrador = { id: string; nombre: string; correo: string }
type RespuestaSesion = { usuario: Administrador; token: string }

const BASE = '/api/v1/admin'
const CABECERA_WEB = { 'X-Akampar-Cliente': 'web' }

let acceso: string | null = null
let renovando: Promise<Administrador | null> | null = null
const alExpirar = new Set<() => void>()

export function escucharExpiracion(aviso: () => void): () => void {
  alExpirar.add(aviso)
  return () => {
    alExpirar.delete(aviso)
  }
}

async function pedir<T>(ruta: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body !== undefined) headers.set('Content-Type', 'application/json')
  const respuesta = await fetch(`${BASE}${ruta}`, { ...init, headers })
  const esJson = respuesta.status !== 204 && respuesta.headers.get('Content-Type')?.includes('application/json')
  const cuerpo: unknown = esJson ? await respuesta.json() : undefined
  if (respuesta.ok) return cuerpo as T
  const detalle = typeof cuerpo === 'object' && cuerpo !== null && 'detail' in cuerpo ? String(cuerpo.detail) : null
  throw new ApiError(respuesta.status, detalle ?? 'No pudimos completar la acción. Inténtalo de nuevo.')
}

function aplicar({ usuario, token }: RespuestaSesion): Administrador {
  acceso = token
  return usuario
}

export async function iniciarIngreso(correo: string, contrasena: string): Promise<string> {
  const cuerpo = JSON.stringify({ correo, contrasena })
  return (await pedir<{ desafioId: string }>('/auth/login', { method: 'POST', body: cuerpo })).desafioId
}

export async function verificarCodigo(desafioId: string, codigo: string): Promise<Administrador> {
  const cuerpo = JSON.stringify({ desafioId, codigo })
  return aplicar(await pedir<RespuestaSesion>('/auth/verificar', { method: 'POST', body: cuerpo }))
}

async function pedirRenovacion(reintentar: boolean): Promise<Administrador | null> {
  try {
    return aplicar(await pedir<RespuestaSesion>('/auth/renovar', { method: 'POST', headers: CABECERA_WEB }))
  } catch (e) {
    if (!(e instanceof ApiError)) throw e
    // 409: otra pestaña está renovando; la cookie nueva llega en un instante.
    if (e.status === 409 && reintentar) {
      await new Promise((r) => setTimeout(r, 800))
      return pedirRenovacion(false)
    }
    if (e.status !== 401 && e.status !== 403) throw e
    acceso = null
    return null
  }
}

/** El administrador si la sesión sigue viva, o null. Las llamadas simultáneas comparten respuesta. */
export function renovar(): Promise<Administrador | null> {
  renovando ??= pedirRenovacion(true).finally(() => {
    renovando = null
  })
  return renovando
}

export async function salir(): Promise<void> {
  acceso = null
  await pedir('/auth/salir', { method: 'POST', headers: CABECERA_WEB })
}

function expirar(): never {
  acceso = null
  alExpirar.forEach((aviso) => aviso())
  throw new ApiError(401, 'Tu sesión terminó. Inicia sesión de nuevo.')
}

/** Llamada autenticada: renueva el token una vez si venció. */
export async function conSesion<T>(ruta: string, init: RequestInit = {}, reintentar = true): Promise<T> {
  if (!acceso && !(await renovar())) expirar()
  const headers = new Headers(init.headers)
  headers.set('Authorization', `Bearer ${acceso}`)
  try {
    return await pedir<T>(ruta, { ...init, headers })
  } catch (e) {
    if (!(e instanceof ApiError) || e.status !== 401) throw e
    if (!reintentar) expirar()
    acceso = null
    return conSesion<T>(ruta, init, false)
  }
}

export const mensajeDe = (e: unknown) =>
  e instanceof ApiError ? e.message : 'No hay conexión con el servidor. Revisa tu internet.'
