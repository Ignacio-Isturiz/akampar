import { img } from '../images'
import {
  IconArrowLeft,
  IconArrowRight,
  IconCart,
  IconChat,
  IconCheckCircle,
  IconHeart,
  IconPin,
  IconSearch,
  IconShare,
  IconShield,
  IconTag,
  IconTruck,
  IconUser,
} from './Icons'

// Hexágono redondeado con puntas arriba y abajo (310 × 232 en el diseño), en coordenadas 0–1
const HEXAGONO =
  'M0.6051,0.0420 L0.9320,0.1728 Q1,0.2 1,0.2948 L1,0.7052 Q1,0.8 0.9320,0.8272 L0.6051,0.9580 Q0.5,1 0.3949,0.9580 L0.0680,0.8272 Q0,0.8 0,0.7052 L0,0.2948 Q0,0.2 0.0680,0.1728 L0.3949,0.0420 Q0.5,0 0.6051,0.0420 Z'

// Tarjeta «Ver colección»: hexágono aplanado (297 × 92 en el diseño)
const FORMA_TARJETA =
  'M188.33,3.70 L283.06,12.50 Q297,13.8 297,27.8 L297,43.04 Q297,57.04 283.37,60.25 L193.28,81.46 Q148.5,92 103.72,81.46 L13.63,60.25 Q0,57.04 0,43.04 L0,27.8 Q0,13.8 13.94,12.50 L108.67,3.70 Q148.5,0 188.33,3.70 Z'

/** Tres pantallas de la app (detalle, inicio y chat) dibujadas en HTML: nítidas y livianas. */
export function PhoneMockups() {
  return (
    <section className="telefonos" aria-labelledby="telefonos-titulo">
      <h2 id="telefonos-titulo" className="sr-only">
        Así se ve la app
      </h2>
      <p className="sr-only">
        Detalle de una bicicleta en venta, inicio con categorías y un chat donde se negocia el precio.
      </p>
      <svg width="0" height="0" className="telefonos__defs" aria-hidden>
        <clipPath id="m-hexagono" clipPathUnits="objectBoundingBox">
          <path d={HEXAGONO} />
        </clipPath>
      </svg>
      <div className="telefonos__fila" aria-hidden>
        <Telefono className="telefono--izq">
          <DetalleProducto />
        </Telefono>
        <Telefono className="telefono--centro">
          <Inicio />
        </Telefono>
        <Telefono className="telefono--der">
          <Chat />
        </Telefono>
      </div>
    </section>
  )
}

function Telefono({ className, children }: { className: string; children: React.ReactNode }) {
  return (
    <div className={`telefono ${className}`}>
      <div className="telefono__pantalla">{children}</div>
    </div>
  )
}

function DetalleProducto() {
  return (
    <div className="m-detalle">
      <div className="m-detalle__foto">
        <div className="m-barra">
          <span className="m-circulo">
            <IconArrowLeft />
          </span>
          <span className="m-barra__der">
            <span className="m-circulo">
              <IconShare />
            </span>
            <span className="m-circulo">
              <IconHeart />
            </span>
          </span>
        </div>
        <img src={img.prodBici} alt="" loading="lazy" width={300} height={200} />
        <span className="m-contador">1/5</span>
      </div>
      <div className="m-detalle__info">
        <small className="m-ruta">Ciclismo · Bicicletas</small>
        <strong className="m-titulo">Bicicleta MTB GW Zeta, talla M</strong>
        <div className="m-precio">
          $1.200.000 <span className="m-chip m-chip--arena">Negociable</span>
        </div>
        <small className="m-meta">Buen estado · Laureles, Medellín · 3 km</small>
        <div className="m-rasgos">
          <span>
            <IconTag />
            Acepta ofertas
          </span>
          <span>
            <IconShield />
            Vendedor verificado
          </span>
          <span>
            <IconTruck />
            Envío o entrega
          </span>
        </div>
        <div className="m-vendedor">
          <IconUser className="m-avatar" />
          <div>
            <strong>
              Juan Pérez <IconCheckCircle className="m-verificado" />
            </strong>
            <small>★ 4,8 (23) · 23 ventas</small>
          </div>
        </div>
        <div className="m-detalles">
          <strong>Detalles</strong>
          <dl>
            <dt>Marca</dt>
            <dd>GW</dd>
            <dt>Modelo</dt>
            <dd>XCR</dd>
            <dt>Talla</dt>
            <dd>M</dd>
            <dt>Rin</dt>
            <dd>29"</dd>
          </dl>
        </div>
        <div className="m-botones">
          <span className="m-btn m-btn--contorno">Hacer oferta</span>
          <span className="m-btn m-btn--bosque">
            <IconChat />
            Escribir al vendedor
          </span>
        </div>
      </div>
    </div>
  )
}

