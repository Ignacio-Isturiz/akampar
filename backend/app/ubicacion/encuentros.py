"""El punto de encuentro de un chat: proponer, aceptar y saber si sigue vigente.

La app nunca comparte el punto exacto del artículo: solo el lugar que alguien escribe aquí.
"""

from datetime import datetime, timedelta

from fastapi import BackgroundTasks
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ErrorApi
from app.core.security import ahora
from app.identidad import limites
from app.identidad.modelos import Usuario
from app.mensajeria import ofertas, vigencia
from app.mensajeria import servicio as chats
from app.mensajeria.modelos import Conversacion, Mensaje, Oferta
from app.notificaciones.servicio import notificar
from app.publicaciones.modelos import Publicacion
from app.publicaciones.servicio import PROHIBIDO
from app.ubicacion import esquemas, servicio, zona
from app.ubicacion.modelos import Encuentro, UbicacionPublicacion

PROPONER = limites.Regla("encuentro", 20, timedelta(hours=1))
# Sin acuerdo (publicaciones que no aceptan ofertas) no hay plazo: se limita la fecha.
PLAZO_SIN_ACUERDO = timedelta(days=7)
DESPUES_DE_LA_HORA = timedelta(hours=24)
MUY_CERCA_KM = 0.2


def _otro(c: Conversacion, usuario_id: str) -> str:
    return c.vendedor_id if usuario_id == c.comprador_id else c.comprador_id


def _puede_tratar(db: Session, usuario: Usuario, c: Conversacion) -> bool:
    try:
        chats.exigir_trato(db, usuario, _otro(c, usuario.id))
    except ErrorApi:
        return False
    return True


def _publicacion(db: Session, c: Conversacion) -> Publicacion | None:
    return db.get(Publicacion, c.publicacion_id) if c.publicacion_id else None


def _vendedor_respondio(db: Session, c: Conversacion) -> bool:
    consulta = select(Mensaje.id).where(
        Mensaje.conversacion_id == c.id, Mensaje.autor_id == c.vendedor_id, Mensaje.tipo == "texto"
    )
    return db.scalar(consulta.limit(1)) is not None


def _se_puede_proponer(db: Session, c: Conversacion, p: Publicacion | None, acuerdo: Oferta | None) -> bool:
    """Con acuerdo en plazo; o, si el artículo no acepta ofertas, cuando quien vende ya respondió."""
    if not p or p.situacion != "activa":
        return False
    if acuerdo:
        return True
    return not p.acepta_ofertas and not vigencia.reservadas(db, [p.id]) and _vendedor_respondio(db, c)


def _situacion(db: Session, usuario: Usuario, c: Conversacion, e: Encuentro) -> str:
    if e.oferta_id and (oferta := db.get(Oferta, e.oferta_id)):
        if oferta.estado == "completada":
            return "entregado"
        vigente = oferta.estado == "aceptada" and oferta.vence_en > ahora()
    else:
        p = _publicacion(db, c)
        vigente = bool(p and p.situacion == "activa" and e.cuando + DESPUES_DE_LA_HORA > ahora())
    return e.estado if vigente and _puede_tratar(db, usuario, c) else "sin_vigencia"


def _muy_cerca(db: Session, c: Conversacion, e: Encuentro) -> bool:
    fila = db.get(UbicacionPublicacion, c.publicacion_id) if c.publicacion_id else None
    if not fila or fila.aproximada:
        return False
    return zona.distancia_km(fila.lat, fila.lon, e.lat, e.lon) < MUY_CERCA_KM


def _salida(db: Session, usuario: Usuario, c: Conversacion, e: Encuentro) -> esquemas.Encuentro:
    estado = _situacion(db, usuario, c, e)
    visible = estado != "sin_vigencia"
    mio = e.autor_id == usuario.id
    return esquemas.Encuentro(
        id=e.id,
        nombre=e.nombre if visible else "",
        lat=e.lat if visible else None,
        lon=e.lon if visible else None,
        cuando=e.cuando,
        estado=estado,
        mio=mio,
        # Nunca a quien compra: le revelaría dónde está el artículo.
        cerca_de_tu_articulo=visible and mio and usuario.id == c.vendedor_id and _muy_cerca(db, c, e),
    )


