import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from './api'
import * as revision from './revision'

let conSesion: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  conSesion = vi.spyOn(api, 'conSesion').mockResolvedValue(undefined)
})
const ultima = () => {
  const [ruta, init] = conSesion.mock.lastCall as [string, RequestInit?]
  return { ruta, method: init?.method ?? 'GET', cuerpo: init?.body ? JSON.parse(String(init.body)) : undefined }
}

describe('revisión de publicaciones', () => {
  it('pide la cola por páginas', async () => {
    await revision.listarPendientes(2)
    expect(ultima().ruta).toBe('/revision?pagina=2')
  })

  it('pide la publicación completa para mirarla', async () => {
    await revision.verPublicacion('a/b')
    expect(ultima().ruta).toBe('/publicaciones/a%2Fb/vista')
  })

  it('aprueba la versión que se vio', async () => {
    await revision.aprobar({ id: 'a/b', version: 'v1' })
    expect(ultima()).toEqual({ ruta: '/publicaciones/a%2Fb/aprobacion', method: 'POST', cuerpo: { version: 'v1' } })
  })

  it('rechaza con el motivo recortado', async () => {
    await revision.rechazar({ id: 'p', version: 'v2' }, '  Fotos ajenas ')
    expect(ultima()).toEqual({
      ruta: '/publicaciones/p/rechazo',
      method: 'POST',
      cuerpo: { version: 'v2', motivo: 'Fotos ajenas' },
    })
  })
})
