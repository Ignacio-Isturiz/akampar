import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as avisos from './avisos'
import * as sesion from './sesionApi'

let apiConSesion: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  apiConSesion = vi.spyOn(sesion, 'apiConSesion').mockResolvedValue({ sinLeer: 3 })
})

describe('notificaciones', () => {
  it('pide la lista y cuántas faltan por leer', async () => {
    await avisos.listarAvisos()
    expect(apiConSesion).toHaveBeenLastCalledWith('/api/v1/cuenta/notificaciones?porPagina=50')
    expect(await avisos.contarSinLeer()).toBe(3)
  })

  it('al marcarlas avisa a la campana; al dejar de escuchar, ya no', async () => {
    const oyente = vi.fn()
    const dejar = avisos.alCambiarAvisos(oyente)
    await avisos.marcarLeidas(['a'])
    expect(apiConSesion).toHaveBeenLastCalledWith('/api/v1/cuenta/notificaciones/leidas', { method: 'POST', body: '{"ids":["a"]}' })
    expect(oyente).toHaveBeenCalledTimes(1)
    dejar()
    await avisos.marcarLeidas()
    expect(oyente).toHaveBeenCalledTimes(1)
  })

  it('al eliminar una usa su ruta y avisa a la campana', async () => {
    const oyente = vi.fn()
    const dejar = avisos.alCambiarAvisos(oyente)
    await avisos.eliminarAviso('a b')
    expect(apiConSesion).toHaveBeenLastCalledWith('/api/v1/cuenta/notificaciones/a%20b', { method: 'DELETE' })
    expect(oyente).toHaveBeenCalledTimes(1)
    dejar()
  })

  it('escucha al service worker solo cuando llega un aviso', () => {
    const sw = new EventTarget()
    vi.stubGlobal('navigator', { serviceWorker: sw })
    const oyente = vi.fn()
    const dejar = avisos.alLlegarAviso(oyente)
    sw.dispatchEvent(new MessageEvent('message', { data: { tipo: 'otro' } }))
    sw.dispatchEvent(new MessageEvent('message', { data: { tipo: 'aviso' } }))
    expect(oyente).toHaveBeenCalledTimes(1)
    dejar()
    sw.dispatchEvent(new MessageEvent('message', { data: { tipo: 'aviso' } }))
    expect(oyente).toHaveBeenCalledTimes(1)
  })

  it('abre la ruta que pide una notificación tocada, nunca una de fuera', () => {
    const sw = new EventTarget()
    vi.stubGlobal('navigator', { serviceWorker: sw })
    const abrir = vi.fn()
    const dejar = avisos.alTocarAviso(abrir)
    for (const data of [{ tipo: 'abrir', ruta: '//malo.example' }, { tipo: 'abrir', ruta: 'https://malo.example' }, { tipo: 'aviso' }, null, { tipo: 'abrir', ruta: '/perfil' }]) {
      sw.dispatchEvent(new MessageEvent('message', { data }))
    }
    expect(abrir.mock.calls).toEqual([['/perfil']])
    dejar()
  })

  it('sin service worker no hay nada que escuchar', () => {
    vi.stubGlobal('navigator', {})
    expect(() => avisos.alLlegarAviso(vi.fn())()).not.toThrow()
  })

  it('agrupa por antigüedad y muestra hora, día o fecha', () => {
    const ahora = new Date('2026-12-09T15:00:00')
    expect(avisos.grupoDe('2026-12-09T09:00:00', ahora)).toBe('Hoy')
    expect(avisos.grupoDe('2026-12-05T09:00:00', ahora)).toBe('Esta semana')
    expect(avisos.grupoDe('2026-11-20T09:00:00', ahora)).toBe('Antes')
    expect(avisos.cuandoFue('2026-12-09T09:05:00', ahora)).toMatch(/9:05/)
    expect(avisos.cuandoFue('2026-12-05T09:00:00', ahora)).toMatch(/s[aá]b/i)
    expect(avisos.cuandoFue('2026-11-20T09:00:00', ahora)).toMatch(/20.*nov/i)
  })
})
