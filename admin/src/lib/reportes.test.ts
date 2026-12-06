import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as api from './api'
import * as reportes from './reportes'

let conSesion: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  conSesion = vi.spyOn(api, 'conSesion').mockResolvedValue(undefined)
})
const ultima = () => {
  const [ruta, init] = conSesion.mock.lastCall as [string, RequestInit?]
  return { ruta, method: init?.method ?? 'GET', cuerpo: init?.body ? JSON.parse(String(init.body)) : undefined }
}

describe('reportes', () => {
  it('lista por estado', async () => {
    await reportes.listarReportes('resueltos', 2)
    expect(ultima().ruta).toBe('/reportes?estado=resueltos&pagina=2')
  })
  it('resuelve con o sin motivo', async () => {
    await reportes.resolverReporte('a/b', 'ocultar')
    expect(ultima()).toEqual({ ruta: '/reportes/a%2Fb/resolucion', method: 'POST', cuerpo: { accion: 'ocultar' } })
    await reportes.resolverReporte('r', 'suspender', 'Estafa')
    expect(ultima().cuerpo).toEqual({ accion: 'suspender', motivo: 'Estafa' })
  })
})
