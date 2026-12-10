import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SesionContexto } from '../lib/sesion'
import { PedirCelular } from './PedirCelular'

const { guardarCelular } = vi.hoisted(() => ({ guardarCelular: vi.fn() }))
vi.mock('../lib/perfil', () => ({ guardarCelular }))

const abrir = vi.fn()
const cerrar = vi.fn()

const pintar = () =>
  render(
    <SesionContexto value={{ usuario: null, terminada: false, abrir, cerrar }}>
      <MemoryRouter>
        <PedirCelular />
      </MemoryRouter>
    </SesionContexto>,
  )

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('celular obligatorio', () => {
  it('no deja seguir con un número mal escrito', async () => {
    pintar()
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' })))
    expect(guardarCelular).not.toHaveBeenCalled()
  })

  it('guarda el número y actualiza la sesión', async () => {
    guardarCelular.mockResolvedValue({ id: 'u1', telefono: '3001234567' })
    pintar()
    fireEvent.change(screen.getByLabelText('Celular'), { target: { value: '300 123 4567' } })
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Continuar' })))
    expect(guardarCelular).toHaveBeenCalledWith('3001234567')
    expect(abrir).toHaveBeenCalledWith({ id: 'u1', telefono: '3001234567' })
  })

  it('deja cerrar sesión o eliminar la cuenta', () => {
    pintar()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión' }))
    expect(cerrar).toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Eliminar mi cuenta' })).toBeTruthy()
  })
})
