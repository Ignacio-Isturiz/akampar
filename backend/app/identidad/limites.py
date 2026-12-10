"""Límites contra fuerza bruta y abuso, guardados en PostgreSQL."""

from dataclasses import dataclass
from datetime import datetime, timedelta
from math import ceil

from sqlalchemy import delete, select, text
from sqlalchemy.orm import Session

from app.core.config import ajustes
from app.core.errors import ErrorApi
from app.core.security import ahora, hash_token
from app.identidad.modelos import Intento

MENSAJE = "Demasiados intentos. Espera un momento e inténtalo de nuevo."
_DIA = timedelta(days=1)


@dataclass(frozen=True)
class Regla:
    nombre: str
    maximo: int
    ventana: timedelta
    espera_desde: int | None = None  # a partir de cuántos intentos se exigen pausas crecientes
    pausa_fija: timedelta | None = None


LOGIN_CUENTA_IP = Regla("login-cuenta-ip", 5, timedelta(minutes=15), espera_desde=3)
LOGIN_CUENTA = Regla("login-cuenta", 20, timedelta(minutes=15))
LOGIN_IP = Regla("login-ip", 30, timedelta(minutes=15))
CODIGO_CORREO = Regla("codigo-correo", 15, timedelta(minutes=15))
PETICION_IP = Regla("peticion-ip", 40, timedelta(minutes=15))
ENVIO_SEGUIDO = Regla("envio-correo", 5, timedelta(hours=1), pausa_fija=timedelta(seconds=60))
FIRMA_FOTO = Regla("firma-foto", 60, timedelta(hours=1))
RECORTAR = Regla("recortar", 30, timedelta(hours=1))
AUTORRELLENAR = Regla("autorrellenar", 20, timedelta(hours=1))
PUBLICAR = Regla("publicar", 20, timedelta(days=1))
EDITAR = Regla("editar", 60, timedelta(days=1))
REPORTAR = Regla("reportar", 20, timedelta(hours=1))
CHATEAR = Regla("chatear", 120, timedelta(minutes=10))
NUEVO_CHAT = Regla("nuevo-chat", 30, timedelta(days=1))
# Por persona y publicación: sin tope se podría adivinar el precio mínimo a punta de intentos.
OFERTAR = Regla("ofertar", 8, timedelta(days=1))
CONFIRMAR_ENTREGA = Regla("confirmar-entrega", 8, timedelta(hours=1))
_CORREOS_DIA = "correos-dia"


def _clave(regla: Regla, sujeto: str) -> str:
    return f"{regla.nombre}:{hash_token(sujeto)[:40]}"


def _bloquear_clave(db: Session, clave: str) -> None:
    """Serializa peticiones simultáneas sobre la misma clave para que no salten el límite."""
    if db.get_bind().dialect.name == "postgresql":
        db.execute(text("SELECT pg_advisory_xact_lock(hashtext(:clave))"), {"clave": clave})


def _fechas(db: Session, clave: str, ventana: timedelta) -> list[datetime]:
    consulta = select(Intento.creado_en).where(Intento.clave == clave, Intento.creado_en > ahora() - ventana)
    return list(db.scalars(consulta.order_by(Intento.creado_en)))


def _libre_en(regla: Regla, fechas: list[datetime]) -> datetime | None:
    if not fechas:
        return None
    if len(fechas) >= regla.maximo:
        return fechas[0] + regla.ventana
    if regla.pausa_fija:
        return fechas[-1] + regla.pausa_fija
    if regla.espera_desde and len(fechas) >= regla.espera_desde:
        return fechas[-1] + timedelta(seconds=2 ** (len(fechas) - regla.espera_desde + 1))
    return None


def consumir(db: Session, *pares: tuple[Regla, str]) -> None:
    """Cuenta un intento en cada regla; si alguna está agotada responde 429 y no cuenta ninguno."""
    if ajustes().limites_apagados:
        return
    claves = [(regla, _clave(regla, sujeto)) for regla, sujeto in pares]
    for regla, clave in sorted(claves, key=lambda par: par[1]):
        _bloquear_clave(db, clave)
        libre = _libre_en(regla, _fechas(db, clave, regla.ventana))
        if libre and libre > ahora():
            db.rollback()
            segundos = ceil((libre - ahora()).total_seconds())
            raise ErrorApi(429, MENSAJE, "demasiados_intentos", reintentarEn=max(segundos, 1))
    db.add_all(Intento(clave=clave) for _, clave in claves)
    db.commit()


def olvidar(db: Session, *pares: tuple[Regla, str]) -> None:
    db.execute(delete(Intento).where(Intento.clave.in_([_clave(r, s) for r, s in pares])))
    db.commit()


def reservar_envio_diario(db: Session, maximo: int) -> bool:
    """Tope global para no agotar la cuota del proveedor de correo."""
    _bloquear_clave(db, _CORREOS_DIA)
    db.execute(delete(Intento).where(Intento.creado_en < ahora() - _DIA))
    disponible = len(_fechas(db, _CORREOS_DIA, _DIA)) < maximo
    if disponible:
        db.add(Intento(clave=_CORREOS_DIA))
    db.commit()
    return disponible
