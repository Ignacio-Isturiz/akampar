import { CONTACT_EMAIL } from '../config'
import { SimplePage } from './SimplePage'

// Textos legales base (Ley 1581 de 2012, Decreto 1377 de 2013 y políticas de App Store /
// Google Play para contenido de usuarios y borrado de cuenta).
// IMPORTANTE: deben revisarse con asesoría legal y completarse con la razón social y el NIT
// antes del lanzamiento, y actualizarse cada vez que la app recoja un dato nuevo.

export const ACTUALIZADO = '10 de diciembre de 2026'

const Correo = () => <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>

export function Privacidad() {
  return (
    <SimplePage>
      <h1>Política de privacidad</h1>
      <p className="documento__fecha">Última actualización: {ACTUALIZADO}</p>

      <p>
        En Akampar respetamos tu privacidad. Esta política explica qué datos recogemos cuando usas la landing, la app
        web y las apps móviles de Akampar, para qué los usamos y cómo puedes ejercer tus derechos.
      </p>

      <h2>1. Responsable</h2>
      <p>
        Akampar, marketplace colombiano de artículos deportivos y outdoor. Contacto para privacidad: <Correo />.
      </p>

      <h2>2. Datos que recogemos</h2>
      <ul>
        <li>
          <strong>Cuenta:</strong> nombre, correo electrónico, número de celular, ciudad (la de la dirección que pusiste,
          visible en tu perfil; puedes cambiarla o quitarla) y contraseña (guardada solo
          como huella irreversible, que nadie puede leer). Si la agregas, tu foto de perfil, que ven todos los usuarios
          junto a tu nombre y tus publicaciones; puedes cambiarla o quitarla cuando quieras.
        </li>
        <li>
          <strong>Seguridad de la cuenta:</strong> fechas de tus sesiones y huellas de tu correo y dirección IP para
          frenar intentos de acceso abusivos; estas últimas se borran en pocos días.
        </li>
        <li>
          <strong>Publicaciones:</strong> fotos, descripción, precio, estado del artículo y dónde está (ver «Ubicación»).
        </li>
        <li>
          <strong>Mensajes y ofertas:</strong> el contenido del chat con otros usuarios, ofertas y contraofertas, los
          acuerdos de entrega y a quién bloqueaste. El chat lo ven solo sus dos participantes; si alguno lo reporta, el
          equipo de Akampar puede leerlo para resolver el reporte, y cada lectura queda registrada.
        </li>
        <li>
          <strong>Reseñas:</strong> las estrellas y el comentario opcional que dejas sobre la otra persona después de una
          venta confirmada. Quien la recibe ve solo su promedio, no las reseñas ni los comentarios. Las demás personas con
          cuenta las leen sin tu nombre; el equipo de Akampar sí puede ver quién la escribió para moderar.
        </li>
        <li>
          <strong>Cámara:</strong> solo cuando tocas «Tomar foto» o «Recibir: escanear código». Al escanear el código
          de entrega no se toma ni se guarda ninguna imagen; si prefieres no dar el permiso, puedes escribir el código.
        </li>
        <li>
          <strong>Ubicación para buscar:</strong> si la autorizas, o si eliges una ciudad o barrio, la usamos para
          mostrarte lo que está cerca y la
          dirección donde estás (calle y barrio, que solo ves tú). Tu zona se guarda en tu dispositivo y viaja con cada búsqueda; no la
          guardamos en nuestros servidores ni armamos un historial. Solo se consulta con la app abierta, nunca en segundo
          plano, y la app funciona sin el permiso.
        </li>
        <li>
          <strong>Ubicación de lo que publicas:</strong> el punto exacto que marcas en el mapa y su barrio, municipio y
          departamento. El punto exacto lo ves solo tú; las demás personas ven el barrio, una zona aproximada (un círculo
          de cerca de 700 metros en ciudad y 2 kilómetros fuera de ella) y la distancia aproximada.
        </li>
        <li>
          <strong>Puntos de encuentro:</strong> el lugar y la hora que propones o aceptas en un chat. Los ven solo sus
          dos participantes.
        </li>
        <li>
          <strong>Cómo nos conociste:</strong> si respondes la pregunta al abrir la app por primera vez, guardamos la
          opción elegida y el tipo de dispositivo, sin vincularlos a tu cuenta ni a tu persona. Responder es opcional.
        </li>
        <li>
          <strong>Notificaciones:</strong> los avisos que te enviamos sobre tus publicaciones y tu cuenta y si los leíste.
          Si activas las notificaciones en tu navegador, guardamos además la dirección de envío y las claves que él genera
          para ese dispositivo; se borran al desactivarlas, cerrar sesión o eliminar tu cuenta.
        </li>
        <li>
          <strong>Datos técnicos:</strong> tipo de dispositivo, sistema operativo y registros de errores necesarios para
          que el servicio funcione y sea seguro.
        </li>
      </ul>
      <p>Esta landing no usa cookies de publicidad ni de seguimiento.</p>

      <h2>3. Para qué los usamos</h2>
      <ul>
        <li>Crear y verificar tu cuenta y mostrar tu perfil público (nombre, publicaciones y calificación).</li>
        <li>Publicar tus artículos, mostrarte artículos cerca y permitirte negociar por chat.</li>
        <li>Revisar cada publicación antes de mostrarla y retirar lo que incumpla los Términos.</li>
        <li>
          Avisarte, dentro de la app y por correo, sobre la revisión de tus publicaciones y los cambios de tu cuenta; y
          con notificaciones en tu dispositivo (también de mensajes y ofertas), solo si las activas.
        </li>
        <li>Prevenir fraudes, moderar contenido reportado y cumplir obligaciones legales.</li>
      </ul>
      <p>No vendemos tus datos personales ni los usamos para publicidad de terceros.</p>

      <h2>4. Con quién los compartimos</h2>
      <p>
        Con otros usuarios, solo lo necesario para la compra-venta (tu perfil público y tus publicaciones), y con
        proveedores que nos prestan servicios de alojamiento, envío de correos y notificaciones, bajo contratos que los
        obligan a proteger tus datos. Las fotos de tus publicaciones se guardan en Cloudflare y la foto principal se envía a poof.bg para recortar su fondo (no la conservan para otros fines). Si aceptas «Autocompletar con inteligencia artificial» al publicar, la foto principal de cada publicación se envía a Groq, que la analiza solo para proponerte el título, la descripción y la categoría; no se envía nada si no lo aceptas, puedes desactivarlo cuando quieras y puedes editar todo lo que se proponga. Si activas las notificaciones en tu navegador, viajan cifradas por el servicio de notificaciones de ese navegador (Google, Apple, Mozilla o Microsoft). Los correos de verificación se envían a través de Google (Gmail), cuyos
        servidores pueden estar fuera de Colombia. Podemos entregar datos a autoridades cuando la ley lo exija.
      </p>
      <p>
        <strong>Mapas:</strong> las imágenes del mapa las descarga tu dispositivo de OpenStreetMap, que recibe tu
        dirección IP y la zona que estás viendo. Para buscar una dirección o saber el nombre de un lugar, nuestro servidor
        consulta el servicio Nominatim de OpenStreetMap con el texto o el punto, sin decirle quién eres. Si tocas «Cómo
        llegar», se abre Google Maps o Apple Maps con el lugar del encuentro, bajo sus propias políticas.
      </p>

      <h2>5. Cuánto tiempo los guardamos</h2>
      <p>
        El punto exacto de un artículo se reemplaza por su zona aproximada en cuanto lo marcas como vendido, y se borra
        si eliminas la publicación. Tu zona de búsqueda la borras desde <strong>Ajustes → Ubicación y privacidad</strong>{' '}
        o al cerrar sesión.
      </p>
      <p>
        Lo demás, mientras tengas tu cuenta activa. Si la eliminas, borramos tu perfil, publicaciones, fotos, mensajes y las reseñas que escribiste o recibiste en
        un plazo máximo de 30 días, salvo los datos que debamos conservar por obligación legal (por ejemplo, contable),
        que se guardan bloqueados solo por el tiempo exigido.
      </p>

      <h2 id="eliminar-cuenta">6. Eliminar tu cuenta y tus datos</h2>
      <p>
        Puedes eliminar tu cuenta en cualquier momento desde la app, en <strong>Perfil → Ajustes → Eliminar cuenta</strong>.
        Si no tienes la app instalada, escríbenos a <Correo /> desde el correo de tu cuenta con el asunto «Eliminar mi
        cuenta» y la eliminaremos en un plazo máximo de 15 días hábiles.
      </p>

      <h2>7. Tus derechos</h2>
      <p>
        Puedes conocer, actualizar, rectificar y suprimir tus datos, revocar la autorización y presentar quejas ante la
        Superintendencia de Industria y Comercio. Consulta el procedimiento en la{' '}
        <a href="/tratamiento-datos">Política de tratamiento de datos</a>.
      </p>

      <h2>8. Menores de edad</h2>
      <p>Akampar está dirigido a mayores de 18 años. No recogemos a sabiendas datos de menores.</p>

      <h2>9. Cambios</h2>
      <p>Si cambiamos esta política te avisaremos en la app antes de que el cambio entre en vigor.</p>
    </SimplePage>
  )
}

