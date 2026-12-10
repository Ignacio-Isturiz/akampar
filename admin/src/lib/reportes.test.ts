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
  it('resuelve con motivo; descartar nunca lo envía', async () => {
    await reportes.resolverReporte('a/b', 'ocultar', '  Réplica ')
    expect(ultima()).toEqual({
      ruta: '/reportes/a%2Fb/resolucion',
      method: 'POST',
      cuerpo: { accion: 'ocultar', motivo: 'Réplica' },
    })
    await reportes.resolverReporte('r', 'suspender', 'Estafa')
    expect(ultima().cuerpo).toEqual({ accion: 'suspender', motivo: 'Estafa' })
    await reportes.resolverReporte('r', 'descartar', 'No aplica')
    expect(ultima().cuerpo).toEqual({ accion: 'descartar' })
    await reportes.resolverReporte('r', 'ocultar', '   ')
    expect(ultima().cuerpo).toEqual({ accion: 'ocultar' })
  })

  it('nombra lo reportado y ofrece solo las acciones que aplican', () => {
    const base = { vendedor: { id: 'v', nombre: 'Ana' } } as reportes.Reporte
    expect(reportes.objetoDe({ ...base, publicacion: { id: 'p', titulo: 'Casco', situacion: 'activa' } })).toBe('Casco')
    expect(reportes.objetoDe({ ...base, publicacion: null })).toBe('Usuario: Ana')
    expect(reportes.ACCIONES.usuario.map(([a]) => a)).toEqual(['descartar', 'suspender'])
    expect(reportes.ACCIONES.publicacion.map(([a]) => a)).toContain('ocultar')
    expect(reportes.MOTIVOS.suplantacion).toBeTruthy()
  })

  it('pide el chat de un reporte', async () => {
    await reportes.verConversacion('a/b')
    expect(ultima().ruta).toBe('/reportes/a%2Fb/conversacion')
  })
})
