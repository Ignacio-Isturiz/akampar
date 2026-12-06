import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import * as inst from '../lib/instalacion'
import { Bienvenida } from './Bienvenida'
import { OfertaInstalar } from './OfertaInstalar'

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

  it('recorre las tres pantallas y no vuelve a salir', () => {
    instalada()
    Element.prototype.scrollTo = vi.fn()
    const { unmount } = render(<Bienvenida />)
    expect(screen.getByRole('heading', { name: 'Encuentra equipo cerca de ti' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }))
    fireEvent.click(screen.getByRole('button', { name: 'Empezar' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    unmount()
    const otra = render(<Bienvenida />)
    expect(otra.container.innerHTML).toBe('')
  })

  it('se puede saltar con el botón o con Escape, y lleva el foco al diálogo', () => {
    instalada()
    const { unmount } = render(<Bienvenida />)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Siguiente' }))
    expect(document.body.style.overflow).toBe('hidden')
    fireEvent.click(screen.getByRole('button', { name: 'Saltar' }))
    expect(inst.debeVerBienvenida()).toBe(false)
    expect(document.body.style.overflow).toBe('')
    unmount()
    localStorage.clear()
    render(<Bienvenida />)
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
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
