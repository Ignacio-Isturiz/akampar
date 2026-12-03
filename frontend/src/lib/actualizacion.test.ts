import { App } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CADA_MS, mantenerAlDia } from './actualizacion'

vi.mock('@capacitor/app', () => ({ App: { addListener: vi.fn() } }))

afterEach(() => vi.useRealTimers())

const visibilidad = (valor: DocumentVisibilityState) =>
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(valor)

describe('mantener al día', () => {
  it('refresca con el reloj, al volver y al recuperar conexión, solo a la vista', () => {
    vi.useFakeTimers()
    const refrescar = vi.fn()
    const dejar = mantenerAlDia(refrescar)
    vi.advanceTimersByTime(CADA_MS)
    document.dispatchEvent(new Event('visibilitychange'))
    window.dispatchEvent(new Event('focus'))
    window.dispatchEvent(new Event('online'))
    expect(refrescar).toHaveBeenCalledTimes(4)
    visibilidad('hidden')
    vi.advanceTimersByTime(CADA_MS)
    expect(refrescar).toHaveBeenCalledTimes(4)
    visibilidad('visible')
    dejar()
    vi.advanceTimersByTime(CADA_MS)
    window.dispatchEvent(new Event('focus'))
    expect(refrescar).toHaveBeenCalledTimes(4)
  })

  it('en la app también refresca al reanudarla y deja de escuchar', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true)
    const remove = vi.fn()
    vi.mocked(App.addListener).mockResolvedValue({ remove } as never)
    const refrescar = vi.fn()
    const dejar = mantenerAlDia(refrescar)
    const reanudar = vi.mocked(App.addListener).mock.calls[0][1] as unknown as () => void
    reanudar()
    expect(refrescar).toHaveBeenCalledTimes(1)
    dejar()
    await vi.waitFor(() => expect(remove).toHaveBeenCalled())
  })
})
