import { useState } from 'react'
import { STORE_LINKS } from '../config'
import { img } from '../images'
import { IconApple, IconGooglePlay, IconPhoneInstall } from './Icons'
import { InstallDialog } from './InstallDialog'

type Tienda = 'appStore' | 'googlePlay'

const TIENDAS: Record<Tienda, { nombre: string; arriba: string; abajo: string; Icono: typeof IconApple }> = {
  appStore: { nombre: 'App Store', arriba: 'Descárgala en', abajo: 'App Store', Icono: IconApple },
  googlePlay: { nombre: 'Google Play', arriba: 'Disponible en', abajo: 'Google Play', Icono: IconGooglePlay },
}

export function DownloadCta() {
  const [instalar, setInstalar] = useState(false)
  const [aviso, setAviso] = useState('')

  return (
    <section id="descargar" className="seccion descargar" aria-labelledby="descargar-titulo">
      <div className="contenedor">
        <div className="descargar__caja">
          <div className="descargar__texto">
            <h2 id="descargar-titulo">Tu próxima aventura empieza con lo que alguien ya no usa</h2>
            <p>Descarga Akampar y publica tu primer artículo hoy.</p>

            <div className="insignias">
              {(Object.keys(TIENDAS) as Tienda[]).map((t) => {
                const { nombre, arriba, abajo, Icono } = TIENDAS[t]
                const contenido = (
                  <>
                    <Icono className="insignia__icono" />
                    <span>
                      <small>{arriba}</small>
                      <strong>{abajo}</strong>
                    </span>
                  </>
                )
                const url = STORE_LINKS[t]
                return url ? (
                  <a key={t} href={url} className="insignia" rel="noopener">
                    {contenido}
                  </a>
                ) : (
                  <button
                    key={t}
                    type="button"
                    className="insignia"
                    aria-describedby="aviso-tiendas"
                    onClick={() => setAviso(`Muy pronto en ${nombre}. Mientras tanto, instala Akampar como app web.`)}
                  >
                    {contenido}
                  </button>
                )
              })}

              <button type="button" className="insignia insignia--pwa" onClick={() => setInstalar(true)}>
                <IconPhoneInstall className="insignia__icono" />
                <span>
                  <small>Instálala ya como</small>
                  <strong>App web</strong>
                </span>
              </button>
            </div>
            <p id="aviso-tiendas" className="descargar__aviso" aria-live="polite">
              {aviso}
            </p>
          </div>

          <div className="descargar__arte" aria-hidden>
            <img className="arte arte--pesca" src={img.iconPesca} alt="" loading="lazy" width={260} height={260} />
            <img className="arte arte--carpa" src={img.iconCarpa} alt="" loading="lazy" width={260} height={260} />
            <img className="arte arte--bici" src={img.iconBici} alt="" loading="lazy" width={360} height={360} />
            <img className="arte arte--botas" src={img.iconBotas} alt="" loading="lazy" width={260} height={260} />
            <img className="arte arte--kayak" src={img.iconKayak} alt="" loading="lazy" width={260} height={260} />
          </div>
        </div>
      </div>

      <InstallDialog abierto={instalar} onCerrar={() => setInstalar(false)} />
    </section>
  )
}
