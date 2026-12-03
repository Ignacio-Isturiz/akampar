import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { registrarBotonAtras } from './botonAtras'

vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn(), exitApp: vi.fn() } }))
vi.mock('@capacitor/core', () => ({ Capacitor: { isNativePlatform: vi.fn() } }))

const router = { navigate: vi.fn() }
const registrar = () => registrarBotonAtras(router as unknown as Parameters<typeof registrarBotonAtras>[0])

describe('botón atrás de Android', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('no hace nada en web', () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(false)
    registrar()
    expect(App.addListener).not.toHaveBeenCalled()
  })

  it('navega atrás o cierra la app', () => {
    vi.mocked(Capacitor.isNativePlatform).mockReturnValue(true)
    registrar()
    const alPulsar = vi.mocked(App.addListener).mock.calls[0][1] as unknown as (e: { canGoBack: boolean }) => void

    alPulsar({ canGoBack: true })
    expect(router.navigate).toHaveBeenCalledWith(-1)

    alPulsar({ canGoBack: false })
    expect(App.exitApp).toHaveBeenCalled()
  })
})
