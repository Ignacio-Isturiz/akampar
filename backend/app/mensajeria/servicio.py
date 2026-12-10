"""Conversaciones: empezarlas, leerlas, escribir, ofertar, bloquear y reportar."""

from fastapi import BackgroundTasks
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core import almacenamiento
from app.core.errors import ErrorApi
from app.core.security import ahora
from app.identidad import limites, perfil
from app.identidad.modelos import Usuario
from app.mensajeria import esquemas, ofertas, vigencia
from app.mensajeria.modelos import Bloqueo, Conversacion, Mensaje, Oferta
from app.notificaciones.servicio import empujar
from app.publicaciones import servicio as publicaciones
from app.publicaciones.esquemas import NuevoReporteUsuario
from app.publicaciones.modelos import Foto, Publicacion, Reporte
from app.resenas import consultas as resenas

# Lo que se muestra de un chat largo y cuántos chats se listan.
MAX_MENSAJES = 200
MAX_CONVERSACIONES = 100


def _mia(db: Session, usuario: Usuario, conversacion_id: str) -> Conversacion:
    c = db.get(Conversacion, conversacion_id)
    if not c or usuario.id not in (c.comprador_id, c.vendedor_id):
        raise ErrorApi(404, "No encontramos esa conversación.", "no_existe")
    return c


def al_dia(db: Session, usuario: Usuario, conversacion_id: str) -> Conversacion:
    """La conversación de quien pregunta, con sus ofertas puestas al día."""
    c = _mia(db, usuario, conversacion_id)
    vigencia.depurar(db, Oferta.conversacion_id == c.id)
    return c


def _otro_id(c: Conversacion, usuario_id: str) -> str:
    return c.vendedor_id if usuario_id == c.comprador_id else c.comprador_id


def _bloqueos_entre(db: Session, uno: str, otro: str) -> set[str]:
    """Quiénes de los dos bloquearon al otro."""
    consulta = select(Bloqueo.usuario_id).where(
        Bloqueo.usuario_id.in_((uno, otro)), Bloqueo.bloqueado_id.in_((uno, otro))
    )
    return set(db.scalars(consulta))


def exigir_trato(db: Session, usuario: Usuario, otro_id: str) -> None:
    """Condiciones para escribir u ofertar: celular guardado, sin bloqueos y la otra cuenta activa."""
    if not usuario.telefono:
        raise ErrorApi(403, "Agrega tu número de celular en Editar perfil.", "falta_celular")
    if _bloqueos_entre(db, usuario.id, otro_id) or db.get(Usuario, otro_id).suspendido_en:
        raise ErrorApi(403, "Ya no puedes escribirle a esta persona.", "bloqueado")


def _exigir_permitido(texto: str | None) -> None:
    if texto and publicaciones.PROHIBIDO.search(texto):
        raise ErrorApi(422, "El mensaje incluye contenido no permitido en Akampar.", "contenido_prohibido")


# ------------------------------------ Escribir ------------------------------------


def _hay_sin_leer(db: Session, c: Conversacion, usuario_id: str) -> bool:
    leido = c.leido_comprador if usuario_id == c.comprador_id else c.leido_vendedor
    consulta = select(Mensaje.id).where(
        Mensaje.conversacion_id == c.id, Mensaje.id > leido, Mensaje.autor_id != usuario_id
    )
    return db.scalar(consulta.limit(1)) is not None


def _guardar_texto(db: Session, usuario: Usuario, c: Conversacion, texto: str, tareas: BackgroundTasks) -> None:
    destinatario = _otro_id(c, usuario.id)
    # Una sola push por tanda: si ya tiene mensajes sin leer de este chat, no se repite.
    avisar = not _hay_sin_leer(db, c, destinatario)
    db.add(Mensaje(conversacion_id=c.id, autor_id=usuario.id, tipo="texto", texto=texto))
    c.actualizada_en = ahora()
    if avisar:
        empujar(db, tareas, destinatario, usuario.nombre, texto, f"/chat/{c.id}")
    db.commit()


def escribir(db: Session, usuario: Usuario, conversacion_id: str, texto: str, tareas: BackgroundTasks) -> None:
    c = _mia(db, usuario, conversacion_id)
    exigir_trato(db, usuario, _otro_id(c, usuario.id))
    _exigir_permitido(texto)
    limites.consumir(db, (limites.CHATEAR, usuario.id))
    _guardar_texto(db, usuario, c, texto, tareas)


