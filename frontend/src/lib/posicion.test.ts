import { Capacitor } from '@capacitor/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as p from './posicion'

const plugin = vi.hoisted(() => ({
  checkPermissions: vi.fn(),
  requestPermissions: vi.fn(),
  getCurrentPosition: vi.fn(),
  getLocationButtonState: vi.fn(),
}))
vi.mock('@capacitor/geolocation', () => ({ Geolocation: plugin }))

const SIN = { location: 'prompt', coarseLocation: 'prompt' }
const APROXIMADA = { location: 'denied', coarseLocation: 'granted' }
const AQUI = { coords: { latitude: 6.24, longitude: -75.59, accuracy: 1500 } }

beforeEach(() => {
  for (const funcion of Object.values(plugin)) funcion.mockReset()
  plugin.getCurrentPosition.mockResolvedValue(AQUI)
})

const enApp = (si: boolean) => vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(si)

describe('ubicarme', () => {
  it.each([
    ['web', true],
    ['ios', true],
    ['android', false],
  ])('al pedir la calle en %s, alta precisión: %s (Android solo la da con su botón)', async (plataforma, alta) => {
    enApp(false)
    const espia = vi.spyOn(Capacitor, 'getPlatform').mockReturnValue(plataforma)
    await p.ubicarme(true)
    expect(plugin.getCurrentPosition.mock.calls[0][0]).toMatchObject({ enableHighAccuracy: alta })
    espia.mockRestore()
  })

  it('en la web deja que el navegador pregunte', async () => {
    enApp(false)
    await expect(p.ubicarme()).resolves.toEqual({ lat: 6.24, lon: -75.59, precisionM: 1500 })
    expect(plugin.requestPermissions).not.toHaveBeenCalled()
    expect(plugin.getCurrentPosition.mock.calls[0][0]).toMatchObject({ enableHighAccuracy: false, timeout: 10_000 })
  })

  it('en la app pide solo la aproximada y no repite si ya la tiene', async () => {
    enApp(true)
    plugin.checkPermissions.mockResolvedValueOnce(SIN).mockResolvedValue(APROXIMADA)
    plugin.requestPermissions.mockResolvedValue(APROXIMADA)
    await p.ubicarme()
    await p.ubicarme()
    expect(plugin.requestPermissions).toHaveBeenCalledExactlyOnceWith({ permissions: ['coarseLocation'] })
  })

  it('avisa si la persona dice que no', async () => {
    enApp(true)
    plugin.checkPermissions.mockResolvedValue(SIN)
    plugin.requestPermissions.mockResolvedValue({ location: 'denied', coarseLocation: 'denied' })
    await expect(p.ubicarme()).rejects.toMatchObject({ motivo: 'negado' })
    expect(plugin.getCurrentPosition).not.toHaveBeenCalled()
  })

  it.each([
    [{ code: 1 }, 'negado'],
    [{ code: 'OS-PLUG-GLOC-0003' }, 'negado'],
    [{ code: 3 }, 'sin_senal'],
    [new Error('apagado'), 'sin_senal'],
  ])('traduce el fallo %o', async (fallo, motivo) => {
    enApp(false)
    plugin.getCurrentPosition.mockRejectedValue(fallo)
    await expect(p.ubicarme()).rejects.toMatchObject({ motivo })
  })

  it('sin poder consultar el permiso, lo da por no concedido', async () => {
    plugin.checkPermissions.mockRejectedValue(new Error('no existe'))
    await expect(p.permisoConcedido()).resolves.toBe(false)
  })
})

describe('botón de ubicación precisa', () => {
  it.each([
    ['web', 'system', false],
    ['android', 'system', true],
    ['android', 'compat', true],
    ['android', 'unavailable', false],
  ])('en %s con estado %s: %s', async (plataforma, state, hay) => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue(plataforma)
    plugin.getLocationButtonState.mockResolvedValue({ state })
    await expect(p.hayBotonPreciso()).resolves.toBe(hay)
  })

  it('si el plugin falla, no hay botón', async () => {
    vi.spyOn(Capacitor, 'getPlatform').mockReturnValue('android')
    plugin.getLocationButtonState.mockRejectedValue(new Error('x'))
    await expect(p.hayBotonPreciso()).resolves.toBe(false)
  })

  it('explica cómo activarla en cada plataforma', () => {
    expect(p.comoActivarUbicacion('ios')).toContain('Ajustes')
    expect(p.comoActivarUbicacion('android')).toContain('Permisos')
    expect(p.comoActivarUbicacion('web')).toContain('navegador')
  })
})
