import { describe, expect, it } from 'vitest'
import { consultaDe, contarActivos, escribirBusqueda, fichasActivas, FILTROS_VACIOS, leerBusqueda, ordenesPara } from './busqueda'

const leer = (texto: string, ciudad?: string) => leerBusqueda(new URLSearchParams(texto), ciudad)

describe('búsqueda en la dirección', () => {
  it('sin nada: todo vacío y lo más reciente primero', () => {
    expect(leer('')).toEqual({ q: '', orden: 'recientes', filtros: FILTROS_VACIOS })
  })

  it('con texto el orden por defecto es «relevantes»', () => {
    expect(leer('q=carpa').orden).toBe('relevantes')
    expect(leer('q=carpa&orden=menor').orden).toBe('menor')
    // «relevantes» sin texto no tiene sentido; un orden desconocido tampoco.
    expect(leer('orden=relevantes').orden).toBe('recientes')
    expect(leer('orden=raro').orden).toBe('recientes')
  })

  it('lee todos los filtros y descarta lo inválido', () => {
    const { filtros } = leer(
      'categoria=ciclismo&subcategoria=ciclismo-bicicletas&min=100&max=abc&estados=Usado,Roto&ciudad=Cali' +
        '&colores=Negro,Fucsia&atr=marca:trek|gw&atr=marca:giro&atr=talla:m&atr=malo&atr=:x&ofertas=1&envio=0',
    )
    expect(filtros).toEqual({
      min: 100,
      max: null,
      estados: ['Usado'],
      categoria: 'ciclismo',
      subcategoria: 'ciclismo-bicicletas',
      ciudad: 'Cali',
      colores: ['Negro'],
      atributos: { marca: ['trek', 'gw', 'giro'], talla: ['m'] },
      ofertas: true,
      envio: false,
    })
  })

  it('una subcategoría sin categoría no cuenta y los alias de categoría se traducen', () => {
    expect(leer('subcategoria=ciclismo-bicicletas').filtros.subcategoria).toBe('')
    expect(leer('categoria=camping').filtros.categoria).toBe('montana-y-camping')
  })

  it('«cerca de ti» usa la ciudad de la persona', () => {
    expect(leer('cerca=1', 'Medellín').filtros.ciudad).toBe('Medellín')
    expect(leer('cerca=1').filtros.ciudad).toBe('')
  })

  it('escribir y volver a leer da lo mismo', () => {
    const busqueda = leer('q=bici&orden=mayor&categoria=ciclismo&subcategoria=s&min=1&max=2&estados=Usado&ciudad=Cali&colores=Rojo&atr=marca:trek|gw&ofertas=1&envio=1')
    expect(leer(escribirBusqueda(busqueda).toString())).toEqual(busqueda)
  })

  it('no escribe el orden por defecto ni lo vacío', () => {
    expect(escribirBusqueda({ q: 'bici', orden: 'relevantes', filtros: FILTROS_VACIOS }).toString()).toBe('q=bici')
    expect(escribirBusqueda({ q: '', orden: 'recientes', filtros: { ...FILTROS_VACIOS, subcategoria: 'x', atributos: { marca: [] } } }).toString()).toBe('')
  })

  it('arma la consulta al API con conteos', () => {
    const c = consultaDe(leer('q=bici&colores=Rojo&atr=marca:trek'))
    expect(c).toMatchObject({ q: 'bici', orden: 'relevantes', colores: ['Rojo'], atributos: { marca: ['trek'] }, facetas: true })
  })

  it('ofrece «Más relevantes» solo con texto', () => {
    expect(ordenesPara('').map((o) => o.valor)).not.toContain('relevantes')
    expect(ordenesPara('bici')[0].valor).toBe('relevantes')
  })
})

describe('filtros puestos', () => {
  const filtros = leer('categoria=ciclismo&subcategoria=s&atr=marca:trek&colores=Rojo&ciudad=Cali&min=5&estados=Usado&ofertas=1&envio=1').filtros
  const nombres = (grupo: string, valor: string) => `${grupo}=${valor}`

  it('cuenta cada grupo una vez y cada dato de ficha por separado', () => {
    expect(contarActivos(filtros)).toBe(9)
    expect(contarActivos(FILTROS_VACIOS)).toBe(0)
  })

  it('cada ficha se quita sola; quitar la categoría quita también subcategoría y datos de ficha', () => {
    const fichas = fichasActivas(filtros, nombres)
    expect(fichas.map((f) => f.texto)).toEqual([
      'categoria=ciclismo', 'subcategoria=s', 'marca=trek', 'Rojo', 'Cali', 'Desde $5', 'Usado', 'Acepta ofertas', 'Con envío',
    ])
    const sinCategoria = fichas[0].quitar(filtros)
    expect(sinCategoria).toMatchObject({ categoria: '', subcategoria: '', atributos: {}, colores: ['Rojo'] })
    for (const ficha of fichas.slice(1)) expect(contarActivos(ficha.quitar(filtros))).toBe(8)
  })

  it('el precio se describe según los límites puestos', () => {
    const precio = (min: number | null, max: number | null) => fichasActivas({ ...FILTROS_VACIOS, min, max }, nombres)[0].texto
    expect(precio(1000, 2000)).toBe('$1.000 – $2.000')
    expect(precio(null, 2000)).toBe('Hasta $2.000')
  })
})
