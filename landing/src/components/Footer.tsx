import { CONTACT_EMAIL, SOCIAL } from '../config'
import { IconFacebook, IconInstagram, IconTikTok, IconYouTube } from './Icons'
import { Logo } from './Logo'

const ICONOS = {
  Instagram: IconInstagram,
  TikTok: IconTikTok,
  Facebook: IconFacebook,
  YouTube: IconYouTube,
} as const

export function Footer() {
  return (
    <footer className="pie">
      <div className="contenedor pie__fila">
        <a href="/" aria-label="Akampar, inicio">
          <Logo />
        </a>
        <nav aria-label="Legal y contacto" className="pie__enlaces">
          <a href="/terminos">Términos</a>
          <a href="/privacidad">Privacidad</a>
          <a href="/tratamiento-datos">Tratamiento de datos</a>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </nav>
        <ul className="pie__redes" aria-label="Redes sociales">
          {SOCIAL.map(({ name, url }) => {
            const Icono = ICONOS[name]
            return (
              <li key={name}>
                {url ? (
                  <a href={url} rel="noopener" aria-label={name}>
                    <Icono />
                  </a>
                ) : (
                  <span title={`${name}: próximamente`}>
                    <Icono />
                    <span className="sr-only">{name} (próximamente)</span>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        <p className="pie__copy">© 2026 Akampar · Hecho en Colombia</p>
      </div>
    </footer>
  )
}
