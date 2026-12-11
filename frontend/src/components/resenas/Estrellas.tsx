import { formatoEstrellas, textoEstrellas } from '../../lib/resenas'
import { IconStar } from '../Icons'

const CINCO = [1, 2, 3, 4, 5]

/** Dos filas iguales: la de color se recorta según la nota, así se ven las medias. */
function Filas({ valor }: Readonly<{ valor: number }>) {
  return (
    <>
      <span className="estrellas__fila">
        {CINCO.map((n) => (
          <IconStar key={n} />
        ))}
      </span>
      <span className="estrellas__fila estrellas__fila--llenas" style={{ width: `${(valor / 5) * 100}%` }}>
        {CINCO.map((n) => (
          <IconStar key={n} />
        ))}
      </span>
    </>
  )
}

/** Una nota ya puesta (o un promedio). */
export function Estrellas({ valor }: Readonly<{ valor: number }>) {
  return (
    <span className="estrellas" role="img" aria-label={textoEstrellas(valor)}>
      <Filas valor={valor} />
    </span>
  )
}

/**
 * Elegir de 0 a 5 de media en media. Es un control deslizante invisible sobre las estrellas: se toca o
 * se arrastra, y con teclado o lector de pantalla se usa como cualquier deslizante.
 */
export function SelectorEstrellas({ valor, alCambiar }: Readonly<{ valor: number | null; alCambiar: (valor: number) => void }>) {
  const elegir = (e: { currentTarget: HTMLInputElement }) => alCambiar(Number(e.currentTarget.value))
  return (
    <div className="estrellas-elegir">
      <span className="estrellas estrellas--grandes">
        <Filas valor={valor ?? 0} />
        <input
          type="range"
          min={0}
          max={5}
          step={0.5}
          value={valor ?? 0}
          aria-label="Tu calificación"
          aria-valuetext={valor === null ? 'Sin calificar' : textoEstrellas(valor)}
          onChange={elegir}
          // Un toque que no mueve el control (poner cero) no dispara `onChange`.
          onClick={elegir}
        />
      </span>
      <output>{valor === null ? 'Toca las estrellas' : `${formatoEstrellas(valor)} de 5`}</output>
    </div>
  )
}
