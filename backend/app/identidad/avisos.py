"""Correos de moderación: a los administradores por cada reporte o publicación por revisar, y al vendedor
sobre la revisión y las sanciones.

Se programan para después de responder y cuentan contra el tope diario de correos: si se agotó,
el aviso no sale pero la acción (reportar, ocultar, suspender) sí se completa.
"""

import logging

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import ajustes
from app.identidad import correo, limites
from app.identidad.modelos import Usuario

log = logging.getLogger("uvicorn.error")

MOTIVOS = {
    # Publicaciones
    "fraude": "Estafa o fraude",
    "prohibido": "Artículo prohibido",
    "falsificado": "Falsificación o réplica",
    "enganoso": "Información engañosa",
    "ubicacion": "La ubicación no corresponde",
    "ofensivo": "Contenido ofensivo",
    "spam": "Spam o publicación repetida",
    "otro": "Otro motivo",
    # Usuarios
    "acoso": "Acoso o amenazas",
    "estafa": "Intento de estafa",
    "suplantacion": "Suplanta a otra persona",
    "lugar_inseguro": "Me pidió ir a un lugar inseguro",
}


def _programar(db: Session, tareas: BackgroundTasks, destino: str, mensaje: correo.Mensaje) -> None:
    if limites.reservar_envio_diario(db, ajustes().correos_max_dia):
        correo.programar(tareas, destino, mensaje)
    else:
        log.warning("Aviso de moderación sin enviar: se alcanzó el tope diario de correos.")


def _correos_admins(db: Session) -> list[str]:
    consulta = select(Usuario.correo).where(Usuario.rol == "admin", Usuario.suspendido_en.is_(None))
    return list(db.scalars(consulta.order_by(Usuario.correo)))


def nuevo_reporte(db: Session, tareas: BackgroundTasks, que: str, motivo: str, detalle: str | None) -> None:
    """A cada administrador activo. `que` describe lo reportado: «la publicación «X» de Ana»."""
    cfg = ajustes()
    enlace = f"Revísalo en el panel: {cfg.url_panel}/reportes" if cfg.url_panel else "Revísalo en «Reportes» del panel."
    mensaje = correo.Mensaje(
        f"Nuevo reporte en Akampar: {MOTIVOS.get(motivo, motivo)}",
        f"Alguien reportó {que}.\n\n"
        f"Motivo: {MOTIVOS.get(motivo, motivo)}\n"
        f"Lo que escribió: {detalle or 'Sin detalle'}\n\n"
        f"{enlace}\n"
        "Responde en menos de 24 horas: las tiendas de aplicaciones lo exigen.",
    )
    for destino in _correos_admins(db):
        _programar(db, tareas, destino, mensaje)


def publicacion_en_revision(db: Session, tareas: BackgroundTasks, vendedor: Usuario, titulo: str) -> None:
    """Al vendedor y a cada administrador activo."""
    cfg = ajustes()
    recibida = correo.Mensaje(
        "Tu publicación está en revisión",
        f"Recibimos tu publicación «{titulo}». La revisamos antes de mostrarla y te avisamos "
        "cuando esté aprobada o si no se puede publicar.",
    )
    _programar(db, tareas, vendedor.correo, recibida)
    enlace = f"Revísala en el panel: {cfg.url_panel}/revision" if cfg.url_panel else "Revísala en «Revisión» del panel."
    por_revisar = correo.Mensaje(
        "Hay una publicación por revisar en Akampar",
        f"{vendedor.nombre} envió «{titulo}». Nadie la verá hasta que la apruebes.\n\n{enlace}",
    )
    for destino in _correos_admins(db):
        _programar(db, tareas, destino, por_revisar)


def publicacion_aprobada(db: Session, tareas: BackgroundTasks, destino: str, titulo: str, estado: str) -> None:
    mensaje = correo.Mensaje(
        "Aprobamos tu publicación en Akampar",
        f"Revisamos tu publicación «{titulo}» y cumple las normas: {estado}.",
    )
    _programar(db, tareas, destino, mensaje)


def publicacion_rechazada(db: Session, tareas: BackgroundTasks, destino: str, titulo: str, motivo: str) -> None:
    mensaje = correo.Mensaje(
        "Rechazamos tu publicación en Akampar",
        f"No publicaremos «{titulo}».\n\nMotivo: {motivo}" + _pie(),
    )
    _programar(db, tareas, destino, mensaje)


def _pie() -> str:
    return f"\n\nSi crees que es un error, escríbenos a {ajustes().correo_soporte} y lo revisamos."


def publicacion_oculta(db: Session, tareas: BackgroundTasks, destino: str, titulo: str, motivo: str) -> None:
    mensaje = correo.Mensaje(
        "Ocultamos una de tus publicaciones en Akampar",
        f"El equipo de Akampar ocultó tu publicación «{titulo}». Ya nadie la ve y no puedes editarla.\n\n"
        f"Motivo: {motivo}" + _pie(),
    )
    _programar(db, tareas, destino, mensaje)


def cuenta_suspendida(db: Session, tareas: BackgroundTasks, destino: str, motivo: str) -> None:
    mensaje = correo.Mensaje(
        "Suspendimos tu cuenta de Akampar",
        "El equipo de Akampar suspendió tu cuenta: ya no puedes ingresar y tus publicaciones no se muestran.\n\n"
        f"Motivo: {motivo}" + _pie(),
    )
    _programar(db, tareas, destino, mensaje)
