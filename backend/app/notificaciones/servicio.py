"""Crear avisos, leerlos y registrar los navegadores que quieren recibirlos por push."""

import json

from fastapi import BackgroundTasks
from sqlalchemy import Engine, delete, func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.config import ajustes
from app.core.errors import ErrorApi
from app.core.security import ahora
from app.identidad.modelos import Sesion
from app.notificaciones import esquemas, push
from app.notificaciones.modelos import Notificacion, SuscripcionPush

# Navegadores por persona: al pasarse se olvida el más antiguo.
MAX_SUSCRIPCIONES = 10


def _recortar(texto: str, maximo: int) -> str:
    return texto if len(texto) <= maximo else f"{texto[: maximo - 1]}…"


def _destinos(db: Session, usuario_id: str) -> list[push.Destino]:
    """Solo navegadores cuya sesión sigue abierta: al salir o suspender la cuenta dejan de recibir."""
    consulta = (
        select(SuscripcionPush)
        .join(Sesion, Sesion.id == SuscripcionPush.sesion_id)
        .where(SuscripcionPush.usuario_id == usuario_id, Sesion.revocada_en.is_(None), Sesion.vence_en > ahora())
    )
    return [push.Destino(s.id, s.endpoint, s.p256dh, s.auth) for s in db.scalars(consulta)]


def _enviar_push(motor: Engine, destinos: list[push.Destino], carga: str) -> None:
    if caducadas := push.enviar(destinos, carga):
        with Session(motor) as db:
            db.execute(delete(SuscripcionPush).where(SuscripcionPush.id.in_(caducadas)))
            db.commit()


def notificar(
    db: Session,
    tareas: BackgroundTasks | None,
    usuario_id: str,
    tipo: str,
    titulo: str,
    texto: str,
    destino: str = "",
) -> None:
    """Guarda el aviso (quien llama confirma) y, con `tareas`, lo envía por push después de responder."""
    aviso = Notificacion(
        usuario_id=usuario_id,
        tipo=tipo,
        titulo=_recortar(titulo, 100),
        texto=_recortar(texto, 500),
        destino=destino,
    )
    db.add(aviso)
    empujar(db, tareas, usuario_id, aviso.titulo, aviso.texto, destino)


def empujar(
    db: Session, tareas: BackgroundTasks | None, usuario_id: str, titulo: str, texto: str, destino: str = ""
) -> None:
    """Solo la push, sin guardarla en la lista de avisos (para los mensajes del chat)."""
    if tareas is None or not ajustes().push_configurado:
        return
    if destinos := _destinos(db, usuario_id):
        carga = {"title": _recortar(titulo, 100), "body": _recortar(texto, 500), "url": destino or "/notificaciones"}
        tareas.add_task(_enviar_push, db.get_bind(), destinos, json.dumps(carga, ensure_ascii=False))


def dar_bienvenida(db: Session, usuario_id: str) -> None:
    texto = "Publica tu primer artículo deportivo: lo revisamos y te avisamos cuando se vea."
    notificar(db, None, usuario_id, "cuenta", "Bienvenido a Akampar", texto, "/publicar")


def sin_leer(db: Session, usuario_id: str) -> int:
    consulta = select(func.count()).select_from(Notificacion)
    return db.scalar(consulta.where(Notificacion.usuario_id == usuario_id, Notificacion.leida_en.is_(None)))


def listar(db: Session, usuario_id: str, filtro: esquemas.FiltroAvisos) -> esquemas.PaginaAvisos:
    donde = Notificacion.usuario_id == usuario_id
    filas = db.scalars(
        select(Notificacion)
        .where(donde)
        .order_by(Notificacion.creada_en.desc(), Notificacion.id)
        .offset((filtro.pagina - 1) * filtro.por_pagina)
        .limit(filtro.por_pagina)
    )
    items = [
        esquemas.Aviso(
            id=n.id,
            tipo=n.tipo,
            titulo=n.titulo,
            texto=n.texto,
            destino=n.destino,
            creada_en=n.creada_en,
            leida=n.leida_en is not None,
        )
        for n in filas
    ]
    return esquemas.PaginaAvisos(
        items=items,
        total=db.scalar(select(func.count()).select_from(Notificacion).where(donde)),
        sin_leer=sin_leer(db, usuario_id),
        pagina=filtro.pagina,
        por_pagina=filtro.por_pagina,
    )


def marcar_leidas(db: Session, usuario_id: str, ids: list[str] | None) -> None:
    consulta = update(Notificacion).where(Notificacion.usuario_id == usuario_id, Notificacion.leida_en.is_(None))
    if ids is not None:
        consulta = consulta.where(Notificacion.id.in_(ids))
    db.execute(consulta.values(leida_en=ahora()))
    db.commit()


def eliminar(db: Session, usuario_id: str, aviso_id: str) -> None:
    """Borra solo si es suyo; repetirlo o pedir uno ajeno no hace nada."""
    db.execute(delete(Notificacion).where(Notificacion.id == aviso_id, Notificacion.usuario_id == usuario_id))
    db.commit()


def suscribir(db: Session, usuario_id: str, sesion_id: str, datos: esquemas.Suscripcion) -> None:
    """Alta o actualización: si otra cuenta usaba este navegador, pasa a ser de quien está ahora."""
    if not push.endpoint_permitido(datos.endpoint):
        raise ErrorApi(422, "Este navegador no permite recibir avisos.", "push_desconocido")
    try:
        _guardar_suscripcion(db, usuario_id, sesion_id, datos)
    except IntegrityError:  # dos pestañas a la vez: la otra ya creó la fila, ahora se actualiza
        db.rollback()
        _guardar_suscripcion(db, usuario_id, sesion_id, datos)


def _guardar_suscripcion(db: Session, usuario_id: str, sesion_id: str, datos: esquemas.Suscripcion) -> None:
    fila = db.scalar(select(SuscripcionPush).where(SuscripcionPush.endpoint == datos.endpoint))
    if not fila:
        fila = SuscripcionPush(endpoint=datos.endpoint)
        db.add(fila)
    fila.usuario_id, fila.sesion_id = usuario_id, sesion_id
    fila.p256dh, fila.auth = datos.keys.p256dh, datos.keys.auth
    db.flush()
    otras = select(SuscripcionPush.id).where(SuscripcionPush.usuario_id == usuario_id, SuscripcionPush.id != fila.id)
    if sobran := list(db.scalars(otras.order_by(SuscripcionPush.creada_en.desc()).offset(MAX_SUSCRIPCIONES - 1))):
        db.execute(delete(SuscripcionPush).where(SuscripcionPush.id.in_(sobran)))
    db.commit()


def desuscribir(db: Session, usuario_id: str, endpoint: str) -> None:
    propia = (SuscripcionPush.endpoint == endpoint, SuscripcionPush.usuario_id == usuario_id)
    db.execute(delete(SuscripcionPush).where(*propia))
    db.commit()
