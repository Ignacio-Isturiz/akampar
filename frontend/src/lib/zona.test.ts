import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CIUDADES_PRINCIPALES, centroDe, lugaresConocidos } from '../data/lugares'
import * as z from './zona'

const LAURELES: z.ZonaBusqueda = { lat: 6.2447, lon: -75.591, nombre: 'Laureles', origen: 'lugar' }
const SALENTO = { lat: 4.6376, lon: -75.5709, nombre: 'Salento' }

beforeEach(() => {
  localStorage.clear()
  z.recargarZona()
})

describe('zona de búsqueda', () => {
  it('empieza sin zona y con el radio máximo', () => {
    expect(z.estadoZona()).toEqual({ zona: null, propia: null, explorando: false, radio: 5 })
  })

  it('recuerda la zona y el radio en el dispositivo', () => {
    z.elegirZona(LAURELES)
    z.elegirRadio(3)
    z.recargarZona()
    expect(z.estadoZona()).toMatchObject({ zona: LAURELES, radio: 3 })
  })

  it('explorar otro lugar no cambia la zona propia ni se guarda', () => {
    z.elegirZona(LAURELES)
    z.explorar(SALENTO)
    expect(z.estadoZona()).toMatchObject({ zona: { nombre: 'Salento' }, propia: LAURELES, explorando: true })
    z.recargarZona()
    expect(z.estadoZona().zona).toEqual(LAURELES)
    z.explorar(SALENTO)
    z.dejarDeExplorar()
    expect(z.estadoZona().explorando).toBe(false)
  })

  it('se puede borrar todo', () => {
    z.elegirZona(LAURELES)
    z.borrarZona()
    z.recargarZona()
    expect(z.estadoZona().zona).toBeNull()
  })

  it('ignora lo guardado si está dañado', () => {
    localStorage.setItem('akampar-zona', '{"zona":{"lat":"x"},"radio":50}')
    z.recargarZona()
    expect(z.estadoZona()).toMatchObject({ zona: null, radio: 5 })
    localStorage.setItem('akampar-zona', 'no es json')
    z.recargarZona()
    expect(z.estadoZona().zona).toBeNull()
  })

  it('sigue funcionando si el navegador no deja guardar', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('lleno')
    })
    z.elegirZona(LAURELES)
    expect(z.estadoZona().zona).toEqual(LAURELES)
  })

  it('el aviso de ubicación se pospone un día', () => {
    z.posponerAviso(1000)
    expect(z.avisoPospuesto(2000)).toBe(true)
    expect(z.avisoPospuesto(1000 + 25 * 60 * 60 * 1000)).toBe(false)
  })

  it('manda al servidor solo una posición aproximada', () => {
    expect(z.cabeceraDeZona({ lat: 6.2447123, lon: -75.5910456 })).toEqual({ 'X-Akampar-Zona': '6.245,-75.591' })
  })
})

describe('distancias', () => {
  it.each([
    [0.4, 'Menos de 1 km'],
    [1, '~1 km'],
    [3.4, '~3 km'],
    [12.4, '~10 km'],
    [13, '~15 km'],
    [54, '~50 km'],
    [246, '~250 km'],
  ])('%s km se muestra como %s', (km, texto) => {
    expect(z.textoDistancia(km)).toBe(texto)
  })

  it('la tarjeta muestra el barrio y la distancia solo si hay desde dónde medir', () => {
    const tarjeta = { ciudad: 'Medellín', barrio: 'Belén', zona: { lat: 6.2297, lon: -75.6037 } }
    expect(z.lineaDeLugar(tarjeta, LAURELES)).toBe('Belén · ~2 km')
    expect(z.lineaDeLugar(tarjeta, null)).toBe('Belén')
    expect(z.lineaDeLugar({ ciudad: 'Medellín' }, LAURELES)).toBe('Medellín')
  })

  it('sabe cuándo algo queda fuera del radio máximo', () => {
    const lejos = { ciudad: 'Salento', zona: SALENTO }
    expect(z.quedaLejos(lejos, LAURELES)).toBe(true)
    expect(z.quedaLejos(lejos, null)).toBe(false)
    expect(z.quedaLejos({ ciudad: 'Medellín', zona: LAURELES }, LAURELES)).toBe(false)
  })
})

describe('lugares conocidos', () => {
  it('encuentra el centro de una ciudad escrita de varias formas', () => {
    expect(centroDe('medellin')?.nombre).toBe('Medellín')
    expect(centroDe('Medellín')).toEqual(centroDe('MEDELLIN'))
    expect(centroDe('salento')?.nombre).toBe('Salento')
    expect(centroDe('Ciudad Gótica')).toBeNull()
    expect(centroDe(undefined)).toBeNull()
  })

  it('ofrece ciudades de un toque y coincidencias al escribir', () => {
    expect(CIUDADES_PRINCIPALES.map((c) => c.nombre)).toContain('Bogotá')
    expect(lugaresConocidos('guat').map((l) => l.nombre)).toEqual(['Guatapé'])
    expect(lugaresConocidos('san g').filter((l) => l.nombre === 'San Gil')).toHaveLength(1)
    expect(lugaresConocidos('  ')).toEqual([])
  })
})
