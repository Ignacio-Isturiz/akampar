"""Tabla de reseñas: una por venta y por cada parte."""

from datetime import datetime

from sqlalchemy import CheckConstraint, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, FechaUTC
from app.core.security import ahora
from app.identidad.modelos import nuevo_id
from app.mensajeria.modelos import Oferta


class Resena(Base):
    """Lo que `autor_id` opina de `calificado_id`. No se edita; se borra con la cuenta de cualquiera."""

    __tablename__ = "resenas"
    __table_args__ = (
        UniqueConstraint("oferta_id", "autor_id"),
        CheckConstraint("medios BETWEEN 0 AND 10", name="ck_resenas_medios"),
    )

    id: Mapped[str] = mapped_column(String(36), primary_key=True, default=nuevo_id)
    oferta_id: Mapped[str] = mapped_column(ForeignKey(Oferta.id, ondelete="CASCADE"))
    autor_id: Mapped[str] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    calificado_id: Mapped[str] = mapped_column(ForeignKey("usuarios.id", ondelete="CASCADE"), index=True)
    medios: Mapped[int]  # medias estrellas: 7 son 3,5
    texto: Mapped[str | None] = mapped_column(String(300))
    creada_en: Mapped[datetime] = mapped_column(FechaUTC, default=ahora)
    # El equipo ocultó el comentario; las estrellas siguen contando.
    oculta_en: Mapped[datetime | None] = mapped_column(FechaUTC)
