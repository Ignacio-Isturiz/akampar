"""Tablas del chat: conversaciones, mensajes, ofertas y bloqueos."""

from datetime import datetime

from sqlalchemy import BigInteger, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora
from app.identidad.modelos import USUARIOS_ID, nuevo_id


class Conversacion(Base):
    """Una por publicación y comprador. Si la publicación se borra, el chat se conserva."""

    __tablename__ = "conversaciones"
    __table_args__ = (UniqueConstraint("publicacion_id", "comprador_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    publicacion_id: Mapped[str | None] = mapped_column(ForeignKey("publicaciones.id", ondelete="SET NULL"), index=True)
    titulo: Mapped[str] = mapped_column(String(70))  # el de la publicación al empezar a hablar
    comprador_id: Mapped[str] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    vendedor_id: Mapped[str] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    actualizada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    # Número del último mensaje que vio cada parte.
    leido_comprador: Mapped[int] = mapped_column(default=0, server_default="0")
    leido_vendedor: Mapped[int] = mapped_column(default=0, server_default="0")


class Oferta(Base):
    """Una propuesta de precio. Aceptada, es el acuerdo que reserva el artículo hasta `vence_en`.

    Estados: pendiente, aceptada, completada (entregada), rechazada, contraofertada, retirada,
    cancelada (acuerdo deshecho), anulada (ya no aplica) y vencida.
    """

    __tablename__ = "ofertas"
    __table_args__ = (Index("ix_ofertas_publicacion_estado", "publicacion_id", "estado"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    conversacion_id: Mapped[str] = mapped_column(ForeignKey("conversaciones.id", ondelete="CASCADE"), index=True)
    publicacion_id: Mapped[str | None] = mapped_column(ForeignKey("publicaciones.id", ondelete="SET NULL"))
    autor_id: Mapped[str] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    monto: Mapped[int] = mapped_column(BigInteger)
    precio_publicado: Mapped[int] = mapped_column(BigInteger)
    estado: Mapped[str] = mapped_column(String(15), default="pendiente")
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    vence_en: Mapped[datetime] = mapped_column(FechaUTC)
    completada_en: Mapped[datetime | None] = mapped_column(FechaUTC)  # cuándo se confirmó la entrega


class Mensaje(Base):
    """«texto» lo escribe una persona; «oferta» muestra una oferta; «sistema» cuenta lo que pasó."""

    __tablename__ = "mensajes"
    __table_args__ = (Index("ix_mensajes_conversacion", "conversacion_id", "id"),)

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    conversacion_id: Mapped[str] = mapped_column(ForeignKey("conversaciones.id", ondelete="CASCADE"))
    autor_id: Mapped[str | None] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), index=True)
    tipo: Mapped[str] = mapped_column(String(10))
    texto: Mapped[str] = mapped_column(String(500), default="")
    oferta_id: Mapped[str | None] = mapped_column(ForeignKey("ofertas.id", ondelete="CASCADE"), index=True)
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)


class Bloqueo(Base):
    """`usuario_id` no quiere saber nada de `bloqueado_id`: ninguno de los dos puede escribirle al otro."""

    __tablename__ = "bloqueos"

    usuario_id: Mapped[str] = mapped_column(ForeignKey(USUARIOS_ID, ondelete="CASCADE"), primary_key=True)
    bloqueado_id: Mapped[str] = mapped_column(
        ForeignKey(USUARIOS_ID, ondelete="CASCADE"), primary_key=True, index=True
    )
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
