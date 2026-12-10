"""Ofertas, contraofertas, el acuerdo que reserva el artículo y la entrega en persona con código.

Antes de aceptar o proponer se retiene la fila de la publicación: así no quedan dos acuerdos a la vez.
"""

import hmac

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ErrorApi
from app.core.security import ahora, hash_codigo
from app.identidad import limites
from app.identidad.modelos import Usuario
from app.mensajeria import esquemas, vigencia
from app.mensajeria.modelos import Conversacion, Mensaje, Oferta
from app.notificaciones.servicio import notificar
from app.publicaciones import actividad
from app.publicaciones.modelos import Publicacion


def pesos(monto: int) -> str:
    return f"${monto:,}".replace(",", ".")


def _destino(c: Conversacion) -> str:
    return f"/chat/{c.id}"


def _otro(c: Conversacion, usuario_id: str) -> str:
    return c.vendedor_id if usuario_id == c.comprador_id else c.comprador_id


def _publicacion_disponible(db: Session, c: Conversacion) -> Publicacion:
    """La publicación del chat, retenida hasta confirmar, siempre que siga a la venta."""
    p = None
    if c.publicacion_id:
        p = db.get(Publicacion, c.publicacion_id, with_for_update=True, populate_existing=True)
    if not p or p.situacion != "activa":
        raise ErrorApi(409, "La publicación ya no está disponible.", "no_disponible")
    return p


def _exigir_libre(db: Session, p: Publicacion) -> None:
    if vigencia.reservadas(db, [p.id]):
        raise ErrorApi(409, "El artículo está reservado por un acuerdo.", "reservado")


def acuerdo_de(db: Session, conversacion_id: str) -> Oferta | None:
    consulta = select(Oferta).where(
        Oferta.conversacion_id == conversacion_id, Oferta.estado == "aceptada", Oferta.vence_en > ahora()
    )
    return db.scalar(consulta)


def pendiente_de(db: Session, conversacion_id: str) -> Oferta | None:
    consulta = select(Oferta).where(Oferta.conversacion_id == conversacion_id, Oferta.estado == "pendiente")
    return db.scalar(consulta.execution_options(populate_existing=True))


def _validar(db: Session, usuario: Usuario, c: Conversacion, p: Publicacion, monto: int) -> Oferta | None:
    """Reglas de una propuesta nueva. Devuelve la oferta pendiente a la que contesta, si hay."""
    _exigir_libre(db, p)
    if monto > p.precio:
        raise ErrorApi(422, "La oferta no puede superar el precio publicado.", "monto_invalido")
    anterior = pendiente_de(db, c.id)
    if anterior and anterior.autor_id == usuario.id:
        raise ErrorApi(409, "Ya tienes una oferta esperando respuesta.", "oferta_pendiente")
    if not anterior and usuario.id != c.comprador_id:
        raise ErrorApi(409, "Solo quien compra puede empezar una oferta.", "sin_oferta")
    if not anterior and not p.acepta_ofertas:
        raise ErrorApi(409, "Esta publicación no acepta ofertas.", "sin_ofertas")
    return anterior


def proponer(
    db: Session, usuario: Usuario, c: Conversacion, monto: int, tareas: BackgroundTasks, mensaje: str | None = None
) -> None:
    """Oferta del comprador o contraoferta de quien la recibe. Quien llama ya comprobó que pueden tratar."""
    p = _publicacion_disponible(db, c)
    anterior = _validar(db, usuario, c, p, monto)
    # Lo que está por debajo del mínimo del vendedor se rechaza solo, y la oferta anterior sigue en pie.
    muy_baja = usuario.id == c.comprador_id and monto < p.precio_minimo
    if anterior and not muy_baja:
        anterior.estado = "contraofertada"
    if mensaje:
        db.add(Mensaje(conversacion_id=c.id, autor_id=usuario.id, tipo="texto", texto=mensaje))
    oferta = Oferta(
        conversacion_id=c.id,
        publicacion_id=p.id,
        autor_id=usuario.id,
        monto=monto,
        precio_publicado=p.precio,
        estado="rechazada" if muy_baja else "pendiente",
        vence_en=ahora() + vigencia.PLAZO_RESPUESTA,
    )
    db.add(oferta)
    db.flush()
    db.add(Mensaje(conversacion_id=c.id, autor_id=usuario.id, tipo="oferta", oferta_id=oferta.id))
    c.actualizada_en = ahora()
    if muy_baja:
        db.flush()
        vigencia.anotar(db, c.id, "Se rechazó automáticamente: el vendedor no acepta ese valor.")
    else:
        titulo = "Te hicieron una contraoferta" if anterior else "Tienes una oferta nueva"
        texto = f"{usuario.nombre} propone {pesos(monto)} por «{c.titulo}». Tienes 48 horas para responder."
        notificar(db, tareas, _otro(c, usuario.id), "oferta", titulo, texto, _destino(c))
    db.commit()


