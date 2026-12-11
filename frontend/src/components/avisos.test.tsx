import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../lib/api'
import { FavoritosContexto } from '../lib/favoritos'
import type { Mia } from '../lib/publicaciones'
import { avisarSiSuspendida } from '../lib/suspension'
import { AvisoSancion, AvisoSuspension } from './AvisoSancion'
import { MisPublicaciones } from './MisPublicaciones'

vi.mock('../lib/botonAtras', () => ({ cerrarConAtras: () => () => {} }))

function conRaiz(ui: React.ReactElement) {
  const raiz = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
  return render(ui, { container: raiz })
}
afterEach(() => {
  cleanup()
  document.getElementById('root')?.remove()
})

describe('AvisoSancion', () => {
  it('explica qué pasó, el motivo y a dónde escribir; «Entendido» cierra', () => {
    const alCerrar = vi.fn()
    conRaiz(<AvisoSancion titulo="Ocultamos esto" texto="Ya nadie la ve." motivo="Réplica" alCerrar={alCerrar} />)
    const aviso = screen.getByRole('alertdialog', { name: 'Ocultamos esto' })
    expect(aviso.getAttribute('aria-describedby')).toBeTruthy()
    expect(screen.getByText('Réplica')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'akampar@akampar.com' }).getAttribute('href')).toBe('mailto:akampar@akampar.com')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Entendido' }))
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))
    expect(alCerrar).toHaveBeenCalledOnce()
  })

  it('sin motivo lo dice en vez de quedar vacío', () => {
    conRaiz(<AvisoSancion titulo="T" texto="x" motivo={null} alCerrar={vi.fn()} />)
    expect(screen.getByText(/El equipo no dejó un motivo/)).toBeTruthy()
  })
})

describe('dos hojas a la vez', () => {
  it('Escape cierra solo la de arriba y la página sigue aislada hasta cerrar la última', () => {
    const abajo = vi.fn()
    function Dos() {
      const [arriba, setArriba] = useState(true)
      return (
        <>
          <AvisoSancion titulo="Abajo" texto="x" motivo={null} alCerrar={abajo} />
          {arriba && <AvisoSancion titulo="Arriba" texto="y" motivo={null} alCerrar={() => setArriba(false)} />}
        </>
      )
    }
    const { unmount } = conRaiz(<Dos />)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('alertdialog', { name: 'Arriba' })).toBeNull()
    expect(abajo).not.toHaveBeenCalled()
    expect(document.getElementById('root')!.inert).toBe(true)
    expect(document.body.style.overflow).toBe('hidden')
    unmount()
    expect(document.body.style.overflow).toBe('')
  })
})

describe('AvisoSuspension', () => {
  it('aparece cuando el servidor avisa una suspensión y se cierra', () => {
    conRaiz(<AvisoSuspension />)
    expect(screen.queryByRole('alertdialog')).toBeNull()
    act(() => void avisarSiSuspendida(new ApiError(423, 'x', { motivo: 'Vendía armas', soporte: 'ayuda@akampar.com' })))
    expect(screen.getByRole('alertdialog', { name: 'Tu cuenta está suspendida' })).toBeTruthy()
    expect(screen.getByText('Vendía armas')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'ayuda@akampar.com' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))
    expect(screen.queryByRole('alertdialog')).toBeNull()
  })
})

const tarjeta = (cambios: Partial<Mia>): Mia => ({
  id: 'p1',
  titulo: 'Bicicleta',
  precio: 100,
  estado: 'Buen estado',
  ciudad: 'medellin',
  foto: null,
  recorte: null,
  tono: 'verde',
  negociable: false,
  creadaEn: '2026-12-01T00:00:00Z',
  situacion: 'activa',
  precioMinimo: 0,
  ...cambios,
})

describe('MisPublicaciones con una oculta', () => {
  function montar(filas: Mia[]) {
    return conRaiz(
      <FavoritosContexto.Provider value={{ ids: [], esFavorito: () => false, alternar: vi.fn() }}>
      <MemoryRouter initialEntries={['/perfil']}>
        <Routes>
          <Route path="/perfil" element={<MisPublicaciones filas={filas} alCambiar={vi.fn()} />} />
          <Route path="/publicacion/:id" element={<p>Detalle público</p>} />
        </Routes>
      </MemoryRouter>
      </FavoritosContexto.Provider>,
    )
  }

  it('tocarla explica el motivo en vez de abrir su página (que ya no existe)', () => {
    montar([tarjeta({ situacion: 'oculta', motivoOcultacion: 'Es una réplica' })])
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull()
    expect(screen.queryByRole('button', { name: /favoritos/i })).toBeNull()
    fireEvent.click(screen.getByRole('link'))
    expect(screen.queryByText('Detalle público')).toBeNull()
    expect(screen.getByRole('alertdialog', { name: 'Ocultamos esta publicación' })).toBeTruthy()
    expect(screen.getByText('Es una réplica')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }))

    fireEvent.click(screen.getByRole('button', { name: '¿Por qué se ocultó?' }))
    expect(screen.getByText(/ocultó «Bicicleta»/)).toBeTruthy()
  })

  it('rechazada: explica el motivo y solo deja eliminarla', () => {
    montar([tarjeta({ situacion: 'rechazada', motivoOcultacion: 'Fotos de otro artículo' })])
    expect(screen.queryByRole('link', { name: /Editar/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '¿Por qué se rechazó?' }))
    expect(screen.getByRole('alertdialog', { name: 'Rechazamos esta publicación' })).toBeTruthy()
    expect(screen.getByText('Fotos de otro artículo')).toBeTruthy()
  })

  it('en revisión: lo dice y solo deja editar o eliminar', () => {
    montar([tarjeta({ situacion: 'revision' })])
    expect(screen.getByText('En revisión')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Editar «Bicicleta»' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Marcar vendida' })).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: /Sin foto/ }))
    expect(screen.queryByText('Detalle público')).toBeNull()
  })

  it('la basura pide confirmación antes de eliminar', () => {
    montar([tarjeta({})])
    fireEvent.click(screen.getByRole('button', { name: 'Eliminar publicación' }))
    expect(screen.queryByRole('button', { name: 'Pausar' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(screen.getByRole('button', { name: 'Pausar' })).toBeTruthy()
  })

  it('una vendida solo se puede eliminar', () => {
    montar([tarjeta({ situacion: 'vendida' })])
    expect(screen.queryByRole('link', { name: 'Editar «Bicicleta»' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Marcar vendida' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Eliminar publicación' })).toBeTruthy()
  })

  it('una publicación activa sigue llevando a su página', () => {
    montar([tarjeta({})])
    expect(screen.queryByRole('button', { name: '¿Por qué se ocultó?' })).toBeNull()
    fireEvent.click(screen.getByRole('link', { name: /Sin foto/ }))
    expect(screen.getByText('Detalle público')).toBeTruthy()
  })
})
