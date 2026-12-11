import { iniciales } from '../lib/perfil'

type Props = { nombre: string; foto?: string | null; className?: string }

/**
 * Foto de perfil en un círculo; sin foto, las iniciales. Llena el contenedor que lo envuelve (que fija el
 * tamaño). Es decorativa: el nombre siempre aparece al lado en texto.
 */
export function Avatar({ nombre, foto, className = '' }: Readonly<Props>) {
  if (foto) return <img className={`avatar ${className}`} src={foto} alt="" width={512} height={512} loading="lazy" decoding="async" />
  return (
    <span className={`avatar avatar--iniciales ${className}`} aria-hidden>
      {iniciales(nombre)}
    </span>
  )
}
