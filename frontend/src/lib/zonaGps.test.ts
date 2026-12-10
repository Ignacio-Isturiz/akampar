import { beforeEach, describe, expect, it, vi } from 'vitest'
import { elegirZona, estadoZona, recargarZona } from './zona'
import { nombrarSiFalta, seguirPosicion, usarPosicion } from './zonaGps'

const { nombrarPunto } = vi.hoisted(() => ({ nombrarPunto: vi.fn() }))
vi.mock('./ubicacion', () => ({ nombrarPunto }))

const LAURELES = { lat: 6.2447, lon: -75.591 }

beforeEach(() => {
  localStorage.clear()
  recargarZona()
  nombrarPunto.mockReset()
})

describe('nombre de la zona del GPS', () => {
  it('usa el barrio y el municipio del punto', async () => {
    nombrarPunto.mockResolvedValue({ barrio: 'Laureles', municipio: 'Medellín' })
    await usarPosicion(LAURELES)
    expect(estadoZona().propia).toMatchObject({ nombre: 'Laureles, Medellín', origen: 'gps' })
  })

  it('si el mapa no responde, dice la ciudad más cercana', async () => {
    nombrarPunto.mockRejectedValue(new Error('sin red'))
    await usarPosicion(LAURELES)
    expect(estadoZona().propia?.nombre).toBe('Medellín')
  })

  it('lejos de toda ciudad conocida queda «Cerca de ti»', async () => {
    nombrarPunto.mockResolvedValue(null)
    await usarPosicion({ lat: 2.5, lon: -69.5 })
    expect(estadoZona().propia?.nombre).toBe('Cerca de ti')
  })

  it('no pisa el lugar que la persona eligió mientras tanto', async () => {
    let responder: (v: unknown) => void = () => {}
    nombrarPunto.mockReturnValue(new Promise((r) => (responder = r)))
    const pendiente = usarPosicion(LAURELES)
    elegirZona({ lat: 4.6, lon: -74.08, nombre: 'Bogotá', origen: 'lugar' })
    responder({ barrio: 'Laureles', municipio: 'Medellín' })
    await pendiente
    expect(estadoZona().propia?.nombre).toBe('Bogotá')
  })

  it('vuelve a nombrar lo que quedó guardado como «Mi ubicación»', async () => {
    nombrarPunto.mockResolvedValue({ barrio: null, municipio: 'Medellín' })
    elegirZona({ ...LAURELES, nombre: 'Mi ubicación', origen: 'gps' })
    nombrarSiFalta()
    await vi.waitFor(() => expect(nombrarPunto).toHaveBeenCalled())
    await vi.waitFor(() => expect(estadoZona().propia?.nombre).toBe('Medellín'))
  })
})

describe('dirección con calle', () => {
  const lugar = { via: 'Carrera 70', barrio: 'Laureles', municipio: 'Medellín' }

  it('con buena precisión dice la calle, el barrio y la ciudad', async () => {
    nombrarPunto.mockResolvedValue(lugar)
    await usarPosicion({ ...LAURELES, precisionM: 20 })
    expect(estadoZona().propia?.nombre).toBe('Carrera 70, Laureles, Medellín')
  })

  it('si la lectura es aproximada no inventa la calle', async () => {
    nombrarPunto.mockResolvedValue(lugar)
    await usarPosicion({ ...LAURELES, precisionM: 2000 })
    expect(estadoZona().propia?.nombre).toBe('Laureles, Medellín')
  })
})

describe('al moverse', () => {
  const BUENA = { ...LAURELES, nombre: 'Carrera 70, Laureles, Medellín', origen: 'gps' as const }

  it('sin respuesta del mapa conserva la dirección que había', async () => {
    elegirZona(BUENA)
    nombrarPunto.mockRejectedValue(new Error('sin red'))
    await seguirPosicion({ lat: 6.25, lon: -75.59, precisionM: 20 })
    expect(estadoZona().propia).toEqual(BUENA)
  })

  it('con respuesta cambia a la calle nueva', async () => {
    elegirZona(BUENA)
    nombrarPunto.mockResolvedValue({ via: 'Calle 44', barrio: 'La Floresta', municipio: 'Medellín' })
    await seguirPosicion({ lat: 6.25, lon: -75.59, precisionM: 20 })
    expect(estadoZona().propia?.nombre).toBe('Calle 44, La Floresta, Medellín')
  })
})
