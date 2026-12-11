import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cerrarExito, GIRO_MS, mostrarEspera, mostrarExito, VISIBLE_MS } from '../lib/exito'
import { ModalExito } from './ModalExito'

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  act(cerrarExito)
  cleanup()
  vi.useRealTimers()
})

const marca = () => document.querySelector('.exito-modal__marca')
const avanzar = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('ModalExito', () => {
  it('gira, hace el chulo y se va solo', () => {
    render(<ModalExito />)
    expect(screen.queryByRole('dialog')).toBeNull()
    act(() => mostrarExito('Sesión iniciada'))
    expect(screen.getByRole('dialog', { name: 'Sesión iniciada' })).toBeTruthy()
    expect(marca()?.querySelector('.girando')).toBeTruthy()
    avanzar(GIRO_MS)
    expect(marca()?.querySelector('svg')).toBeTruthy()
    avanzar(VISIBLE_MS.corto)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('con explicación dura más y se puede cerrar con Escape ya listo', () => {
    render(<ModalExito />)
    act(() => mostrarExito('¡Recibimos tu artículo!', 'Lo estamos revisando.'))
    avanzar(GIRO_MS + VISIBLE_MS.corto)
    expect(screen.getByText('Lo estamos revisando.')).toBeTruthy()
    act(() => void fireEvent.keyDown(document, { key: 'Escape' }))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('mientras carga no se va solo ni con Escape', () => {
    render(<ModalExito />)
    act(() => mostrarEspera('Publicando tu artículo…'))
    avanzar(60_000)
    act(() => void fireEvent.keyDown(document, { key: 'Escape' }))
    expect(screen.getByRole('dialog', { name: 'Publicando tu artículo…' })).toBeTruthy()
  })
})
