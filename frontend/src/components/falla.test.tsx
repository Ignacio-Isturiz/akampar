import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { Falla } from './Falla'

afterEach(cleanup)

describe('Falla', () => {
  it('sin respuesta del servidor habla de la conexión y reintenta solo cuando vuelve', () => {
    const reintentar = vi.fn()
    render(<Falla titulo="No pudimos cargar" onReintentar={reintentar} />)
    expect(screen.getByRole('alert').textContent).toContain('Revisa tu conexión')
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    fireEvent(window, new Event('online'))
    expect(reintentar).toHaveBeenCalledTimes(2)
  })

  it('si el servidor respondió con error, no culpa a la conexión', () => {
    render(<Falla titulo="No pudimos cargar" error={new ApiError(500, 'x', null)} onReintentar={vi.fn()} />)
    expect(screen.getByRole('alert').textContent).toContain('de nuestro lado')
  })
})
