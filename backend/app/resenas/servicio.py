"""Dejar, leer y reportar reseñas.

Quien recibe una reseña nunca la ve: solo su promedio. Los demás la leen sin saber de quién es.
"""

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ErrorApi
from app.core.security import ahora
from app.identidad import limites
from app.identidad.modelos import Usuario
from app.mensajeria.modelos import Conversacion
from app.publicaciones import servicio as publicaciones
from app.publicaciones.esquemas import NuevoReporteUsuario
from app.publicaciones.modelos import Reporte
from app.resenas import consultas, esquemas
from app.resenas.modelos import Resena

# Un perfil muestra las más recientes.
MAX_RESENAS = 50


def calificar(db: Session, usuario: Usuario, conversacion_id: str, datos: esquemas.NuevaResena) -> None:
    """Califica a la otra parte de la última venta confirmada en el chat. Una vez y dentro del plazo."""
    c = db.get(Conversacion, conversacion_id)
    if not c or usuario.id not in (c.comprador_id, c.vendedor_id):
        raise ErrorApi(404, "No encontramos esa conversación.", "no_existe")
    venta = consultas.ultima_venta(db, c.id)
    if not venta:
        raise ErrorApi(409, "Podrás calificar cuando se confirme la entrega.", "sin_venta")
    if consultas.ya_califico(db, venta, usuario.id):
        raise ErrorApi(409, "Ya calificaste esta venta.", "ya_calificada")
    if consultas.plazo_de(venta) <= ahora():
        raise ErrorApi(409, "El plazo para calificar esta venta terminó.", "plazo_vencido")
    if datos.texto and publicaciones.PROHIBIDO.search(datos.texto):
        raise ErrorApi(422, "El comentario incluye contenido no permitido en Akampar.", "contenido_prohibido")
    db.add(
        Resena(
            oferta_id=venta.id,
            autor_id=usuario.id,
            calificado_id=c.vendedor_id if usuario.id == c.comprador_id else c.comprador_id,
            medios=int(datos.estrellas * 2),
            texto=datos.texto or None,
        )
    )
    try:
        db.commit()
    except IntegrityError as error:  # el mismo envío llegó dos veces a la vez
        db.rollback()
        raise ErrorApi(409, "Ya calificaste esta venta.", "ya_calificada") from error


def de_otra_persona(db: Session, usuario: Usuario, calificado_id: str) -> list[esquemas.ResenaAnonima]:
    if calificado_id == usuario.id:
        raise ErrorApi(403, "De tus reseñas solo puedes ver el promedio.", "resenas_propias")
    calificado = db.get(Usuario, calificado_id)
    if not calificado or calificado.suspendido_en:
        raise ErrorApi(404, "Este perfil ya no está disponible.", "no_existe")
    consulta = (
        select(Resena)
        .where(Resena.calificado_id == calificado_id)
        .order_by(Resena.creada_en.desc(), Resena.id)
        .limit(MAX_RESENAS)
    )
    return [
        esquemas.ResenaAnonima(
            id=r.id,
            estrellas=r.medios / 2,
            texto=None if r.oculta_en else r.texto,
            mes=f"{r.creada_en:%Y-%m}",
        )
        for r in db.scalars(consulta)
    ]


def reportar(
    db: Session, usuario: Usuario, resena_id: str, datos: NuevoReporteUsuario, tareas: BackgroundTasks
) -> None:
    resena = db.get(Resena, resena_id)
    # De las propias no se reporta nada: confirmar que existen ya diría cuáles son.
    if not resena or usuario.id == resena.calificado_id:
        raise ErrorApi(404, "Esa reseña ya no está disponible.", "no_existe")
    if usuario.id == resena.autor_id:
        raise ErrorApi(422, "No puedes reportar tu propia reseña.", "reporte_propio")
    limites.consumir(db, (limites.REPORTAR, usuario.id))
    ya = db.scalar(select(Reporte.id).where(Reporte.resena_id == resena.id, Reporte.usuario_id == usuario.id))
    if not ya:
        reporte = Reporte(resena_id=resena.id, usuario_id=usuario.id, motivo=datos.motivo, detalle=datos.detalle)
        publicaciones.guardar_reporte(db, reporte, tareas, "el comentario de una reseña")
