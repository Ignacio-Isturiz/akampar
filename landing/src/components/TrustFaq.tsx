import { useId, useState } from 'react'
import { STATS } from '../config'
import { FAQ } from '../faq'
import { IconCheckCircle, IconPlus, IconStar, IconUser } from './Icons'


export function TrustFaq() {
  return (
    <section className="seccion confianza" aria-labelledby="confianza-titulo">
      <div className="contenedor confianza__grid">
        <div id="confianza">
          <span className="eyebrow">Compra con confianza</span>
          <h2 id="confianza-titulo" className="titulo-seccion">
            Hecho para negociar tranquilo
          </h2>

          <div className="confianza__tarjetas">
            <article className="tarjeta-conf tarjeta-conf--bosque">
              <h3>Perfiles verificados</h3>
              <p>Teléfono y correo confirmados antes de publicar.</p>
              <div className="tarjeta-conf__perfil" aria-hidden>
                <div className="tarjeta-conf__nombre">
                  <IconUser />
                  <strong>Juan Pérez</strong>
                </div>
                <span>
                  <IconCheckCircle /> Teléfono verificado
                </span>
                <span>
                  <IconCheckCircle /> Correo verificado
                </span>
              </div>
            </article>

            <article className="tarjeta-conf tarjeta-conf--arena">
              <p className="tarjeta-conf__nota">
                <strong>{STATS.calificacion}</strong>
                <span className="estrellas" role="img" aria-label="5 estrellas">
                  {Array.from({ length: 5 }, (_, i) => (
                    <IconStar key={i} />
                  ))}
                </span>
              </p>
              <h3>Valoraciones reales</h3>
              <p>Cada compra deja una calificación visible.</p>
            </article>

            <article className="tarjeta-conf tarjeta-conf--blanca">
              <span className="tarjeta-conf__burbuja" aria-hidden>
                ¿Sigue disponible?
              </span>
              <h3>Chat en la app</h3>
              <p>Negocia sin compartir tu número.</p>
            </article>
          </div>
        </div>

        <div id="preguntas">
          <span className="eyebrow">Preguntas frecuentes</span>
          <Faq />
        </div>
      </div>
    </section>
  )
}

function Faq() {
  const [abierta, setAbierta] = useState(0)
  const id = useId()

  return (
    <div className="faq">
      {FAQ.map((item, i) => {
        const open = abierta === i
        return (
          <div key={item.p} className={`faq__item${open ? ' faq__item--abierta' : ''}`}>
            <h3>
              <button
                type="button"
                className="faq__pregunta"
                aria-expanded={open}
                aria-controls={`${id}-r${i}`}
                id={`${id}-p${i}`}
                onClick={() => setAbierta(open ? -1 : i)}
              >
                {item.p}
                <span className="faq__icono" aria-hidden>
                  <IconPlus />
                </span>
              </button>
            </h3>
            <div id={`${id}-r${i}`} role="region" aria-labelledby={`${id}-p${i}`} className="faq__respuesta" hidden={!open}>
              <p>{item.r}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