function Inicio() {
  return (
    <div className="m-inicio">
      <div className="m-inicio__barra">
        <span className="m-logo">
          <svg viewBox="0 0 40 16" aria-hidden>
            <path d="M2 15 15 2.5l5.5 5.3L24 4.6 38 15Z" fill="currentColor" />
          </svg>
          Akampar
        </span>
        <span className="m-inicio__iconos">
          <IconSearch />
          <span className="m-carrito">
            <IconCart />
            <b>2</b>
          </span>
        </span>
      </div>
      {/* Carrusel hexagonal (diseño móvil 02B): medidas tomadas del PDF a 390 px, escaladas */}
      <div className="m-escena">
        <span className="m-chip-arco m-chip-arco--borde-izq" />
        <span className="m-chip-arco m-chip-arco--izq">Pedalea</span>
        <span className="m-chip-arco m-chip-arco--activo">Acampa</span>
        <span className="m-chip-arco m-chip-arco--der">Camina</span>
        <span className="m-chip-arco m-chip-arco--borde-der" />

        <span className="m-hex m-hex--izq">
          <img src={img.hexBici} alt="" loading="lazy" width={184} height={138} />
        </span>
        <span className="m-hex m-hex--centro">
          <img src={img.hexCamping} alt="" loading="lazy" width={184} height={138} />
        </span>
        <span className="m-hex m-hex--der">
          <img src={img.hexBotas} alt="" loading="lazy" width={184} height={138} />
        </span>

        <div className="m-coleccion">
          <svg className="m-coleccion__forma" viewBox="0 0 297 92" preserveAspectRatio="none" aria-hidden>
            <path d={FORMA_TARJETA} />
          </svg>
          <strong>Camping de montaña</strong>
          <small>
            Ver colección <IconArrowRight />
          </small>
        </div>

        <span className="m-flecha m-flecha--izq">
          <IconArrowLeft />
        </span>
        <span className="m-flecha m-flecha--der">
          <IconArrowRight />
        </span>

        <div className="m-puntos">
          <i />
          <i className="activo" />
          <i />
          <i />
          <i />
          <i />
          <i />
          <i />
        </div>
      </div>
      <div className="m-seccion">
        <strong>Categorías</strong>
        <small>Todo →</small>
      </div>
      <div className="m-categorias">
        {[
          { n: 'Ciclismo', i: img.iconBici },
          { n: 'Camping', i: img.iconCarpa },
          { n: 'Pesca', i: img.iconPesca },
          { n: 'Senderismo', i: img.iconBotas },
        ].map((c) => (
          <span key={c.n}>
            <img src={c.i} alt="" loading="lazy" width={40} height={40} />
            {c.n}
          </span>
        ))}
      </div>
      <div className="m-zona">
        <div className="m-seccion">
          <div>
            <strong>Por tu zona</strong>
            <small>
              <IconPin /> Laureles, Medellín
            </small>
          </div>
          <small>›</small>
        </div>
        <div className="m-zona__productos">
          <span className="m-zona__item m-zona__item--verde">
            <img src={img.prodBici} alt="" loading="lazy" width={120} height={80} />
            <IconHeart className="m-zona__fav" />
          </span>
          <span className="m-zona__item m-zona__item--naranja">
            <img src={img.prodCarpa} alt="" loading="lazy" width={120} height={80} />
            <IconHeart className="m-zona__fav" />
          </span>
        </div>
      </div>
    </div>
  )
}

function Chat() {
  return (
    <div className="m-chat">
      <div className="m-chat__barra">
        <IconArrowLeft />
        <IconUser className="m-avatar" />
        <div>
          <strong>Juan Pérez</strong>
          <small>
            <i className="m-en-linea" /> En línea
          </small>
        </div>
        <span className="m-chat__mas">⋮</span>
      </div>
      <div className="m-chat__producto">
        <img src={img.prodBici} alt="" loading="lazy" width={60} height={40} />
        <div>
          <strong>Bicicleta MTB GW Zeta</strong>
          <span>$1.200.000</span>
        </div>
        <span className="m-chip m-chip--musgo">Disponible</span>
      </div>
      <small className="m-chat__dia">Hoy</small>
      <p className="m-burbuja m-burbuja--yo">Hola, ¿sigue disponible?</p>
      <p className="m-burbuja">¡Hola! Sí, está disponible. Tiene mantenimiento reciente.</p>
      <div className="m-oferta">
        <small>
          <IconTag /> Tu oferta
        </small>
        <strong>
          $1.000.000 <s>$1.200.000</s>
        </strong>
        <small className="m-oferta__estado">Esperando respuesta del vendedor</small>
      </div>
      <div className="m-contra">
        <small>Contraoferta de Juan</small>
        <strong>$1.100.000</strong>
        <div className="m-contra__botones">
          <span className="m-btn m-btn--bosque">Aceptar</span>
          <span className="m-btn m-btn--contorno">Contraofertar</span>
        </div>
      </div>
      <div className="m-rapidas">
        <span>¿Dónde la entregas?</span>
        <span>¿Tiene envío?</span>
      </div>
      <div className="m-entrada">
        <span>Escribe un mensaje</span>
        <b>
          <IconArrowRight />
        </b>
      </div>
    </div>
  )
}
