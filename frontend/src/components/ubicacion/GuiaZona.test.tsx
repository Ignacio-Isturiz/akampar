// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { elegirZona, estadoZona, recargarZona } from '../../lib/zona'
import { GuiaZona } from './GuiaZona'

vi.mock('../../lib/ubicacion', () => ({ nombrarPunto: async () => null, buscarLugares: async () => [] }))

const abrir = (ruta = '/') =>
  render(
    <MemoryRouter initialEntries={[ruta]}>
      <GuiaZona />
    </MemoryRouter>,
  )

beforeEach(() => {
  localStorage.clear()
  recargarZona()
})
afterEach(cleanup)

describe('recorrido para poner la ubicación', () => {
  it('pide la zona y no se puede descartar', () => {
    abrir()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.getByRole('dialog', { name: '¿Dónde estás?' })).toBeTruthy()
  })

  it('basta con escribirla a mano, sin permiso de ubicación', () => {
    abrir('/buscar')
    fireEvent.click(screen.getByRole('button', { name: 'Poner mi ubicación' }))
    expect(screen.getByRole('button', { name: /Seleccionar en el mapa/ })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Bogotá' })).toBeNull()
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Medell' } })
    fireEvent.click(screen.getByRole('button', { name: 'Medellín' }))
    expect(estadoZona().propia?.nombre).toBe('Medellín')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('ilumina el selector de la cabecera', () => {
    const chip = document.createElement('button')
    chip.className = 'cabecera__zona'
    chip.getBoundingClientRect = () => ({ top: 10, left: 120, width: 140, height: 44 }) as DOMRect
    document.body.append(chip)
    abrir()
    expect(document.querySelector<HTMLElement>('.guia-zona__foco')?.style.top).toBe('6px')
    chip.remove()
  })

  it('no sale con zona elegida ni en las páginas legales', () => {
    abrir('/terminos')
    expect(screen.queryByRole('dialog')).toBeNull()
    elegirZona({ lat: 6.2, lon: -75.5, nombre: 'Medellín', origen: 'lugar' })
    abrir('/')
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
