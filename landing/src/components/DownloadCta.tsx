import { useState } from 'react'
import { STORE_LINKS } from '../config'
import { img } from '../images'
import { instalarApp } from '../instalar'
import { IconApple, IconGooglePlay, IconPhoneInstall } from './Icons'

type Tienda = 'appStore' | 'googlePlay'

const TIENDAS: Record<Tienda, { nombre: string; arriba: string; abajo: string; Icono: typeof IconApple }> = {
  appStore: { nombre: 'App Store', arriba: 'Descárgala en', abajo: 'App Store', Icono: IconApple },
  googlePlay: { nombre: 'Google Play', arriba: 'Disponible en', abajo: 'Google Play', Icono: IconGooglePlay },
}

export function DownloadCta() {
  const [aviso, setAviso] = useState('')

  return (
    <section id="descargar" className="seccion descargar" aria-labelledby="descargar-titulo">
      <div className="contenedor">
        <div className="descargar__caja">
          <div className="descargar__texto">
            <h2 id="descargar-titulo">Tu próxima aventura empieza aquí</h2>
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
                    onClick={() => setAviso(`Muy pronto en ${nombre}. Mientras tanto, toca «Instalar».`)}
                  >
                    {contenido}
                  </button>
                )
              })}

              <button type="button" className="insignia insignia--pwa" onClick={() => void instalarApp()}>
                <IconPhoneInstall className="insignia__icono" />
                <span>
                  <strong>Instalar</strong>
                </span>
              </button>
            </div>
            <p id="aviso-tiendas" className="descargar__aviso" aria-live="polite">
              {aviso}
            </p>
          </div>

          <div className="descargar__arte" aria-hidden>
            <img className="arte arte--pesca" src={img.arteRunning} alt="" loading="lazy" width={360} height={284} />
            <img className="arte arte--carpa" src={img.arteMontana} alt="" loading="lazy" width={360} height={275} />
            <img className="arte arte--bici" src={img.arteCiclismo} alt="" loading="lazy" width={360} height={252} />
            <img className="arte arte--botas" src={img.arteFutbol} alt="" loading="lazy" width={359} height={189} />
            <img className="arte arte--kayak" src={img.arteAcuaticos} alt="" loading="lazy" width={360} height={275} />
          </div>
        </div>
      </div>

    </section>
  )
}
