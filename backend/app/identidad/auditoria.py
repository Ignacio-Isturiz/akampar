"""Registro de acciones del panel."""

from sqlalchemy.orm import Session

from app.identidad.modelos import Auditoria


def anotar(db: Session, admin_id: str, accion: str, objeto_id: str) -> None:
    """No confirma la transacción: queda unida al cambio que describe."""
    db.add(Auditoria(admin_id=admin_id, accion=accion, objeto_id=objeto_id))