def _actual(db: Session, conversacion_id: str) -> Encuentro | None:
    consulta = (
        select(Encuentro)
        .where(Encuentro.conversacion_id == conversacion_id, Encuentro.estado != "reemplazado")
        .order_by(Encuentro.creado_en.desc())
        .limit(1)
    )
    return db.scalar(consulta)


def estado(db: Session, usuario: Usuario, conversacion_id: str) -> esquemas.EstadoEncuentro:
    c = chats.al_dia(db, usuario, conversacion_id)
    p = _publicacion(db, c)
    acuerdo = ofertas.acuerdo_de(db, c.id)
    e = _actual(db, c.id)
    fila = db.get(UbicacionPublicacion, p.id) if p else None
    return esquemas.EstadoEncuentro(
        encuentro=_salida(db, usuario, c, e) if e else None,
        puede_proponer=_se_puede_proponer(db, c, p, acuerdo) and _puede_tratar(db, usuario, c),
        zona=servicio.zona_publica(fila),
        limite=acuerdo.vence_en if acuerdo else None,
    )


def _validar_hora(cuando: datetime, limite: datetime | None) -> None:
    if cuando <= ahora():
        raise ErrorApi(422, "Elige una hora que todavía no haya pasado.", "hora_invalida")
    if limite and cuando > limite:
        raise ErrorApi(422, "El encuentro debe ser antes de que venza el acuerdo.", "hora_invalida")
    if cuando > ahora() + PLAZO_SIN_ACUERDO:
        raise ErrorApi(422, "Elige un día dentro de la próxima semana.", "hora_invalida")


def _avisar(db: Session, tareas: BackgroundTasks, usuario: Usuario, c: Conversacion, titulo: str) -> None:
    # Sin nombrar el lugar: el aviso puede verse en la pantalla bloqueada.
    notificar(db, tareas, _otro(c, usuario.id), "oferta", titulo, f"Sobre «{c.titulo}».", f"/chat/{c.id}")


def proponer(
    db: Session, usuario: Usuario, conversacion_id: str, datos: esquemas.NuevoEncuentro, tareas: BackgroundTasks
) -> None:
    c = chats.al_dia(db, usuario, conversacion_id)
    chats.exigir_trato(db, usuario, _otro(c, usuario.id))
    p = _publicacion(db, c)
    acuerdo = ofertas.acuerdo_de(db, c.id)
    if not _se_puede_proponer(db, c, p, acuerdo):
        raise ErrorApi(409, "Primero tienen que llegar a un acuerdo.", "sin_acuerdo")
    servicio.exigir_en_colombia(datos.lat, datos.lon)
    if PROHIBIDO.search(datos.nombre):
        raise ErrorApi(422, "El nombre del lugar incluye contenido no permitido.", "contenido_prohibido")
    _validar_hora(datos.cuando, acuerdo.vence_en if acuerdo else None)
    limites.consumir(db, (PROPONER, usuario.id))
    if anterior := _actual(db, c.id):
        anterior.estado = "reemplazado"
    db.add(
        Encuentro(
            conversacion_id=c.id,
            oferta_id=acuerdo.id if acuerdo else None,
            autor_id=usuario.id,
            nombre=datos.nombre,
            lat=datos.lat,
            lon=datos.lon,
            cuando=datos.cuando,
        )
    )
    vigencia.anotar(db, c.id, "Se propuso un punto de encuentro.", usuario.id)
    _avisar(db, tareas, usuario, c, "Tienes una propuesta de encuentro")
    db.commit()


def aceptar(db: Session, usuario: Usuario, conversacion_id: str, encuentro_id: str, tareas: BackgroundTasks) -> None:
    c = chats.al_dia(db, usuario, conversacion_id)
    chats.exigir_trato(db, usuario, _otro(c, usuario.id))
    e = db.get(Encuentro, encuentro_id, with_for_update=True)
    if not e or e.conversacion_id != c.id:
        raise ErrorApi(404, "No encontramos ese encuentro.", "no_existe")
    if e.autor_id == usuario.id or _situacion(db, usuario, c, e) != "propuesto":
        raise ErrorApi(409, "Esa propuesta ya cambió. Actualiza el chat.", "encuentro_cambio")
    e.estado = "aceptado"
    vigencia.anotar(db, c.id, "Punto de encuentro aceptado.", usuario.id)
    _avisar(db, tareas, usuario, c, "Aceptaron el punto de encuentro")
    db.commit()