# Quién puede hacer qué: estado del que parte, si debe ser su autor (None: cualquiera) y cómo queda.
_ACCIONES = {
    "aceptar": ("pendiente", False, "aceptada", "Oferta aceptada"),
    "rechazar": ("pendiente", False, "rechazada", "Oferta rechazada"),
    "retirar": ("pendiente", True, "retirada", "Oferta retirada"),
    "cancelar": ("aceptada", None, "cancelada", "Acuerdo cancelado"),
}


def _oferta_para(db: Session, usuario: Usuario, c: Conversacion, oferta_id: str, accion: str) -> Oferta:
    desde, propia, _, _ = _ACCIONES[accion]
    oferta = db.get(Oferta, oferta_id, with_for_update=True, populate_existing=True)
    if not oferta or oferta.conversacion_id != c.id:
        raise ErrorApi(404, "No encontramos esa oferta.", "no_existe")
    if oferta.estado != desde or (propia is not None and (oferta.autor_id == usuario.id) != propia):
        raise ErrorApi(409, "Esa oferta ya cambió. Actualiza el chat.", "oferta_cambio")
    return oferta


def _reservar(db: Session, usuario: Usuario, c: Conversacion, oferta: Oferta) -> None:
    """Empieza el plazo de 24 horas y se cierran las demás ofertas por el mismo artículo."""
    oferta.vence_en = ahora() + vigencia.PLAZO_ENTREGA
    otras = (Oferta.publicacion_id == oferta.publicacion_id, Oferta.id != oferta.id)
    vigencia.anular(db, "El artículo quedó reservado: la oferta se anuló.", *otras)
    vigencia.anotar(db, c.id, "Tienen 24 horas para verse y confirmar la entrega con el código.", usuario.id)


def responder(
    db: Session, usuario: Usuario, c: Conversacion, oferta_id: str, accion: str, tareas: BackgroundTasks
) -> None:
    """Aceptar, rechazar, retirar o cancelar. Aceptar reserva el artículo durante 24 horas."""
    p = _publicacion_disponible(db, c) if accion == "aceptar" else None
    oferta = _oferta_para(db, usuario, c, oferta_id, accion)
    if p:
        _exigir_libre(db, p)
    _, _, estado, titulo = _ACCIONES[accion]
    oferta.estado = estado
    resumen = f"{titulo}: {pesos(oferta.monto)}"
    vigencia.anotar(db, c.id, resumen, usuario.id)
    if p:
        _reservar(db, usuario, c, oferta)
    texto = f"{resumen} por «{c.titulo}»."
    notificar(db, tareas, _otro(c, usuario.id), "oferta", titulo, texto, _destino(c))
    db.commit()


# ------------------------------- Entrega en persona -------------------------------


def _codigo(oferta: Oferta) -> str:
    """Sale del acuerdo y del secreto del servidor: no hay que guardarlo y cambia con cada acuerdo."""
    return f"{int(hash_codigo(oferta.id, 'entrega'), 16) % 1_000_000:06d}"


def _acuerdo_vigente(db: Session, c: Conversacion) -> Oferta:
    if not (oferta := acuerdo_de(db, c.id)):
        raise ErrorApi(409, "No hay un acuerdo vigente en este chat.", "sin_acuerdo")
    return oferta


def codigo(db: Session, usuario: Usuario, c: Conversacion) -> esquemas.Codigo:
    """Solo quien vende lo ve: se lo muestra a quien compra cuando se encuentran."""
    if usuario.id != c.vendedor_id:
        raise ErrorApi(403, "El código lo muestra quien vende.", "no_permitido")
    oferta = _acuerdo_vigente(db, c)
    return esquemas.Codigo(codigo=_codigo(oferta), vence_en=oferta.vence_en)


def confirmar_entrega(db: Session, usuario: Usuario, c: Conversacion, escrito: str, tareas: BackgroundTasks) -> None:
    """Quien compra escanea (o escribe) el código: la venta queda confirmada por los dos."""
    if usuario.id != c.comprador_id:
        raise ErrorApi(403, "La entrega la confirma quien compra.", "no_permitido")
    limites.consumir(db, (limites.CONFIRMAR_ENTREGA, c.id))
    p = _publicacion_disponible(db, c)
    oferta = _acuerdo_vigente(db, c)
    if not hmac.compare_digest(_codigo(oferta), escrito):
        raise ErrorApi(422, "Ese código no coincide con el del vendedor.", "codigo_invalido")
    oferta.estado = "completada"
    oferta.completada_en = ahora()
    p.situacion = "vendida"
    actividad.anotar(db, c.vendedor_id, "marcar_vendida", p)
    vigencia.anotar(db, c.id, f"Venta confirmada por {pesos(oferta.monto)}.", usuario.id)
    texto = f"{usuario.nombre} confirmó que recibió «{c.titulo}». Ya puedes calificar la venta."
    notificar(db, tareas, c.vendedor_id, "oferta", "Venta confirmada", texto, _destino(c))
    db.commit()
