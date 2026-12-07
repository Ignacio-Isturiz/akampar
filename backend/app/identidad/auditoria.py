"""Registro de acciones del panel."""

from sqlalchemy.orm import Session

from app.identidad.modelos import Auditoria


def anotar(db: Session, admin_id: str | None, accion: str, objeto_id: str, detalle: str | None = None) -> None:
    """No confirma la transacción: queda unida al cambio que describe.

    `detalle` guarda el nombre de lo que se borra (publicación, categoría o campo). Nunca datos de personas:
    al eliminar una cuenta no puede quedar su nombre.
    """
    db.add(Auditoria(admin_id=admin_id, accion=accion, objeto_id=objeto_id, detalle=detalle))
