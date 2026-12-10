"""Lecturas que usan el chat y los perfiles. Solo depende de las tablas, para no cruzar módulos."""

from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.security import ahora
from app.mensajeria.modelos import Oferta
from app.resenas.esquemas import Reputacion, ResenaDelChat
from app.resenas.modelos import Resena

PLAZO = timedelta(days=14)


def reputacion(db: Session, usuario_id: str) -> Reputacion:
    consulta = select(func.avg(Resena.medios), func.count(Resena.id)).where(Resena.calificado_id == usuario_id)
    medios, total = db.execute(consulta).one()
    return Reputacion(promedio=round(float(medios) / 2, 1) if total else None, total=total)


def ultima_venta(db: Session, conversacion_id: str) -> Oferta | None:
    consulta = select(Oferta).where(Oferta.conversacion_id == conversacion_id, Oferta.completada_en.is_not(None))
    return db.scalar(consulta.order_by(Oferta.completada_en.desc()).limit(1))


def plazo_de(venta: Oferta) -> datetime:
    return venta.completada_en + PLAZO


def ya_califico(db: Session, venta: Oferta, autor_id: str) -> bool:
    consulta = select(Resena.id).where(Resena.oferta_id == venta.id, Resena.autor_id == autor_id)
    return db.scalar(consulta) is not None


def del_chat(db: Session, conversacion_id: str, usuario_id: str) -> ResenaDelChat | None:
    if not (venta := ultima_venta(db, conversacion_id)):
        return None
    enviada = ya_califico(db, venta, usuario_id)
    if not enviada and plazo_de(venta) <= ahora():
        return None
    return ResenaDelChat(estado="enviada" if enviada else "pendiente", vence_en=plazo_de(venta))
