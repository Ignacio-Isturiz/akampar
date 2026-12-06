import { Capacitor } from '@capacitor/core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as inst from './instalacion'

function eventoInstalar(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & Record<string, unknown>
  e.prompt = vi.fn().mockResolvedValue(undefined)
  e.userChoice = Promise.resolve({ outcome })
  return e
}

const conModo = (standalone: boolean) =>
  vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: standalone } as MediaQueryList)

beforeEach(() => {
  inst._reiniciar()
  localStorage.clear()
  window.matchMedia ??= (() => ({ matches: false })) as unknown as typeof window.matchMedia
})
afterEach(() => inst._reiniciar())

describe('instalar la app web', () => {
  it('guarda el aviso del navegador y abre el diálogo nativo una sola vez', async () => {
    inst.capturarInstalacion()
    const oyente = vi.fn()
    const dejar = inst.alCambiarInstalacion(oyente)
    expect(inst.sePuedeInstalar()).toBe(false)

    const evento = eventoInstalar('accepted')
    window.dispatchEvent(evento)
    expect(evento.defaultPrevented).toBe(true)
    expect(inst.sePuedeInstalar()).toBe(true)
    expect(oyente).toHaveBeenCalled()

    expect(await inst.instalar()).toBe(true)
    expect(evento.prompt).toHaveBeenCalledOnce()
    expect(inst.sePuedeInstalar()).toBe(false)
    expect(await inst.instalar()).toBe(false)
    dejar()
  })

  it('informa si el usuario no aceptó y olvida el aviso al quedar instalada', async () => {
    inst.capturarInstalacion()
    window.dispatchEvent(eventoInstalar('dismissed'))
    expect(await inst.instalar()).toBe(false)
    window.dispatchEvent(eventoInstalar('accepted'))
    window.dispatchEvent(new Event('appinstalled'))
    expect(inst.sePuedeInstalar()).toBe(false)
  })

  it('lee el pedido de la landing', () => {
    expect(inst.pidioInstalar('?instalar=1')).toBe(true)
    expect(inst.pidioInstalar('?instalar=0')).toBe(false)
    expect(inst.pidioInstalar('')).toBe(false)
  })
})

describe('bienvenida', () => {
  it('sale solo una vez y solo con la app instalada', () => {
    conModo(false)
    expect(inst.estaInstalada()).toBe(false)
    expect(inst.debeVerBienvenida()).toBe(false)
    conModo(true)
    expect(inst.debeVerBienvenida()).toBe(true)
    inst.marcarBienvenida()
    expect(inst.debeVerBienvenida()).toBe(false)
  })

  it('cuenta la app de las tiendas y la de iPhone como instaladas', () => {
    conModo(false)
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    expect(inst.estaInstalada()).toBe(true)
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false)
    Object.defineProperty(navigator, 'standalone', { value: true, configurable: true })
    expect(inst.estaInstalada()).toBe(true)
    Object.defineProperty(navigator, 'standalone', { value: undefined, configurable: true })
  })

  it('sin almacenamiento no la repite ni falla', () => {
    conModo(true)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('privado')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('privado')
    })
    expect(inst.debeVerBienvenida()).toBe(false)
    expect(() => inst.marcarBienvenida()).not.toThrow()
  })
})
