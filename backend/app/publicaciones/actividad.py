"""Registro de actividad de los usuarios con sus publicaciones."""

from sqlalchemy.orm import Session

from app.publicaciones.modelos import Actividad, Publicacion


def anotar(db: Session, usuario_id: str, accion: str, publicacion: Publicacion) -> None:
    """No confirma la transacción: queda unida al cambio que describe."""
    db.add(Actividad(usuario_id=usuario_id, accion=accion, publicacion_id=publicacion.id, titulo=publicacion.titulo))
