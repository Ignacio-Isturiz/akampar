import type { ReactNode } from 'react'
import { Paisaje } from './Iconos'

type Props = { icono: ReactNode; titulo: string; nota?: string }

/** Arriba de cada sección: icono, título y el paisaje de montañas y pinos. */
export function Encabezado({ icono, titulo, nota }: Readonly<Props>) {
  return (
    <header className="encabezado">
      <span className="encabezado__icono">{icono}</span>
      <div className="encabezado__texto">
        <h1>{titulo}</h1>
        {nota && <p className="nota">{nota}</p>}
      </div>
      <Paisaje />
    </header>
  )
}