export function Terminos() {
  return (
    <SimplePage>
      <h1>Términos y condiciones</h1>
      <p className="documento__fecha">Última actualización: {ACTUALIZADO}</p>

      <p>
        Al crear una cuenta o usar Akampar aceptas estos términos. Léelos con calma; si tienes dudas, escríbenos a{' '}
        <Correo />.
      </p>

      <h2>1. Qué es Akampar</h2>
      <p>
        Akampar es una plataforma que conecta a personas que compran y venden artículos deportivos y outdoor usados en
        Colombia. Akampar no es vendedor ni comprador de los artículos publicados: la compra-venta es un acuerdo entre
        los usuarios.
      </p>

      <h2>2. Tu cuenta</h2>
      <ul>
        <li>Debes ser mayor de 18 años y dar datos reales. Verificamos tu correo.</li>
        <li>Eres responsable de lo que se haga con tu cuenta. Puedes eliminarla cuando quieras desde la app.</li>
      </ul>

      <h2>3. Publicaciones</h2>
      <ul>
        <li>Publica solo artículos propios, usados o nuevos, que existan y puedas entregar.</li>
        <li>Describe con honestidad el estado del artículo y usa fotos reales del mismo artículo.</li>
        <li>
          Revisamos cada publicación antes de mostrarla, y otra vez si cambias sus fotos o su texto. Te avisamos el
          resultado. Si la rechazamos te decimos por qué, no se publica ni se puede reenviar; puedes crear una nueva que
          cumpla estas reglas o escribirnos si crees que fue un error.
        </li>
        <li>
          Está prohibido publicar armas, municiones, drogas, medicamentos, productos robados, falsificados o ilegales,
          animales y cualquier artículo cuya venta prohíba la ley colombiana.
        </li>
      </ul>

      <h2>4. Negociación, pago y entrega</h2>
      <p>
        Compradores y vendedores acuerdan el precio, la forma de pago y la entrega (siempre en persona) dentro del
        chat. Akampar no recibe ni retiene el dinero. Para encuentros en persona, elige lugares públicos y concurridos y
        revisa el artículo antes de pagar.
      </p>
      <ul>
        <li>Una oferta sin respuesta vence a las 48 horas. No puede superar el precio publicado.</li>
        <li>
          Al aceptarse una oferta, el artículo queda reservado 24 horas para esa persona. Si en ese plazo no se confirma
          la entrega, el acuerdo se cancela y habrá que ofertar de nuevo. Cualquiera de las dos partes puede cancelarlo.
        </li>
        <li>
          La entrega se confirma en persona: quien vende muestra un código QR y quien compra lo escanea (o escribe su
          número) después de revisar el artículo. Al confirmarla, la publicación queda como vendida. No muestres ni
          pidas el código antes de verse.
        </li>
      </ul>

      <h2>5. Reseñas</h2>
      <ul>
        <li>
          Cuando se confirma una entrega, quien compra y quien vende pueden calificarse de 0 a 5 estrellas, con un
          comentario opcional. Hay 14 días para hacerlo y no se puede editar.
        </li>
        <li>Cada quien ve solo su promedio. Las demás personas leen las reseñas sin saber quién las escribió.</li>
        <li>
          Cuenta tu experiencia con respeto y sin datos personales. Podemos ocultar un comentario que incumpla estas
          reglas; las estrellas siguen contando.
        </li>
      </ul>

      <h2>6. Convivencia: tolerancia cero</h2>
      <p>
        No toleramos contenido ni comportamiento abusivo: acoso, amenazas, discriminación, contenido sexual o violento,
        estafas, spam ni suplantación. Puedes <strong>reportar</strong> cualquier publicación, mensaje, reseña o usuario y{' '}
        <strong>bloquear</strong> a quien no quieras que te contacte. Revisamos los reportes y podemos retirar contenido
        y suspender cuentas sin previo aviso.
      </p>

      <h2>7. Fotos y contenido</h2>
      <p>
        Conservas los derechos sobre tus fotos y textos. Nos das permiso para mostrarlos y para procesar tus fotos
        (recortar el fondo, cambiar tamaño) con el único fin de presentar tu publicación y tu perfil en Akampar. Tu
        foto de perfil debe ser tuya y no puede incluir datos de contacto ni contenido ofensivo; el equipo puede
        retirarla si incumple estas reglas.
      </p>

      <h2>8. Costos</h2>
      <p>
        Crear tu cuenta, publicar, buscar y negociar es gratis. Si ofrecemos servicios opcionales de pago, verás el
        precio y sus condiciones antes de aceptarlos.
      </p>

      <h2>9. Responsabilidad</h2>
      <p>
        Akampar pone los medios para que la plataforma funcione de forma segura, pero no garantiza el estado de los
        artículos ni el cumplimiento de los acuerdos entre usuarios. Esto no limita los derechos que te reconoce el
        Estatuto del Consumidor (Ley 1480 de 2011).
      </p>

      <h2>10. Ley aplicable</h2>
      <p>Estos términos se rigen por las leyes de la República de Colombia.</p>
    </SimplePage>
  )
}

