"""«¿Dónde escuchaste de Akampar?», la pregunta del primer arranque.

Es anónima: se guarda el canal y la plataforma, sin cuenta, dirección IP ni identificador del teléfono.
"""

from datetime import timedelta
from typing import Literal

from fastapi import APIRouter
from sqlalchemy import func, select

from app.identidad import limites
from app.identidad.esquemas import Esquema
from app.identidad.modelos import Origen
from app.identidad.rutas import Db, Ip
from app.identidad.rutas_admin import Admin

Canal = Literal["instagram", "tiktok", "amigo", "google", "otro"]
# Por red, no por persona: un operador móvil puede sacar a muchas por la misma dirección.
RESPONDER = limites.Regla("origen", 30, timedelta(hours=1))


class Respuesta(Esquema):
    canal: Canal
    plataforma: Literal["android", "ios", "web"]


class Conteo(Esquema):
    canal: Canal
    total: int


publico = APIRouter(prefix="/api/v1/origen", tags=["primer arranque"])
panel = APIRouter(prefix="/api/v1/admin/origenes", tags=["panel: usuarios"])


@publico.post("", status_code=204)
def responder(datos: Respuesta, db: Db, ip: Ip) -> None:
    limites.consumir(db, (RESPONDER, ip))
    db.add(Origen(canal=datos.canal, plataforma=datos.plataforma))
    db.commit()


@panel.get("")
def contar(db: Db, admin: Admin) -> list[Conteo]:
    consulta = select(Origen.canal, func.count()).group_by(Origen.canal).order_by(func.count().desc(), Origen.canal)
    return [Conteo(canal=canal, total=total) for canal, total in db.execute(consulta)]
