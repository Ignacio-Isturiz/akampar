"""Tablas de publicaciones, sus fotos, los reportes y el registro de actividad."""

from datetime import datetime

from sqlalchemy import JSON, BigInteger, ForeignKey, Index, String, UniqueConstraint, false
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora
from app.identidad.modelos import nuevo_id

# Situación de una publicación. «oculta» la pone el panel y el dueño no puede revertirla.
SITUACIONES = ("activa", "pausada", "vendida", "oculta")


class Publicacion(Base):
    __tablename__ = "publicaciones"
    __table_args__ = (Index("ix_publicaciones_situacion_creada", "situacion", "creada_en"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    vendedor_id: Mapped[str] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    # Mientras existan publicaciones no se puede borrar su categoría (el panel lo impide).
    categoria_id: Mapped[str] = mapped_column(ForeignKey("categorias.id", ondelete="RESTRICT"), index=True)
    subcategoria_id: Mapped[str | None] = mapped_column(ForeignKey("categorias.id", ondelete="RESTRICT"), index=True)
    titulo: Mapped[str] = mapped_column(String(70))
    descripcion: Mapped[str] = mapped_column(String(600))
    estado: Mapped[str] = mapped_column(String(20))  # condición del artículo: «Buen estado», etc.
    precio: Mapped[int] = mapped_column(BigInteger)
    acepta_ofertas: Mapped[bool] = mapped_column(default=True, server_default=false())
    precio_minimo: Mapped[int] = mapped_column(BigInteger, default=0)
    entrega: Mapped[str] = mapped_column(String(10))
    ciudad: Mapped[str] = mapped_column(String(80), index=True)
    atributos: Mapped[dict[str, str]] = mapped_column(JSON, default=dict)
    situacion: Mapped[str] = mapped_column(String(10), default="activa")
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    actualizada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora, onupdate=ahora)


class Foto(Base):
    __tablename__ = "fotos_publicacion"
    __table_args__ = (UniqueConstraint("publicacion_id", "orden"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    publicacion_id: Mapped[str] = mapped_column(ForeignKey("publicaciones.id", ondelete="CASCADE"), index=True)
    orden: Mapped[int]  # 1 = principal; 0 = producto recortado para la tarjeta (fuera de la galería)
    clave: Mapped[str] = mapped_column(String(200), unique=True)


class Reporte(Base):
    """Un usuario avisa que una publicación incumple las normas. Uno por persona y publicación."""

    __tablename__ = "reportes"
    __table_args__ = (UniqueConstraint("publicacion_id", "usuario_id"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    publicacion_id: Mapped[str] = mapped_column(ForeignKey("publicaciones.id", ondelete="CASCADE"), index=True)
    usuario_id: Mapped[str] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    motivo: Mapped[str] = mapped_column(String(20))
    detalle: Mapped[str | None] = mapped_column(String(300))
    creado_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    # Lo llena el panel al revisarlo: «descartado», «oculta» o «suspendido».
    resuelto_en: Mapped[datetime | None] = mapped_column(FechaUTC)
    resolucion: Mapped[str | None] = mapped_column(String(20))
    resuelto_por: Mapped[str | None] = mapped_column(ForeignKey("usuarios.id", ondelete="SET NULL"))


class Actividad(Base):
    """Qué hizo cada usuario con sus publicaciones. Sin textos de la persona: solo acción y objeto."""

    __tablename__ = "actividad"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    usuario_id: Mapped[str | None] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    accion: Mapped[str] = mapped_column(String(30))
    publicacion_id: Mapped[str] = mapped_column(String(36), index=True)
    titulo: Mapped[str] = mapped_column(String(70))
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora, index=True)
