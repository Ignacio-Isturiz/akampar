import { describe, expect, it } from 'vitest'
import { dia, frase, hora, porDia } from './movimientos'

const base = { id: 1, objetoId: 'x', creadaEn: '2026-01-02T12:00:00', titulo: '', usuario: 'Ana' }

describe('frases de la actividad', () => {
  it('dice quién, qué y sobre qué, sin códigos internos', () => {
    expect(frase({ ...base, accion: 'suspender_usuario', titulo: 'Beto' })).toEqual({
      quien: 'Ana',
      hizo: 'suspendió la cuenta de',
      sobre: 'Beto',
      tipo: 'Cuentas',
    })
    expect(frase({ ...base, accion: 'crear_categoria', titulo: 'Escalada' }).sobre).toBe('«Escalada»')
    expect(frase({ ...base, accion: 'ingreso', titulo: 'Ana' }).sobre).toBe('')
    expect(frase({ ...base, accion: 'quitar_foto_perfil', titulo: 'Beto' })).toMatchObject({ hizo: 'quitó la foto de perfil de', sobre: 'Beto', tipo: 'Cuentas' })
    expect(frase({ ...base, accion: 'editar', titulo: 'Carpa' })).toMatchObject({ hizo: 'editó', tipo: 'Publicaciones' })
  })
  it('explica lo que ya no existe y lo hecho por consola', () => {
    expect(frase({ ...base, accion: 'eliminar_usuario' })).toMatchObject({ hizo: 'eliminó una cuenta', sobre: '' })
    expect(frase({ ...base, accion: 'suspender_usuario' }).sobre).toBe('alguien que ya no tiene cuenta')
    expect(frase({ ...base, accion: 'editar_publicacion' }).sobre).toBe('(ya no existe)')
    expect(frase({ ...base, accion: 'nombrar_admin_consola', usuario: null }).quien).toBe('El servidor (consola)')
    expect(frase({ ...base, accion: 'publicar', usuario: null }).quien).toBe('Una cuenta eliminada')
    expect(frase({ ...base, accion: 'algo_nuevo' })).toMatchObject({ hizo: 'algo nuevo', tipo: null })
  })
})

describe('fechas', () => {
  const hoy = new Date('2026-01-02T18:00:00')
  it('nombra hoy, ayer y la fecha', () => {
    expect(dia('2026-01-02T08:00:00', hoy)).toBe('Hoy')
    expect(dia('2026-01-01T23:00:00', hoy)).toBe('Ayer')
    expect(dia('2025-12-20T10:00:00', hoy)).toMatch(/2025/)
    expect(hora('2026-01-02T08:05:00')).toMatch(/8:05/)
  })
  it('agrupa los registros seguidos del mismo día', () => {
    const lista = ['2026-01-02T10:00:00', '2026-01-02T09:00:00', '2026-01-01T09:00:00'].map((creadaEn, id) => ({
      ...base,
      accion: 'ingreso',
      id,
      creadaEn,
    }))
    expect(porDia(lista, hoy).map(([nombre, items]) => [nombre, items.length])).toEqual([
      ['Hoy', 2],
      ['Ayer', 1],
    ])
  })
})
