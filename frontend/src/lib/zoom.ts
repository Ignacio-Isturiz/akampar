/** Cálculos del zoom de fotos: la lupa con ratón y el pellizco en el visor. Sin DOM, para probarlos. */

type Tamano = { width: number; height: number }
type Punto = { x: number; y: number }

export type Lupa = {
  /** Rectángulo de la lupa, relativo al marco de la foto. */
  lupa: { x: number; y: number; ancho: number; alto: number }
  /** Foto ampliada dentro del cuadro de zoom: tamaño y desplazamiento. */
  lienzo: { ancho: number; alto: number; x: number; y: number }
}

/** Cuántas veces se amplía la foto en el cuadro de zoom. */
export const AUMENTO = 2.5

/** Acota v a [min, max]; `|| 0` evita devolver -0. */
const entre = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v)) || 0

/**
 * La lupa mide lo que cabe del cuadro de zoom dividido por el aumento, centrada en el cursor y sin
 * salirse del marco; el lienzo es el marco ampliado, movido para mostrar justo lo que cubre la lupa.
 */
export function lupa(cursor: Punto, marco: Tamano, panel: Tamano, aumento = AUMENTO): Lupa {
  const ancho = Math.min(marco.width, panel.width / aumento)
  const alto = Math.min(marco.height, panel.height / aumento)
  const x = entre(cursor.x - ancho / 2, 0, marco.width - ancho)
  const y = entre(cursor.y - alto / 2, 0, marco.height - alto)
  return {
    lupa: { x, y, ancho, alto },
    lienzo: { ancho: marco.width * aumento, alto: marco.height * aumento, x: -x * aumento, y: -y * aumento },
  }
}

export const ESCALA_MAX = 4
/** Ampliación al tocar dos veces. */
export const ESCALA_DOBLE = 2.5

export type Vista = { escala: number; x: number; y: number }
export const VISTA_INICIAL: Vista = { escala: 1, x: 0, y: 0 }

/**
 * Mantiene la foto ampliada dentro de su caja (origen de la transformación en el centro):
 * no deja ver bordes vacíos al arrastrar y vuelve al centro al quedar en escala 1.
 */
export function limitar(v: Vista, caja: Tamano): Vista {
  const escala = entre(v.escala, 1, ESCALA_MAX)
  const mx = ((escala - 1) * caja.width) / 2
  const my = ((escala - 1) * caja.height) / 2
  return { escala, x: entre(v.x, -mx, mx), y: entre(v.y, -my, my) }
}

export const distancia = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y)

/**
 * Doble toque: si está ampliada vuelve a 1; si no, amplía dejando bajo el dedo el punto tocado.
 * `punto` es relativo al centro de la caja.
 */
export function alternarDoble(v: Vista, punto: Punto, caja: Tamano): Vista {
  if (v.escala > 1) return VISTA_INICIAL
  return limitar({ escala: ESCALA_DOBLE, x: -punto.x * (ESCALA_DOBLE - 1), y: -punto.y * (ESCALA_DOBLE - 1) }, caja)
}

/** Pellizco: escala según cuánto se separaron los dedos, manteniendo el desplazamiento proporcional. */
export function pellizcar(inicio: Vista, distInicio: number, distAhora: number, caja: Tamano): Vista {
  const escala = entre(inicio.escala * (distAhora / Math.max(1, distInicio)), 1, ESCALA_MAX)
  const k = escala / inicio.escala
  return limitar({ escala, x: inicio.x * k, y: inicio.y * k }, caja)
}