def ofertar(
    db: Session, usuario: Usuario, conversacion_id: str, datos: esquemas.NuevaOferta, tareas: BackgroundTasks
) -> None:
    c = al_dia(db, usuario, conversacion_id)
    exigir_trato(db, usuario, _otro_id(c, usuario.id))
    _exigir_permitido(datos.mensaje)
    limites.consumir(db, (limites.OFERTAR, f"{usuario.id}:{c.publicacion_id}"))
    ofertas.proponer(db, usuario, c, datos.monto, tareas, datos.mensaje)


def responder(
    db: Session, usuario: Usuario, conversacion_id: str, oferta_id: str, accion: str, tareas: BackgroundTasks
) -> None:
    c = al_dia(db, usuario, conversacion_id)
    if accion == "aceptar":
        exigir_trato(db, usuario, _otro_id(c, usuario.id))
    ofertas.responder(db, usuario, c, oferta_id, accion, tareas)


def _publicacion_ajena(db: Session, usuario: Usuario, publicacion_id: str) -> Publicacion:
    p = db.get(Publicacion, publicacion_id)
    if not p or p.situacion != "activa" or db.get(Usuario, p.vendedor_id).suspendido_en:
        raise ErrorApi(404, "Esta publicación ya no está disponible.", "no_existe")
    if p.vendedor_id == usuario.id:
        raise ErrorApi(422, "Es tu propia publicación.", "publicacion_propia")
    return p


def _existente(db: Session, usuario_id: str, publicacion_id: str) -> Conversacion | None:
    consulta = select(Conversacion).where(
        Conversacion.publicacion_id == publicacion_id, Conversacion.comprador_id == usuario_id
    )
    return db.scalar(consulta)


def _abrir(db: Session, usuario_id: str, p: Publicacion) -> Conversacion:
    datos = {"publicacion_id": p.id, "titulo": p.titulo, "comprador_id": usuario_id, "vendedor_id": p.vendedor_id}
    c = Conversacion(**datos)
    db.add(c)
    try:
        db.flush()
    except IntegrityError:  # dos primeros mensajes a la vez: se usa el chat que quedó
        db.rollback()
        return _existente(db, usuario_id, datos["publicacion_id"])
    return c


def iniciar(db: Session, usuario: Usuario, datos: esquemas.NuevaConversacion, tareas: BackgroundTasks) -> str:
    """Primer mensaje u oferta sobre una publicación. Si ya había chat, sigue en el mismo."""
    p = _publicacion_ajena(db, usuario, datos.publicacion_id)
    exigir_trato(db, usuario, p.vendedor_id)
    _exigir_permitido(datos.texto)
    c = _existente(db, usuario.id, p.id)
    if c:
        vigencia.depurar(db, Oferta.conversacion_id == c.id)
    # Los límites confirman la transacción: se consumen antes de crear nada, para no dejar chats vacíos.
    reglas = [] if c else [(limites.NUEVO_CHAT, usuario.id)]
    if datos.monto is None:
        reglas.append((limites.CHATEAR, usuario.id))
    else:
        reglas.append((limites.OFERTAR, f"{usuario.id}:{p.id}"))
    limites.consumir(db, *reglas)
    c = c or _abrir(db, usuario.id, p)
    if datos.monto is None:
        _guardar_texto(db, usuario, c, datos.texto, tareas)
    else:
        ofertas.proponer(db, usuario, c, datos.monto, tareas, datos.texto)
    return c.id


# -------------------------------------- Leer --------------------------------------


def _persona(u: Usuario) -> esquemas.Persona:
    return esquemas.Persona(id=u.id, nombre=u.nombre, foto=perfil.url_foto(u))


def _ultimos(db: Session, ids: list[str]) -> dict[str, tuple[Mensaje, Oferta | None]]:
    ultimo = select(func.max(Mensaje.id)).where(Mensaje.conversacion_id.in_(ids)).group_by(Mensaje.conversacion_id)
    consulta = select(Mensaje, Oferta).join(Oferta, Oferta.id == Mensaje.oferta_id, isouter=True)
    return {m.conversacion_id: (m, o) for m, o in db.execute(consulta.where(Mensaje.id.in_(ultimo)))}


