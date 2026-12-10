"""Perfil público de un vendedor y reportes contra una persona (no contra una publicación)."""

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ErrorApi
from app.identidad import limites
from app.identidad import perfil as fotos_perfil
from app.identidad.modelos import Usuario
from app.publicaciones import esquemas, servicio
from app.publicaciones.modelos import Publicacion, Reporte
from app.resenas import consultas as resenas

# Un perfil muestra las más recientes; quien quiera más, busca.
MAX_PUBLICACIONES = 60


def _visible(db: Session, vendedor_id: str) -> Usuario:
    """Las cuentas suspendidas no se muestran, igual que sus publicaciones."""
    usuario = db.get(Usuario, vendedor_id)
    if not usuario or usuario.suspendido_en:
        raise ErrorApi(404, "Este perfil ya no está disponible.", "no_existe")
    return usuario


def perfil(db: Session, vendedor_id: str) -> esquemas.PerfilPublico:
    """Sin correo ni teléfono: solo lo que ya se ve junto a sus publicaciones."""
    usuario = _visible(db, vendedor_id)
    consulta = (
        select(Publicacion)
        .where(Publicacion.vendedor_id == usuario.id, Publicacion.situacion == "activa")
        .order_by(Publicacion.creada_en.desc(), Publicacion.id)
        .limit(MAX_PUBLICACIONES)
    )
    return esquemas.PerfilPublico(
        id=usuario.id,
        nombre=usuario.nombre,
        ciudad=usuario.ciudad,
        foto=fotos_perfil.url_foto(usuario),
        desde=usuario.creado_en,
        reputacion=resenas.reputacion(db, usuario.id),
        publicaciones=servicio.tarjetas(db, list(db.scalars(consulta))),
    )


def reportar(
    db: Session, usuario: Usuario, vendedor_id: str, datos: esquemas.NuevoReporteUsuario, tareas: BackgroundTasks
) -> None:
    reportado = _visible(db, vendedor_id)
    if reportado.id == usuario.id:
        raise ErrorApi(422, "No puedes reportarte a ti mismo.", "reporte_propio")
    limites.consumir(db, (limites.REPORTAR, usuario.id))
    ya = db.scalar(select(Reporte.id).where(Reporte.reportado_id == reportado.id, Reporte.usuario_id == usuario.id))
    if not ya:
        reporte = Reporte(reportado_id=reportado.id, usuario_id=usuario.id, motivo=datos.motivo, detalle=datos.detalle)
        servicio.guardar_reporte(db, reporte, tareas, f"al usuario {reportado.nombre}")
