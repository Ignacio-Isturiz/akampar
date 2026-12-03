import { describe, expect, it, vi } from 'vitest'
import { api, ApiError, apiUrl } from './api'

const responder = (cuerpo: string, init: ResponseInit = {}) => {
  const fetchFalso = vi.fn<typeof fetch>().mockResolvedValue(new Response(cuerpo, init))
  vi.stubGlobal('fetch', fetchFalso)
  return fetchFalso
}
const json = { headers: { 'Content-Type': 'application/json' } }

describe('api', () => {
  it('construye la ruta con barra inicial', () => {
    expect(apiUrl('/api/health')).toBe('/api/health')
    expect(apiUrl('api/health')).toBe('/api/health')
  })

  it('devuelve el JSON y añade Content-Type cuando hay cuerpo', async () => {
    const fetchFalso = responder('{"status":"ok"}', json)

    await expect(api('/api/health', { method: 'POST', body: '{}' })).resolves.toEqual({ status: 'ok' })
    expect(new Headers(fetchFalso.mock.calls[0][1]?.headers).get('Content-Type')).toBe('application/json')
  })

  it('no fuerza Content-Type con FormData y devuelve texto plano', async () => {
    const fetchFalso = responder('hola')

    await expect(api('/api/x', { method: 'POST', body: new FormData() })).resolves.toBe('hola')
    expect(new Headers(fetchFalso.mock.calls[0][1]?.headers).has('Content-Type')).toBe(false)
  })

  it('lanza ApiError con el detalle del backend', async () => {
    responder('{"detail":"No autorizado"}', { ...json, status: 401 })

    await expect(api('/api/x')).rejects.toMatchObject({ status: 401, message: 'No autorizado' })
  })

  it('usa el texto de estado si no hay detalle', async () => {
    responder('fallo', { status: 500, statusText: 'Error del servidor' })

    const error = await api('/api/x').catch((e: unknown) => e)
    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ message: 'Error del servidor', body: 'fallo' })
  })
})