def _vista_previa(mensaje: Mensaje, oferta: Oferta | None) -> str:
    return f"Oferta: {ofertas.pesos(oferta.monto)}" if oferta else mensaje.texto


def listar(db: Session, usuario: Usuario) -> list[esquemas.Resumen]:
    mias = or_(Conversacion.comprador_id == usuario.id, Conversacion.vendedor_id == usuario.id)
    consulta = select(Conversacion).where(mias).order_by(Conversacion.actualizada_en.desc())
    filas = list(db.scalars(consulta.limit(MAX_CONVERSACIONES)))
    ids = [c.id for c in filas]
    vigencia.depurar(db, Oferta.conversacion_id.in_(ids))
    ultimos = _ultimos(db, ids)
    otros = select(Usuario).where(Usuario.id.in_({_otro_id(c, usuario.id) for c in filas}))
    personas = {u.id: u for u in db.scalars(otros)}
    return [
        esquemas.Resumen(
            id=c.id,
            publicacion_id=c.publicacion_id,
            soy="comprador" if c.comprador_id == usuario.id else "vendedor",
            con=_persona(personas[_otro_id(c, usuario.id)]),
            titulo=c.titulo,
            ultimo=_vista_previa(*ultimos[c.id]) if c.id in ultimos else "",
            actualizada_en=c.actualizada_en,
            sin_leer=_hay_sin_leer(db, c, usuario.id),
        )
        for c in filas
    ]


def sin_leer(db: Session, usuario: Usuario) -> int:
    """Cuántos chats tienen algo nuevo."""
    total = 0
    for parte, leido in (
        (Conversacion.comprador_id, Conversacion.leido_comprador),
        (Conversacion.vendedor_id, Conversacion.leido_vendedor),
    ):
        nuevos = select(Mensaje.id).where(
            Mensaje.conversacion_id == Conversacion.id, Mensaje.id > leido, Mensaje.autor_id != usuario.id
        )
        consulta = select(func.count()).select_from(Conversacion).where(parte == usuario.id, nuevos.exists())
        total += db.scalar(consulta)
    return total


def _producto(db: Session, c: Conversacion) -> esquemas.Producto:
    p = db.get(Publicacion, c.publicacion_id) if c.publicacion_id else None
    if not p:
        return esquemas.Producto(id=None, titulo=c.titulo, situacion="no_disponible")
    if p.situacion == "activa":
        situacion = "reservado" if vigencia.reservadas(db, [p.id]) else "disponible"
    else:
        situacion = "vendido" if p.situacion == "vendida" else "no_disponible"
    # Lo que está en revisión u oculto no se muestra en el chat: queda solo el título de antes.
    if p.situacion not in ("activa", "vendida", "pausada"):
        return esquemas.Producto(id=None, titulo=c.titulo, situacion=situacion)
    clave = db.scalar(select(Foto.clave).where(Foto.publicacion_id == p.id, Foto.orden == 1))
    return esquemas.Producto(
        id=p.id,
        titulo=p.titulo,
        precio=p.precio,
        foto=almacenamiento.url_publica(clave) if clave else None,
        situacion=situacion,
        acepta_ofertas=p.acepta_ofertas,
    )


def _oferta_vista(o: Oferta, usuario_id: str) -> esquemas.OfertaVista:
    return esquemas.OfertaVista(
        id=o.id,
        monto=o.monto,
        precio_publicado=o.precio_publicado,
        mia=o.autor_id == usuario_id,
        estado=o.estado,
        vence_en=o.vence_en,
    )


def mensajes_de(db: Session, conversacion_id: str, usuario_id: str) -> list[esquemas.MensajeVisto]:
    """Los últimos mensajes, del más antiguo al más nuevo, vistos desde `usuario_id`."""
    consulta = (
        select(Mensaje, Oferta)
        .join(Oferta, Oferta.id == Mensaje.oferta_id, isouter=True)
        .where(Mensaje.conversacion_id == conversacion_id)
        .order_by(Mensaje.id.desc())
        .limit(MAX_MENSAJES)
    )
    return [
        esquemas.MensajeVisto(
            id=m.id,
            tipo=m.tipo,
            mio=m.autor_id == usuario_id,
            texto=m.texto,
            creado_en=m.creado_en,
            oferta=_oferta_vista(o, usuario_id) if o else None,
        )
        for m, o in reversed(db.execute(consulta).all())
    ]


