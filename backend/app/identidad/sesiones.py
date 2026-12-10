"""Sesiones: acceso de corta duración y token de renovación que rota."""

from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.config import ajustes
from app.core.errors import ErrorApi
from app.core.security import ahora, crear_token_acceso, hash_token, nuevo_token
from app.identidad.modelos import Identidad, Sesion, TokenRenovacion, Usuario
from app.notificaciones.modelos import SuscripcionPush

DURACION_RENOVACION = timedelta(days=30)
# La sesión del panel no se alarga al renovarla: pasado este tiempo hay que volver a entrar.
DURACION_ADMIN = timedelta(hours=8)
# Dos pestañas pueden renovar a la vez: dentro de este margen no se considera robo.
MARGEN_CONCURRENCIA = timedelta(seconds=10)


@dataclass(frozen=True)
class Credenciales:
    usuario: Usuario
    acceso: str
    renovacion: str


def proveedor_de(db: Session, usuario: Usuario) -> str:
    if usuario.hash_contrasena:
        return "correo"
    return db.scalar(select(Identidad.proveedor).where(Identidad.usuario_id == usuario.id)) or "correo"


def _emitir(db: Session, usuario: Usuario, sesion: Sesion) -> Credenciales:
    renovacion = nuevo_token()
    db.add(TokenRenovacion(hash=hash_token(renovacion), sesion_id=sesion.id))
    db.commit()
    return Credenciales(usuario, crear_token_acceso(usuario.id, sesion.id), renovacion)


def exigir_activa(usuario: Usuario) -> None:
    # Solo se llega aquí con la identidad ya comprobada (contraseña, Google o Apple): el motivo es suyo.
    if usuario.suspendido_en:
        raise ErrorApi(
            423,
            "Tu cuenta está suspendida. Escríbenos si crees que es un error.",
            "cuenta_suspendida",
            motivo=usuario.motivo_suspension,
            soporte=ajustes().correo_soporte,
        )


def abrir(db: Session, usuario: Usuario, ambito: str = "usuario") -> Credenciales:
    # Punto único: ninguna forma de ingreso abre sesión a una cuenta suspendida.
    exigir_activa(usuario)
    duracion = DURACION_ADMIN if ambito == "admin" else DURACION_RENOVACION
    db.execute(delete(Sesion).where(Sesion.usuario_id == usuario.id, Sesion.vence_en < ahora()))
    sesion = Sesion(usuario_id=usuario.id, vence_en=ahora() + duracion, ambito=ambito)
    db.add(sesion)
    db.flush()
    return _emitir(db, usuario, sesion)


def revocar_todas(db: Session, usuario_id: str, excepto: str | None = None) -> None:
    consulta = update(Sesion).where(Sesion.usuario_id == usuario_id, Sesion.revocada_en.is_(None))
    if excepto:
        consulta = consulta.where(Sesion.id != excepto)
    db.execute(consulta.values(revocada_en=ahora()))


def vigente(sesion: Sesion | None) -> bool:
    return sesion is not None and sesion.revocada_en is None and sesion.vence_en > ahora()


def _expirada() -> ErrorApi:
    return ErrorApi(401, "Tu sesión terminó. Inicia sesión de nuevo.", "sesion_expirada")


def _castigar_reutilizacion(db: Session, sesion: Sesion, registro: TokenRenovacion) -> None:
    """Un token ya usado vuelve a aparecer.

    Si el que lo reemplazó también se usó, hay dos portadores: lo copiaron y se cierra todo.
    Si nunca se usó, puede que la respuesta se perdiera (red móvil): se cierra solo esta sesión.
    """
    posterior = select(TokenRenovacion.hash).where(
        TokenRenovacion.sesion_id == sesion.id, TokenRenovacion.usado_en > registro.usado_en
    )
    if db.scalar(posterior.limit(1)):
        revocar_todas(db, sesion.usuario_id)
    else:
        sesion.revocada_en = ahora()
    db.commit()


def renovar(db: Session, token: str, ambito: str = "usuario") -> Credenciales:
    registro = db.get(TokenRenovacion, hash_token(token), with_for_update=True)
    sesion = db.get(Sesion, registro.sesion_id) if registro else None
    if not vigente(sesion) or sesion.ambito != ambito:
        # Si la cerró una suspensión, quien tenía la sesión se entera del motivo (la app lo muestra).
        if sesion and sesion.ambito == ambito and not registro.usado_en:
            exigir_activa(db.get(Usuario, sesion.usuario_id))
        raise _expirada()
    if registro.usado_en:
        if ahora() - registro.usado_en < MARGEN_CONCURRENCIA:
            raise ErrorApi(409, "La sesión se está renovando.", "renovacion_en_curso")
        _castigar_reutilizacion(db, sesion, registro)
        raise _expirada()
    registro.usado_en = ahora()
    if ambito == "usuario":
        sesion.vence_en = ahora() + DURACION_RENOVACION
    return _emitir(db, db.get(Usuario, sesion.usuario_id), sesion)


def cerrar(db: Session, token: str) -> None:
    registro = db.get(TokenRenovacion, hash_token(token))
    if registro:
        db.execute(update(Sesion).where(Sesion.id == registro.sesion_id).values(revocada_en=ahora()))
        # Quien sale no deja guardada la dirección de envío push de ese navegador.
        db.execute(delete(SuscripcionPush).where(SuscripcionPush.sesion_id == registro.sesion_id))
        db.commit()
