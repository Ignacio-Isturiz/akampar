import { Capacitor } from '@capacitor/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as u from './ubicacion'

const sesion = vi.hoisted(() => ({ apiConSesion: vi.fn().mockResolvedValue(undefined) }))
vi.mock('./sesionApi', () => sesion)

const respuesta = (cuerpo: unknown) =>
  new Response(JSON.stringify(cuerpo), { headers: { 'Content-Type': 'application/json' } })

beforeEach(() => {
  sesion.apiConSesion.mockClear()
})

describe('direcciones', () => {
  it('busca por POST para que lo escrito no quede en la URL', async () => {
    const pedir = vi.fn().mockResolvedValue(respuesta({ items: [] }))
    vi.stubGlobal('fetch', pedir)
    await expect(u.buscarLugares('  calle 10  ')).resolves.toEqual([])
    const [url, opciones] = pedir.mock.calls[0]
    expect(url).toBe('/api/v1/ubicacion/lugares')
    expect(opciones).toMatchObject({ method: 'POST', body: '{"texto":"calle 10"}' })
  })

  it('nombra un punto sin ponerlo en la URL', async () => {
    const pedir = vi.fn().mockResolvedValue(respuesta(null))
    vi.stubGlobal('fetch', pedir)
    await u.nombrarPunto({ lat: 6.24, lon: -75.59 })
    expect(pedir.mock.calls[0][0]).toBe('/api/v1/ubicacion/punto')
    expect(pedir.mock.calls[0][1].body).toBe('{"lat":6.24,"lon":-75.59}')
  })
})

describe('con sesión', () => {
  it('usa las rutas de la cuenta y del chat', async () => {
    const lugar = { lat: 1, lon: -77, barrio: null, municipio: 'Pasto', departamento: null }
    await u.miUltimoLugar()
    await u.moverPublicaciones(lugar)
    await u.verEncuentro('c 1')
    await u.proponerEncuentro('c1', { lat: 1, lon: -77, nombre: 'Parque', cuando: '2027-01-01T10:00:00Z' })
    await u.aceptarEncuentro('c1', 'e1')
    expect(sesion.apiConSesion.mock.calls.map(([ruta, opciones]) => [opciones?.method ?? 'GET', ruta])).toEqual([
      ['GET', '/api/v1/cuenta/ubicacion'],
      ['PUT', '/api/v1/cuenta/publicaciones-ubicacion'],
      ['GET', '/api/v1/conversaciones/c%201/encuentro'],
      ['POST', '/api/v1/conversaciones/c1/encuentro'],
      ['POST', '/api/v1/conversaciones/c1/encuentro/e1/aceptar'],
    ])
  })
})

describe('cómo llegar', () => {
  it.each([
    ['ios', 'https://maps.apple.com/?daddr=6.244700,-75.591000'],
    ['android', 'https://www.google.com/maps/dir/?api=1&destination=6.244700,-75.591000'],
    ['web', 'https://www.google.com/maps/dir/?api=1&destination=6.244700,-75.591000'],
  ])('en %s abre su mapa', (plataforma, enlace) => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue(plataforma)
    expect(u.enlaceComoLlegar({ lat: 6.2447, lon: -75.591 })).toBe(enlace)
  })
})

describe('hora del encuentro', () => {
  const ahora = new Date(2027, 0, 10, 9, 40)

  it('sugiere dentro de dos horas, en punto', () => {
    expect(u.paraCampoFecha(u.horaSugerida(null, ahora))).toBe('2027-01-10T11:00')
  })

  it('de noche sugiere la mañana siguiente', () => {
    expect(u.paraCampoFecha(u.horaSugerida(null, new Date(2027, 0, 10, 0, 5)))).toBe('2027-01-10T10:00')
    expect(u.paraCampoFecha(u.horaSugerida(null, new Date(2027, 0, 10, 21, 5)))).toBe('2027-01-11T10:00')
  })

  it('no pasa del vencimiento del acuerdo', () => {
    const limite = new Date(2027, 0, 10, 10, 30).toISOString()
    expect(u.paraCampoFecha(u.horaSugerida(limite, ahora))).toBe('2027-01-10T10:15')
  })

  it('se escribe en español', () => {
    expect(u.textoCuando(ahora.toISOString())).toContain('ene')
  })
})
