import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Galeria } from './Galeria'

const FOTOS = ['https://cdn/a.jpg', 'https://cdn/b.jpg', 'https://cdn/c.jpg']

function puntero(el: Element, tipo: string, x: number, y: number, tipoPuntero = 'mouse') {
  const e = new MouseEvent(tipo, { bubbles: true, clientX: x, clientY: y, button: 0 })
  Object.defineProperties(e, { pointerType: { value: tipoPuntero }, pointerId: { value: 1 } })
  fireEvent(el, e)
}

const rect = (width: number, height: number) => () =>
  ({ left: 0, top: 0, width, height, right: width, bottom: height, x: 0, y: 0, toJSON: () => ({}) }) as DOMRect

function montar(conRaton = false) {
  vi.stubGlobal('matchMedia', () => ({ matches: conRaton, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  const raiz = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'root' }))
  const r = render(<Galeria fotos={FOTOS} titulo="Mouse" controles={<button type="button">Favorito</button>} />, { container: raiz })
  const ampliar = () => screen.getByRole('button', { name: /^Ampliar foto/ })
  return { ...r, ampliar, raiz }
}

beforeEach(() => {
  HTMLElement.prototype.getBoundingClientRect = rect(500, 450)
})
afterEach(() => {
  cleanup()
  document.getElementById('root')?.remove()
})

describe('Galeria', () => {
  it('las miniaturas cambian la foto', () => {
    const { ampliar } = montar()
    fireEvent.click(screen.getByRole('button', { name: 'Ver foto 3' }))
    expect(ampliar().getAttribute('aria-label')).toBe('Ampliar foto 3 de 3')
    expect(screen.getByRole('img', { name: 'Mouse, foto 3 de 3' })).toBeTruthy()
  })

  it('deslizar cambia de foto (y da la vuelta) sin abrir el visor', () => {
    const { ampliar } = montar()
    puntero(ampliar(), 'pointerdown', 300, 200, 'touch')
    puntero(ampliar(), 'pointerup', 150, 210, 'touch')
    fireEvent.click(ampliar())
    expect(ampliar().getAttribute('aria-label')).toBe('Ampliar foto 2 de 3')
    expect(screen.queryByRole('dialog')).toBeNull()

    puntero(ampliar(), 'pointerdown', 100, 200, 'touch')
    puntero(ampliar(), 'pointerup', 200, 200, 'touch')
    puntero(ampliar(), 'pointerdown', 100, 200, 'touch')
    puntero(ampliar(), 'pointerup', 200, 200, 'touch')
    expect(ampliar().getAttribute('aria-label')).toBe('Ampliar foto 3 de 3')
  })

  it('con ratón muestra la lupa y el cuadro de zoom; al salir se esconden', () => {
    const { ampliar, container } = montar(true)
    puntero(ampliar(), 'pointermove', 250, 225)
    const lupa = container.querySelector<HTMLElement>('.galeria__lupa')
    expect(lupa?.style.width).toBe('200px')
    expect(container.querySelector('.galeria__zoom--visible img')?.getAttribute('src')).toBe(FOTOS[0])

    fireEvent.pointerLeave(ampliar())
    expect(container.querySelector('.galeria__lupa')).toBeNull()
    expect(container.querySelector('.galeria__zoom--visible')).toBeNull()
  })

  it('en táctil no hay lupa', () => {
    const { ampliar, container } = montar(false)
    puntero(ampliar(), 'pointermove', 250, 225, 'touch')
    expect(container.querySelector('.galeria__lupa')).toBeNull()
  })

  it('tocar la foto abre el visor en esa foto; Escape lo cierra y devuelve el foco', () => {
    const { ampliar, raiz } = montar()
    fireEvent.click(screen.getByRole('button', { name: 'Ver foto 2' }))
    ampliar().focus()
    fireEvent.click(ampliar())

    const visor = screen.getByRole('dialog', { name: 'Fotos de Mouse' })
    expect(within(visor).getByText('2 / 3')).toBeTruthy()
    expect(raiz.inert).toBe(true)
    expect(document.activeElement).toBe(within(visor).getByRole('button', { name: 'Cerrar fotos' }))

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(raiz.inert).toBe(false)
    expect(document.activeElement).toBe(ampliar())
  })

  it('en el visor las flechas, el teclado y las miniaturas cambian de foto y la galería lo recuerda', () => {
    const { ampliar } = montar()
    fireEvent.click(ampliar())
    const visor = screen.getByRole('dialog')
    fireEvent.click(within(visor).getByRole('button', { name: 'Foto siguiente' }))
    expect(within(visor).getByText('2 / 3')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(within(visor).getByText('3 / 3')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'ArrowRight' })
    expect(within(visor).getByText('1 / 3')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'ArrowLeft' })
    fireEvent.click(within(visor).getByRole('button', { name: 'Foto anterior' }))
    expect(within(visor).getByText('2 / 3')).toBeTruthy()
    fireEvent.click(within(visor).getByRole('button', { name: 'Ver foto 1' }))
    expect(within(visor).getByText('1 / 3')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Enter' })

    fireEvent.click(within(visor).getByRole('button', { name: 'Ver foto 3' }))
    fireEvent.click(within(visor).getByRole('button', { name: 'Cerrar fotos' }))
    expect(ampliar().getAttribute('aria-label')).toBe('Ampliar foto 3 de 3')
  })

  it('tocar fuera de la ventana cierra el visor; tocar dentro no', () => {
    const { ampliar } = montar()
    fireEvent.click(ampliar())
    fireEvent.click(screen.getByRole('dialog'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    fireEvent.click(document.querySelector('.visor') as Element)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('con una sola foto no hay miniaturas ni flechas', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }))
    render(<Galeria fotos={[FOTOS[0]]} titulo="Mouse" />)
    expect(screen.queryByRole('button', { name: /Ver foto/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ampliar foto 1 de 1' }))
    expect(screen.queryByRole('button', { name: 'Foto siguiente' })).toBeNull()
  })
})