export function TratamientoDatos() {
  return (
    <SimplePage>
      <h1>Política de tratamiento de datos personales</h1>
      <p className="documento__fecha">Última actualización: {ACTUALIZADO}</p>

      <p>
        En cumplimiento de la Ley 1581 de 2012 y el Decreto 1377 de 2013 (compilado en el Decreto 1074 de 2015),
        Akampar informa cómo trata los datos personales de sus usuarios.
      </p>

      <h2>1. Responsable del tratamiento</h2>
      <p>
        Akampar. Correo para consultas y reclamos: <Correo />.
      </p>

      <h2>2. Finalidades</h2>
      <ul>
        <li>Crear, verificar y administrar las cuentas de usuario.</li>
        <li>Permitir la publicación, búsqueda y negociación de artículos entre usuarios.</li>
        <li>Revisar las publicaciones antes de mostrarlas.</li>
        <li>Enviar notificaciones de la actividad de la cuenta (revisión de publicaciones, mensajes, ofertas, ventas).</li>
        <li>Atender solicitudes de soporte, reportes de contenido y prevenir fraudes.</li>
        <li>Cumplir obligaciones legales y requerimientos de autoridades.</li>
      </ul>

      <h2>3. Autorización</h2>
      <p>
        Al registrarte, otorgas de manera previa, expresa e informada tu autorización para tratar tus datos con las
        finalidades anteriores. Los datos sensibles no son obligatorios y no se piden para usar Akampar.
      </p>

      <h2>4. Derechos del titular</h2>
      <ul>
        <li>Conocer, actualizar y rectificar tus datos.</li>
        <li>Solicitar prueba de la autorización otorgada.</li>
        <li>Ser informado sobre el uso que se ha dado a tus datos.</li>
        <li>Revocar la autorización y solicitar la supresión de tus datos.</li>
        <li>Presentar quejas ante la Superintendencia de Industria y Comercio.</li>
        <li>Acceder gratuitamente a tus datos.</li>
      </ul>

      <h2>5. Consultas y reclamos</h2>
      <p>
        Escribe a <Correo /> indicando tu nombre, el correo de tu cuenta y tu solicitud. Las consultas se responden en un
        máximo de 10 días hábiles y los reclamos en un máximo de 15 días hábiles, prorrogables según la ley.
      </p>

      <h2>6. Seguridad</h2>
      <p>
        Aplicamos medidas técnicas y administrativas razonables para proteger tus datos: conexiones cifradas, control de
        acceso y copias de seguridad.
      </p>

      <h2>7. Vigencia</h2>
      <p>
        Esta política rige desde su publicación. Los datos se tratan mientras exista la cuenta y durante el tiempo que
        exijan las obligaciones legales.
      </p>
    </SimplePage>
  )
}

export function NotFound() {
  return (
    <SimplePage>
      <div className="no-encontrada">
        <p className="no-encontrada__codigo">404</p>
        <h1>Este sendero no lleva a ninguna parte</h1>
        <p>La página que buscas no existe o cambió de lugar.</p>
        <a className="btn btn--bosque" href="/">
          Volver al inicio
        </a>
      </div>
    </SimplePage>
  )
}
