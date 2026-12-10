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
  it('sale al instalar aunque haya cuenta, y sin sesión en cada apertura', () => {
    conModo(false)
    expect(inst.estaInstalada()).toBe(false)
    expect(inst.debeVerBienvenida(false)).toBe(false)
    conModo(true)
    expect(inst.debeVerBienvenida(true)).toBe(true)
    inst.marcarBienvenida()
    expect(inst.debeVerBienvenida(false)).toBe(false) // en esta apertura no se repite
    inst._reiniciar() // otra apertura
    expect(inst.debeVerBienvenida(true)).toBe(false)
    expect(inst.debeVerBienvenida(false)).toBe(true)
  })

  it('al volver a instalar desde el navegador empieza de cero', () => {
    conModo(true)
    inst.capturarInstalacion()
    inst.marcarBienvenida()
    window.dispatchEvent(new Event('appinstalled'))
    expect(inst.debeVerBienvenida(true)).toBe(true)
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
    expect(inst.debeVerBienvenida(true)).toBe(false)
    expect(() => inst.marcarBienvenida()).not.toThrow()
  })
})

describe('service worker', () => {
  const ventanaCon = (register: ReturnType<typeof vi.fn> | null, readyState = 'complete') =>
    ({
      navigator: register ? { serviceWorker: { register } } : {},
      document: { readyState },
      addEventListener: vi.fn((_: string, fn: () => void) => fn()),
    }) as unknown as Window

  it('se registra en la web publicada', () => {
    const register = vi.fn().mockResolvedValue({})
    expect(inst.registrarServiceWorker(ventanaCon(register), true)).toBe(true)
    expect(register).toHaveBeenCalledWith('/sw.js')
  })

  it('espera a que cargue la página y tolera fallos', () => {
    const register = vi.fn().mockRejectedValue(new Error('sin https'))
    const ventana = ventanaCon(register, 'loading')
    expect(inst.registrarServiceWorker(ventana, true)).toBe(true)
    expect(ventana.addEventListener).toHaveBeenCalledWith('load', expect.any(Function), { once: true })
    expect(register).toHaveBeenCalledOnce()
  })

  it('no se registra en desarrollo, sin soporte ni en la app de las tiendas', () => {
    const register = vi.fn()
    expect(inst.registrarServiceWorker(ventanaCon(register), false)).toBe(false)
    expect(inst.registrarServiceWorker(ventanaCon(null), true)).toBe(false)
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    expect(inst.registrarServiceWorker(ventanaCon(register), true)).toBe(false)
    expect(register).not.toHaveBeenCalled()
  })
})
