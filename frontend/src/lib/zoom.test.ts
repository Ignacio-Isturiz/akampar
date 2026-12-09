import { describe, expect, it } from 'vitest'
import { alternarDoble, AUMENTO, ESCALA_DOBLE, ESCALA_MAX, limitar, lupa, pellizcar, VISTA_INICIAL } from './zoom'

const marco = { width: 500, height: 450 }
const panel = { width: 400, height: 450 }

describe('lupa', () => {
  it('mide el cuadro de zoom dividido por el aumento y se centra en el cursor', () => {
    const r = lupa({ x: 250, y: 225 }, marco, panel)
    expect(r.lupa).toEqual({ x: 250 - 80, y: 225 - 90, ancho: 400 / AUMENTO, alto: 450 / AUMENTO })
    expect(r.lienzo).toEqual({ ancho: 500 * AUMENTO, alto: 450 * AUMENTO, x: -170 * AUMENTO, y: -135 * AUMENTO })
  })

  it('no se sale del marco en las esquinas', () => {
    expect(lupa({ x: 0, y: 0 }, marco, panel).lupa).toMatchObject({ x: 0, y: 0 })
    const r = lupa({ x: 500, y: 450 }, marco, panel)
    expect(r.lupa.x + r.lupa.ancho).toBe(500)
    expect(r.lupa.y + r.lupa.alto).toBe(450)
  })

  it('con un cuadro muy grande la lupa no supera el marco', () => {
    const r = lupa({ x: 10, y: 10 }, { width: 100, height: 100 }, { width: 1000, height: 1000 })
    expect(r.lupa).toMatchObject({ x: 0, y: 0, ancho: 100, alto: 100 })
  })
})

const caja = { width: 300, height: 400 }

describe('limitar', () => {
  it('a escala 1 la foto queda centrada', () => {
    expect(limitar({ escala: 1, x: 80, y: -50 }, caja)).toEqual(VISTA_INICIAL)
  })

  it('no deja arrastrar más allá del borde', () => {
    expect(limitar({ escala: 2, x: 999, y: -999 }, caja)).toEqual({ escala: 2, x: 150, y: -200 })
  })

  it('acota la escala entre 1 y el máximo', () => {
    expect(limitar({ escala: 0.3, x: 0, y: 0 }, caja).escala).toBe(1)
    expect(limitar({ escala: 9, x: 0, y: 0 }, caja).escala).toBe(ESCALA_MAX)
  })
})

describe('alternarDoble', () => {
  it('amplía dejando bajo el dedo el punto tocado', () => {
    const v = alternarDoble(VISTA_INICIAL, { x: 40, y: -20 }, caja)
    expect(v).toEqual({ escala: ESCALA_DOBLE, x: -40 * (ESCALA_DOBLE - 1), y: 20 * (ESCALA_DOBLE - 1) })
  })

  it('si ya estaba ampliada vuelve al inicio', () => {
    expect(alternarDoble({ escala: 2, x: 10, y: 10 }, { x: 0, y: 0 }, caja)).toEqual(VISTA_INICIAL)
  })
})

describe('pellizcar', () => {
  it('escala según la separación de los dedos', () => {
    expect(pellizcar(VISTA_INICIAL, 100, 200, caja)).toEqual({ escala: 2, x: 0, y: 0 })
  })

  it('juntar los dedos no baja de 1', () => {
    expect(pellizcar({ escala: 2, x: 50, y: 0 }, 200, 50, caja)).toEqual(VISTA_INICIAL)
  })

  it('mantiene el desplazamiento proporcional', () => {
    expect(pellizcar({ escala: 2, x: 40, y: -20 }, 100, 150, caja)).toEqual({ escala: 3, x: 60, y: -30 })
  })

  it('aguanta una distancia inicial de 0', () => {
    expect(pellizcar(VISTA_INICIAL, 0, 2, caja).escala).toBe(2)
  })
})
