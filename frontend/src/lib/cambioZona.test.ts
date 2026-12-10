import { beforeEach, describe, expect, it, vi } from 'vitest'
import { revisarZona } from './cambioZona'
import { borrarZona, elegirZona, estadoZona, explorar, posponerAviso } from './zona'

const { permisoConcedido, ubicarme } = vi.hoisted(() => ({ permisoConcedido: vi.fn(), ubicarme: vi.fn() }))
vi.mock('./posicion', () => ({ permisoConcedido, ubicarme }))

const LAURELES = { lat: 6.2447, lon: -75.591, nombre: 'Mi ubicación', origen: 'gps' as const }
const enBogota = { lat: 4.598, lon: -74.076, precisionM: 30 }
const aUnKm = { lat: 6.2537, lon: -75.591, precisionM: 30 }

beforeEach(() => {
  borrarZona()
  permisoConcedido.mockReset().mockResolvedValue(true)
  ubicarme.mockReset()
})

describe('revisarZona', () => {
  it('sin zona guardada o explorando no mira la ubicación', async () => {
    expect(await revisarZona()).toBeNull()
    elegirZona(LAURELES)
    explorar({ lat: 4.6, lon: -74.1, nombre: 'Bogotá' })
    expect(await revisarZona()).toBeNull()
    expect(permisoConcedido).not.toHaveBeenCalled()
  })

  it('sin permiso no pide la posición', async () => {
    elegirZona(LAURELES)
    permisoConcedido.mockResolvedValue(false)
    expect(await revisarZona()).toBeNull()
    expect(ubicarme).not.toHaveBeenCalled()
  })

  it('si no hay señal o está fuera de Colombia no hace nada', async () => {
    elegirZona(LAURELES)
    ubicarme.mockRejectedValueOnce(new Error('sin señal')).mockResolvedValueOnce({ lat: 40, lon: -3, precisionM: 10 })
    expect(await revisarZona()).toBeNull()
    expect(await revisarZona()).toBeNull()
    expect(estadoZona().propia).toMatchObject({ lat: LAURELES.lat })
  })

  it('cerca de la zona del GPS la actualiza sin preguntar', async () => {
    elegirZona(LAURELES)
    ubicarme.mockResolvedValue(aUnKm)
    expect(await revisarZona()).toBeNull()
    expect(estadoZona().propia).toMatchObject({ lat: aUnKm.lat, nombre: 'Mi ubicación' })
  })

  it('un lugar elegido a mano no se mueve solo', async () => {
    elegirZona({ ...LAURELES, nombre: 'Laureles', origen: 'lugar' })
    ubicarme.mockResolvedValue(aUnKm)
    await revisarZona()
    expect(estadoZona().propia).toMatchObject({ lat: LAURELES.lat })
  })

  it('lejos la ofrece, salvo que se haya dicho «seguir»', async () => {
    elegirZona(LAURELES)
    ubicarme.mockResolvedValue(enBogota)
    expect(await revisarZona()).toEqual(enBogota)
    posponerAviso()
    expect(await revisarZona()).toBeNull()
  })
})
