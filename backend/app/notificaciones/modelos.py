"""Avisos dentro de la app y navegadores que aceptaron recibirlos por push."""

from datetime import datetime

from sqlalchemy import ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora
from app.identidad.modelos import nuevo_id


class Notificacion(Base):
    __tablename__ = "notificaciones"
    __table_args__ = (Index("ix_notificaciones_usuario_creada", "usuario_id", "creada_en"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    usuario_id: Mapped[str] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"))
    tipo: Mapped[str] = mapped_column(String(20))
    titulo: Mapped[str] = mapped_column(String(100))
    texto: Mapped[str] = mapped_column(String(500))
    destino: Mapped[str] = mapped_column(String(200), default="")  # ruta de la app; vacío = no lleva a ninguna
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    leida_en: Mapped[datetime | None] = mapped_column(FechaUTC)


class SuscripcionPush(Base):
    """Un navegador con los avisos activados. Solo recibe mientras siga abierta la sesión que lo registró."""

    __tablename__ = "suscripciones_push"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    usuario_id: Mapped[str] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    sesion_id: Mapped[str] = mapped_column(ForeignKey("sesiones.id", ondelete="CASCADE"), index=True)
    endpoint: Mapped[str] = mapped_column(String(1000), unique=True)
    p256dh: Mapped[str] = mapped_column(String(200))
    auth: Mapped[str] = mapped_column(String(100))
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
