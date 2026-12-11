import { act, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import * as inst from '../lib/instalacion'
import { Bienvenida } from './Bienvenida'
import { FranjaInstalar } from './FranjaInstalar'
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

describe('FranjaInstalar', () => {
  const ANDROID = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36'
  const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile Safari/604.1'
  const EN_OTRA_APP = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram'
  const ESCRITORIO = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36'
  const con = (agente: string) => vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(agente)
  const montar = (ruta = '/') =>
    render(
      <MemoryRouter initialEntries={[ruta]}>
        <FranjaInstalar />
      </MemoryRouter>,
    )
  const franja = () => screen.queryByRole('complementary', { name: 'Instalar Akampar' })
  const permitirInstalar = (outcome: 'accepted' | 'dismissed') => {
    const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & Record<string, unknown>
    e.prompt = vi.fn().mockResolvedValue(undefined)
    e.userChoice = Promise.resolve({ outcome })
    act(() => {
      window.dispatchEvent(e)
    })
    return e
  }

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('en Android sale cuando se puede instalar y abre el diálogo nativo', async () => {
    con(ANDROID)
    inst.capturarInstalacion()
    montar()
    expect(franja()).toBeNull()
    const e = permitirInstalar('accepted')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Instalar' })))
    expect(e.prompt).toHaveBeenCalledOnce()
    expect(franja()).toBeNull()
    expect(inst.franjaPospuesta()).toBe(false)
  })

  it('si no acepta o la cierra, vuelve a los siete días', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    con(ANDROID)
    inst.capturarInstalacion()
    const primera = montar()
    permitirInstalar('dismissed')
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Instalar' })))
    expect(inst.franjaPospuesta()).toBe(true)
    primera.unmount()
    inst._reiniciar() // otra visita
    expect(inst.franjaPospuesta()).toBe(true)
    vi.setSystemTime(Date.now() + 7 * 24 * 60 * 60 * 1000)
    expect(inst.franjaPospuesta()).toBe(false)
  })

  it('en iPhone explica cómo agregarla y se puede cerrar', () => {
    con(IPHONE)
    montar()
    expect(screen.getByText(/Agregar a inicio/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Instalar' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(franja()).toBeNull()
  })

  it('si en iPhone llega desde el botón de la landing sale aunque la hubiera cerrado', () => {
    con(IPHONE)
    inst.posponerFranja()
    montar('/?instalar=1')
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    expect(franja()).toBeNull()
  })

  it('no sale en computador, dentro de otra app ni ya instalada', () => {
    inst.capturarInstalacion()
    const APP_DE_GOOGLE = IPHONE.replace('Version/18.0', 'GSA/340.0')
    for (const agente of [EN_OTRA_APP, APP_DE_GOOGLE, ESCRITORIO]) { // en iPhone nunca llega el aviso del navegador
      con(agente)
      const vista = montar()
      if (agente === ESCRITORIO) permitirInstalar('accepted')
      expect(franja()).toBeNull()
      vista.unmount()
    }
    con(IPHONE)
    instalada()
    montar()
    expect(franja()).toBeNull()
  })

  it('sin almacenamiento se recuerda mientras siga abierta', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('sin almacenamiento')
    })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('sin almacenamiento')
    })
    expect(inst.franjaPospuesta()).toBe(false)
    inst.posponerFranja()
    expect(inst.franjaPospuesta()).toBe(true)
  })
})