def _marcar_leida(db: Session, c: Conversacion, usuario_id: str, ultimo: int) -> None:
    campo = "leido_comprador" if usuario_id == c.comprador_id else "leido_vendedor"
    if getattr(c, campo) < ultimo:
        setattr(c, campo, ultimo)
        db.commit()


def ver(db: Session, usuario: Usuario, conversacion_id: str) -> esquemas.Detalle:
    c = al_dia(db, usuario, conversacion_id)
    otro = db.get(Usuario, _otro_id(c, usuario.id))
    mensajes = mensajes_de(db, c.id, usuario.id)
    if mensajes:
        _marcar_leida(db, c, usuario.id, mensajes[-1].id)
    bloqueos = _bloqueos_entre(db, usuario.id, otro.id)
    producto = _producto(db, c)
    acuerdo = ofertas.acuerdo_de(db, c.id)
    puede_escribir = not bloqueos and not otro.suspendido_en
    soy_comprador = usuario.id == c.comprador_id
    a_la_venta = producto.situacion == "disponible" and producto.acepta_ofertas
    return esquemas.Detalle(
        id=c.id,
        soy="comprador" if soy_comprador else "vendedor",
        con=_persona(otro),
        producto=producto,
        mensajes=mensajes,
        acuerdo=_oferta_vista(acuerdo, usuario.id) if acuerdo else None,
        bloqueada=usuario.id in bloqueos,
        puede_escribir=puede_escribir,
        puede_ofertar=puede_escribir and soy_comprador and a_la_venta and not ofertas.pendiente_de(db, c.id),
        resena=resenas.del_chat(db, c.id, usuario.id),
    )


# ------------------------------------ Seguridad ------------------------------------


def bloquear(db: Session, usuario: Usuario, otro_id: str) -> None:
    """Dejan de poder escribirse y se cierran las ofertas abiertas entre los dos."""
    if otro_id == usuario.id or not db.get(Usuario, otro_id):
        raise ErrorApi(404, "No encontramos a esa persona.", "no_existe")
    if not db.get(Bloqueo, (usuario.id, otro_id)):
        db.add(Bloqueo(usuario_id=usuario.id, bloqueado_id=otro_id))
    entre_los_dos = select(Conversacion.id).where(
        Conversacion.comprador_id.in_((usuario.id, otro_id)), Conversacion.vendedor_id.in_((usuario.id, otro_id))
    )
    vigencia.anular(db, "Esta negociación se cerró.", Oferta.conversacion_id.in_(entre_los_dos))
    db.commit()


def desbloquear(db: Session, usuario: Usuario, otro_id: str) -> None:
    if bloqueo := db.get(Bloqueo, (usuario.id, otro_id)):
        db.delete(bloqueo)
        db.commit()


def reportar(
    db: Session, usuario: Usuario, conversacion_id: str, datos: NuevoReporteUsuario, tareas: BackgroundTasks
) -> None:
    """Reporta a la otra persona adjuntando este chat, para que el equipo pueda revisarlo."""
    c = _mia(db, usuario, conversacion_id)
    otro = db.get(Usuario, _otro_id(c, usuario.id))
    limites.consumir(db, (limites.REPORTAR, usuario.id))
    ya = db.scalar(select(Reporte).where(Reporte.reportado_id == otro.id, Reporte.usuario_id == usuario.id))
    if not ya:
        reporte = Reporte(
            reportado_id=otro.id,
            usuario_id=usuario.id,
            motivo=datos.motivo,
            detalle=datos.detalle,
            conversacion_id=c.id,
        )
        publicaciones.guardar_reporte(db, reporte, tareas, f"al usuario {otro.nombre} desde un chat")
        return
    # Ya lo había reportado: el reporte vuelve a la cola con lo nuevo.
    ya.motivo, ya.detalle, ya.conversacion_id = datos.motivo, datos.detalle or None, c.id
    ya.creado_en, ya.resuelto_en, ya.resolucion, ya.resuelto_por = ahora(), None, None, None
    db.commit()
