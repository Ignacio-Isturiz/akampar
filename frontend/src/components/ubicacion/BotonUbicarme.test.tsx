import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BotonUbicarme } from './BotonUbicarme'

const { hayBotonPreciso, ubicarme } = vi.hoisted(() => ({ hayBotonPreciso: vi.fn(), ubicarme: vi.fn() }))
vi.mock('../../lib/posicion', () => ({ hayBotonPreciso, ubicarme, ErrorPosicion: class extends Error {} }))

const punto = { lat: 6.2, lon: -75.6, precisionM: 20 }
const alUbicar = vi.fn()
const alFallar = vi.fn()

const pintar = () => render(<BotonUbicarme texto="Usar mi ubicación" precisa alUbicar={alUbicar} alFallar={alFallar} />)

async function botonDelSistema() {
  await waitFor(() => expect(document.querySelector('os-location-button')).not.toBeNull())
  return document.querySelector('os-location-button')!
}

const avisar = (boton: Element, nombre: string, detail?: unknown) =>
  act(() => void boton.dispatchEvent(new CustomEvent(nombre, { detail })))

beforeEach(() => {
  vi.resetAllMocks()
  hayBotonPreciso.mockResolvedValue(true)
})
afterEach(cleanup)

describe('BotonUbicarme en Android', () => {
  it('entrega la posición que da el botón del sistema', async () => {
    pintar()
    const boton = await botonDelSistema()
    avisar(boton, 'location-grant', { granted: true })
    expect(screen.getByRole('button', { name: 'Buscándote…' })).toBeTruthy()
    avisar(boton, 'location-position', { coords: { latitude: 6.2, longitude: -75.6, accuracy: 20 } })
    expect(alUbicar).toHaveBeenCalledWith(punto)
  })

  it('avisa si niegan el permiso o no hay señal', async () => {
    pintar()
    const boton = await botonDelSistema()
    avisar(boton, 'location-grant', { granted: false })
    avisar(boton, 'location-error')
    expect(alFallar.mock.calls).toEqual([['negado'], ['sin_senal']])
  })

  it('siempre deja otra forma de ubicarse', async () => {
    ubicarme.mockResolvedValue(punto)
    pintar()
    await botonDelSistema()
    fireEvent.click(screen.getByRole('button', { name: 'Usar ubicación aproximada' }))
    await waitFor(() => expect(alUbicar).toHaveBeenCalledWith(punto))
  })

  it('si Android no puede dibujar su botón, vuelve al normal', async () => {
    pintar()
    avisar(await botonDelSistema(), 'nativeislanderror')
    expect(document.querySelector('os-location-button')).toBeNull()
    expect(screen.getByRole('button', { name: 'Usar mi ubicación' })).toBeTruthy()
  })
})
