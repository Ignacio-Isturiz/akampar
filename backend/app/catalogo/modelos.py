"""Tablas del catálogo: categorías (dos niveles) y los atributos que pide cada una."""

from datetime import datetime

from sqlalchemy import JSON, ForeignKey, String, UniqueConstraint, false
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora
from app.identidad.modelos import nuevo_id


class Categoria(Base):
    __tablename__ = "categorias"

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    # Vacío en las categorías principales.
    padre_id: Mapped[str | None] = mapped_column(ForeignKey("categorias.id"), index=True)
    nombre: Mapped[str] = mapped_column(String(60))
    # Estable aunque cambie el nombre: formará parte de las direcciones públicas.
    slug: Mapped[str] = mapped_column(String(130), unique=True)
    orden: Mapped[int] = mapped_column(default=0)
    activa: Mapped[bool] = mapped_column(default=True)
    creada_en: Mapped[datetime | None] = mapped_column(FechaUTC, default=ahora)


class Atributo(Base):
    __tablename__ = "atributos"
    __table_args__ = (UniqueConstraint("categoria_id", "clave"),)

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    categoria_id: Mapped[str] = mapped_column(ForeignKey("categorias.id", ondelete="RESTRICT"), index=True)
    nombre: Mapped[str] = mapped_column(String(60))
    clave: Mapped[str] = mapped_column(String(60))
    tipo: Mapped[str] = mapped_column(String(10))
    opciones: Mapped[list[str]] = mapped_column(JSON, default=list)
    obligatorio: Mapped[bool] = mapped_column(default=False)
    # Se ofrece como filtro en Buscar (con sus valores y cuántas publicaciones tiene cada uno).
    filtrable: Mapped[bool] = mapped_column(default=False, server_default=false())
    orden: Mapped[int] = mapped_column(default=0)
    activo: Mapped[bool] = mapped_column(default=True)
