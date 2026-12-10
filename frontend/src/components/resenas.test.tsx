import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Conversacion } from '../lib/chat'
import { mesDe, textoEstrellas } from '../lib/resenas'
import { SesionContexto, type Sesion } from '../lib/sesion'
import { CalificarVenta } from './resenas/CalificarVenta'
import { ResenasDe } from './resenas/ResenasDe'

const { apiConSesion } = vi.hoisted(() => ({ apiConSesion: vi.fn() }))
vi.mock('../lib/sesionApi', () => ({ apiConSesion }))

beforeEach(() => {
  apiConSesion.mockReset()
})
afterEach(cleanup)

const chat = (resena: Conversacion['resena']) => ({ id: 'c1', con: { nombre: 'Ana Pérez' }, resena }) as Conversacion
const pendiente = { estado: 'pendiente', venceEn: '2026-12-24T12:00:00Z' } as const

describe('CalificarVenta', () => {
  it('se abre sola al confirmarse la venta y envía las medias estrellas sin comentario obligatorio', async () => {
    apiConSesion.mockResolvedValue(undefined)
    const alEnviar = vi.fn()
    const { rerender } = render(<CalificarVenta chat={chat(null)} alEnviar={alEnviar} />)
    expect(screen.queryByText(/Calificar/)).toBeNull()
    rerender(<CalificarVenta chat={chat(pendiente)} alEnviar={alEnviar} />)
    const enviar = screen.getByRole('button', { name: 'Enviar calificación' })
    expect(enviar).toHaveProperty('disabled', true)
    fireEvent.change(screen.getByRole('slider', { name: 'Tu calificación' }), { target: { value: '3.5' } })
    expect(screen.getByText('3,5 de 5')).toBeTruthy()
    await act(async () => fireEvent.click(enviar))
    const [ruta, opciones] = apiConSesion.mock.calls[0]
    expect(ruta).toBe('/api/v1/conversaciones/c1/resenas')
    expect(JSON.parse(opciones.body)).toEqual({ estrellas: 3.5, texto: null })
    expect(alEnviar).toHaveBeenCalledOnce()
  })

  it('se puede dejar para después, poner cero y ver por qué falló', async () => {
    apiConSesion.mockRejectedValue(new Error('sin red'))
    render(<CalificarVenta chat={chat(pendiente)} alEnviar={vi.fn()} />)
    expect(screen.queryByRole('dialog')).toBeNull() // al abrir un chat ya pendiente no interrumpe
    fireEvent.click(screen.getByRole('button', { name: 'Calificar' }))
    fireEvent.click(screen.getByRole('button', { name: 'Ahora no' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Calificar' }))
    fireEvent.click(screen.getByRole('slider'))
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Enviar calificación' })))
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it('cuando ya se calificó solo lo dice', () => {
    render(<CalificarVenta chat={chat({ ...pendiente, estado: 'enviada' })} alEnviar={vi.fn()} />)
    expect(screen.getByText('Ya calificaste esta venta.')).toBeTruthy()
  })
})

describe('ResenasDe', () => {
  const montar = (total: number, usuario: Sesion['usuario']) =>
    render(
      <SesionContexto.Provider value={{ usuario, abrir: vi.fn(), cerrar: vi.fn() }}>
        <MemoryRouter>
          <ResenasDe usuarioId="u2" total={total} />
        </MemoryRouter>
      </SesionContexto.Provider>,
    )
  const yo = { id: 'u1' } as Sesion['usuario']

  it('sin sesión no las pide', () => {
    montar(2, null)
    expect(screen.getByRole('link', { name: 'Inicia sesión' })).toBeTruthy()
    expect(apiConSesion).not.toHaveBeenCalled()
  })

  it('las muestra sin autor y solo deja reportar las que traen comentario', async () => {
    apiConSesion.mockResolvedValue([
      { id: 'r1', estrellas: 4.5, texto: 'Muy puntual', mes: '2026-12' },
      { id: 'r2', estrellas: 2, texto: null, mes: '2026-11' },
    ])
    await act(async () => void montar(2, yo))
    expect(screen.getByText('Muy puntual')).toBeTruthy()
    expect(screen.getByRole('img', { name: textoEstrellas(4.5) })).toBeTruthy()
    expect(screen.getByText(mesDe('2026-11'))).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Reportar comentario' })).toHaveLength(1)
  })

  it('avisa si no hay ninguna o si no cargan', async () => {
    montar(0, yo)
    expect(screen.getByText('Todavía no tiene reseñas.')).toBeTruthy()
    cleanup()
    apiConSesion.mockRejectedValue(new Error('sin red'))
    await act(async () => void montar(1, yo))
    expect(screen.getByRole('button', { name: 'Reintentar' })).toBeTruthy()
  })
})
