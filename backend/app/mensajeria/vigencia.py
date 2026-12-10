"""Plazos de las ofertas: cuándo dejan de valer y qué artículos están reservados.

No hay tareas programadas: lo vencido se detecta por la fecha y se anota la próxima vez que alguien
abre el chat o actúa sobre él.
"""

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import ahora
from app.identidad.modelos import Usuario
from app.mensajeria.modelos import Conversacion, Mensaje, Oferta
from app.publicaciones.modelos import Publicacion

PLAZO_RESPUESTA = timedelta(hours=48)
PLAZO_ENTREGA = timedelta(hours=24)
ABIERTAS = ("pendiente", "aceptada")


def reservadas(db: Session, publicacion_ids: list[str]) -> set[str]:
    """Cuáles tienen un acuerdo en plazo. Solo lee: sirve para las listas públicas."""
    consulta = select(Oferta.publicacion_id).where(
        Oferta.publicacion_id.in_(publicacion_ids), Oferta.estado == "aceptada", Oferta.vence_en > ahora()
    )
    return set(db.scalars(consulta))


def anotar(db: Session, conversacion_id: str, texto: str, autor_id: str | None = None) -> None:
    """Un renglón del sistema en el chat. Sin autor no cuenta como mensaje sin leer para nadie."""
    db.add(Mensaje(conversacion_id=conversacion_id, autor_id=autor_id, tipo="sistema", texto=texto))
    db.get(Conversacion, conversacion_id).actualizada_en = ahora()


def _abiertas(db: Session, *condiciones) -> list[Oferta]:
    consulta = select(Oferta).where(Oferta.estado.in_(ABIERTAS), *condiciones)
    return list(db.scalars(consulta.with_for_update().execution_options(populate_existing=True)))


def anular(db: Session, texto: str, *condiciones) -> None:
    """Cierra las ofertas abiertas que cumplan las condiciones. Quien llama confirma."""
    for oferta in _abiertas(db, *condiciones):
        oferta.estado = "cancelada" if oferta.estado == "aceptada" else "anulada"
        anotar(db, oferta.conversacion_id, texto)


def _caducidad(db: Session, oferta: Oferta) -> tuple[str, str] | None:
    """Por qué una oferta abierta ya no vale (nuevo estado y explicación), o nada si sigue en pie."""
    if oferta.vence_en <= ahora():
        if oferta.estado == "aceptada":
            return "vencida", "El acuerdo venció sin confirmar la entrega. Pueden hacer una nueva oferta."
        return "vencida", "La oferta venció sin respuesta."
    conversacion = db.get(Conversacion, oferta.conversacion_id)
    p = db.get(Publicacion, oferta.publicacion_id) if oferta.publicacion_id else None
    partes = (conversacion.comprador_id, conversacion.vendedor_id)
    if not p or p.situacion != "activa" or any(db.get(Usuario, u).suspendido_en for u in partes):
        return "anulada", "La publicación ya no está disponible."
    if oferta.estado == "pendiente" and p.precio != oferta.precio_publicado:
        return "anulada", "El precio de la publicación cambió: la oferta ya no aplica."
    return None


def depurar(db: Session, *condiciones) -> None:
    """Pone al día las ofertas abiertas antes de mostrarlas o actuar sobre ellas, y confirma."""
    cambios = False
    for oferta in _abiertas(db, *condiciones):
        if caducidad := _caducidad(db, oferta):
            oferta.estado, texto = caducidad
            anotar(db, oferta.conversacion_id, texto)
            cambios = True
    if cambios:
        db.commit()
