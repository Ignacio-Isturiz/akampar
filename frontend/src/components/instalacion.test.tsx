import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as inst from '../lib/instalacion'
import { Bienvenida } from './Bienvenida'
import { OfertaInstalar } from './OfertaInstalar'
import { ErrorPosicion } from '../lib/posicion'

const { ubicarme, nombrarPunto, enviarOrigen } = vi.hoisted(() => ({
  ubicarme: vi.fn(),
  nombrarPunto: vi.fn(),
  enviarOrigen: vi.fn(),
}))
vi.mock('../lib/posicion', async (real) => ({ ...(await real<typeof import('../lib/posicion')>()), ubicarme }))
vi.mock('../lib/ubicacion', () => ({ nombrarPunto }))
vi.mock('../lib/origen', async (real) => ({ ...(await real<typeof import('../lib/origen')>()), enviarOrigen }))

beforeEach(() => {
  inst._reiniciar()
  localStorage.clear()
  window.matchMedia = vi.fn().mockReturnValue(modo(false)) as unknown as typeof window.matchMedia
})

function modo(matches: boolean) {
  return { matches, addEventListener: vi.fn(), removeEventListener: vi.fn() } as unknown as MediaQueryList
}
const instalada = () => vi.mocked(window.matchMedia).mockReturnValue(modo(true))

describe('Bienvenida', () => {
  it('no sale en el navegador', () => {
    const { container } = render(<Bienvenida />)
    expect(container.innerHTML).toBe('')
  })

  it('presenta la app, pide la ubicación, pregunta de dónde llegó y con sesión no vuelve a salir', async () => {
    instalada()
    Element.prototype.scrollTo = vi.fn()
    ubicarme.mockResolvedValue({ lat: 6.245, lon: -75.59, precisionM: 100 })
    nombrarPunto.mockResolvedValue({ barrio: 'Laureles', municipio: 'Medellín' })
    enviarOrigen.mockResolvedValue(undefined)
    const { unmount } = render(<Bienvenida />)
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }))
    expect(ubicarme).not.toHaveBeenCalled() // el permiso solo se pide al tocar «Continuar»
    expect(screen.queryByRole('button', { name: /Saltar|Omitir|Ahora no/ })).toBeNull()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' })))
    expect(screen.getByText('Estás cerca de: Laureles, Medellín')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Seguir' }))
    fireEvent.click(screen.getByRole('button', { name: 'TikTok' }))
    expect(enviarOrigen).toHaveBeenCalledWith('tiktok')
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()
    const vuelta = render(<Bienvenida />) // al volver de «Iniciar sesión» sin haber entrado
    expect(vuelta.container.innerHTML).toBe('')
    vuelta.unmount()
    inst._reiniciar() // otra apertura, ya con sesión
    const otra = render(<Bienvenida conSesion />)
    expect(otra.container.innerHTML).toBe('')
  })

  it('sin sesión vuelve a salir, ya sin preguntar de dónde llegó', async () => {
    instalada()
    inst.marcarBienvenida()
    inst._reiniciar() // otra apertura
    ubicarme.mockRejectedValue(new ErrorPosicion('negado'))
    render(<Bienvenida />)
    fireEvent.click(screen.getByRole('button', { name: 'Saltar' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' })))
    fireEvent.click(screen.getByRole('button', { name: 'Seguir' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('si niega el permiso puede seguir, y la pregunta se puede omitir', async () => {
    instalada()
    ubicarme.mockRejectedValue(new ErrorPosicion('negado'))
    render(<Bienvenida />)
    fireEvent.click(screen.getByRole('button', { name: 'Saltar' }))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' })))
    expect(screen.getByText('Sin problema. Enseguida puedes escribir tu dirección o marcarla en el mapa.')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Seguir' }))
    fireEvent.click(screen.getByRole('button', { name: 'Omitir' }))
    expect(inst.debeVerBienvenida(true)).toBe(false)
    expect(document.body.style.overflow).toBe('')
  })

  it('Escape salta la presentación pero no la ubicación, y el foco queda en el diálogo', () => {
    instalada()
    const { unmount } = render(<Bienvenida />)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Siguiente' }))
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeTruthy()
    unmount()
  })
})

describe('OfertaInstalar', () => {
  const montar = (ruta: string) =>
    render(
      <MemoryRouter initialEntries={[ruta]}>
        <OfertaInstalar />
      </MemoryRouter>,
    )
  const avisoDelNavegador = () => {
    const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & Record<string, unknown>
    e.prompt = vi.fn().mockResolvedValue(undefined)
    e.userChoice = Promise.resolve({ outcome: 'accepted' })
    act(() => {
      window.dispatchEvent(e)
    })
    return e
  }

  it('solo sale si la landing lo pidió y el navegador permite instalar', async () => {
    inst.capturarInstalacion()
    montar('/?instalar=1')
    expect(screen.queryByRole('button', { name: 'Instalar' })).toBeNull() // iPhone: nunca llega el aviso
    const e = avisoDelNavegador()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Instalar' })))
    expect(e.prompt).toHaveBeenCalledOnce()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('no sale sin el pedido y se cierra con «Ahora no»', () => {
    inst.capturarInstalacion()
    const sinPedido = montar('/')
    avisoDelNavegador()
    expect(screen.queryByRole('dialog')).toBeNull()
    sinPedido.unmount()
    const otra = montar('/?instalar=1')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Instalar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    otra.unmount()
    montar('/?instalar=1')
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
